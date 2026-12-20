import * as THREE from 'three';
import { mulberry32 } from '../core/random';
import type { AabbCollider, GraphicsQuality, VehicleArchetype, VehicleHudSnapshot } from '../core/types';
import { CollisionSystem, type CollisionResolution } from '../physics/CollisionSystem';
import { shortestAngleDelta } from '../physics/Movement';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import {
  addVehicleToGarage,
  MAX_GARAGE_SLOTS,
  speedToKmh,
  stepDrivingPhysics,
  surfaceGripMultiplier,
  VEHICLE_HANDLING,
  type DrivingInput,
  type DrivingState,
  type StoredVehicleEntry,
} from '../vehicles/DrivingLogic';
import { buildVehicle, type VehicleRig } from '../vehicles/VehicleBuilder';
import { computeLocalImpact } from '../vehicles/VehicleDamage';
import { HORIZONTAL_ROADS, INTERSECTIONS, isOnAsphalt, VERTICAL_ROADS } from '../world/CityLayout';
import { isOnMegaRoad, MEGA_HIGHWAYS, MEGA_WORLD_BOUNDS, type MegaRoadSegment } from '../world/MegaWorldLayout';
import { getBridgeElevationAt, isInBayWater } from '../world/SecondCityLayout';
import { getSurfaceType, groundHeightAt, WATER_LEVEL } from '../world/Terrain';
import {
  chooseNextDirection,
  computeVehicleTargetSpeed,
  dirAxis,
  dirToVector,
  dirToYaw,
  getIntersectionSignal,
  intersectionIndex,
  laneCoordForDirection,
  nextIntersectionIndex,
  type CardinalDir,
} from './TrafficLogic';

const GARAGE_STORAGE_KEY = 'vice_rio_garage_v3';

export interface VehicleMarker {
  x: number;
  z: number;
  yaw: number;
  color: string;
  isParked: boolean;
  isPolice: boolean;
  isStolen: boolean;
}

export interface VehicleRecord {
  id: string;
  rig: VehicleRig;
  name: string;
  archetype: VehicleArchetype;
  color: string;
  plate: string;
  isParked: boolean;
  isPolice: boolean;
  isPersonal: boolean;
  stolen: boolean;
  driverPresent: boolean;
  driverEjected: boolean;
  drivenByPlayer: boolean;
  health: number;
  // AI traffic fields
  dir: CardinalDir;
  fromH: number;
  fromV: number;
  toH: number;
  toV: number;
  phase: 'straight' | 'turn';
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  cruiseSpeed: number;
  wheelAngle: number;
  steerAngle: number;
  turnT: number;
  turnStartX: number;
  turnStartZ: number;
  turnEndX: number;
  turnEndZ: number;
  turnCtrlX: number;
  turnCtrlZ: number;
  turnLength: number;
  turnNextDir: CardinalDir;
  turnNextH: number;
  turnNextV: number;
  stoppedTimer: number;
  hornCooldown: number;
  lod: 'near' | 'mid' | 'far';
  // Police chase state
  sirenOn: boolean;
  sirenTimer: number;
  bumpCooldown: number;
  // Realistic drift & crash state
  latSpeed?: number;
  yawRate?: number;
  dentSeed?: number;
  // Outer-region highway patrol fields (so every region of the 10.26 km² map has live traffic!)
  highwaySeg?: MegaRoadSegment;
  highwayT?: number;
  highwayDir?: 1 | -1;
  highwayLaneOffset?: number;
}

interface ActiveSpawn {
  archetype: VehicleArchetype;
  color: string;
  secondary?: string;
  hasLadder?: boolean;
  plate: string;
  hIndex: number;
  vIndex: number;
  dir: CardinalDir;
  t: number;
}

interface ParkedSpawn {
  id: string;
  archetype: VehicleArchetype;
  color: string;
  secondary?: string;
  hasLadder?: boolean;
  plate: string;
  x: number;
  z: number;
  yaw: number;
}

/**
 * 24 active road-grid vehicles spanning the expanded 7×4 Rio road network
 * (including sports coupe, street motorcycles, and patrolling PMVR cruisers).
 */
const ACTIVE_SPAWNS: readonly ActiveSpawn[] = [
  // Av. Atlântida (H0) — vibrant coastal strip right from spawn
  { archetype: 'taxi', color: '#f2be22', secondary: '#fff5d1', plate: 'RIO4T01', hIndex: 0, vIndex: 3, dir: 'E', t: 0.36 },
  { archetype: 'popular', color: '#f0eee9', hasLadder: true, plate: 'UNO1F99', hIndex: 0, vIndex: 4, dir: 'W', t: 0.28 },
  { archetype: 'van', color: '#1d7882', secondary: '#f4ecdc', plate: 'KMB7C42', hIndex: 0, vIndex: 2, dir: 'E', t: 0.58 },
  { archetype: 'sedan', color: '#2b4d78', plate: 'VRC3D18', hIndex: 0, vIndex: 1, dir: 'E', t: 0.52 },
  { archetype: 'sports', color: '#d9322b', secondary: '#f5efe2', plate: 'GTZ9A99', hIndex: 0, vIndex: 5, dir: 'W', t: 0.44 },
  { archetype: 'moto', color: '#e65a28', plate: 'MTK2B11', hIndex: 0, vIndex: 4, dir: 'E', t: 0.62 },
  { archetype: 'taxi', color: '#f2be22', secondary: '#fff5d1', plate: 'RIO8T64', hIndex: 0, vIndex: 0, dir: 'E', t: 0.35 },

  // Av. Getúlio Bargas (H1) — Centro, Camelódromo & Porto Norte
  { archetype: 'sedan', color: '#c5ccd2', plate: 'CEN5E11', hIndex: 1, vIndex: 3, dir: 'E', t: 0.42 },
  { archetype: 'pickup', color: '#2e5e3e', plate: 'PRT9H30', hIndex: 1, vIndex: 2, dir: 'W', t: 0.5 },
  { archetype: 'taxi', color: '#f2be22', secondary: '#fff5d1', plate: 'RIO2T88', hIndex: 1, vIndex: 4, dir: 'E', t: 0.25 },
  { archetype: 'popular', color: '#272b30', plate: 'CEL6A55', hIndex: 1, vIndex: 1, dir: 'E', t: 0.65 },
  { archetype: 'police', color: '#1b2638', secondary: '#f4f5f7', plate: 'PMV0R01', hIndex: 1, vIndex: 3, dir: 'W', t: 0.68 },
  { archetype: 'van', color: '#d46a2e', secondary: '#f5efe0', plate: 'FRT1M09', hIndex: 1, vIndex: 5, dir: 'W', t: 0.4 },

  // Rua do Mirante (H2) — Distrito Automotivo, Subúrbio & Santa Gambiarra
  { archetype: 'pickup', color: '#d9532f', plate: 'DOC7P05', hIndex: 2, vIndex: 1, dir: 'E', t: 0.45 },
  { archetype: 'popular', color: '#e6b835', plate: 'MRR4J21', hIndex: 2, vIndex: 3, dir: 'W', t: 0.55 },
  { archetype: 'moto', color: '#26728c', plate: 'MTK7C88', hIndex: 2, vIndex: 4, dir: 'E', t: 0.35 },
  { archetype: 'sedan', color: '#7a2534', plate: 'BOL3K14', hIndex: 2, vIndex: 0, dir: 'E', t: 0.52 },

  // Av. Presidente Gambiarra (H3) — North beltway
  { archetype: 'van', color: '#3b5c49', secondary: '#ece5d6', plate: 'GAM1D22', hIndex: 3, vIndex: 2, dir: 'E', t: 0.5 },
  { archetype: 'pickup', color: '#8f4722', plate: 'IND8P44', hIndex: 3, vIndex: 0, dir: 'E', t: 0.3 },
  { archetype: 'police', color: '#1b2638', secondary: '#f4f5f7', plate: 'PMV0R02', hIndex: 3, vIndex: 4, dir: 'W', t: 0.48 },

  // Cross-streets (N/S connectors across outer & inner columns)
  { archetype: 'popular', color: '#3b6ea5', hasLadder: true, plate: 'NET9W82', hIndex: 0, vIndex: 2, dir: 'N', t: 0.5 },
  { archetype: 'sports', color: '#217a6b', secondary: '#f2e8cf', plate: 'LEB3S77', hIndex: 1, vIndex: 5, dir: 'S', t: 0.4 },
  { archetype: 'sedan', color: '#59636e', plate: 'EXP5V12', hIndex: 0, vIndex: 6, dir: 'N', t: 0.42 },
  { archetype: 'pickup', color: '#c48a28', plate: 'CIM2K09', hIndex: 2, vIndex: 0, dir: 'S', t: 0.56 },
];

/** Parked drivable vehicles tucked outside active travel lanes. */
const PARKED_SPAWNS: readonly ParkedSpawn[] = [
  // Right near Posto Ouro Líquido forecourt — instant first-minute vehicle!
  { id: 'parked-posto', archetype: 'popular', color: '#d14334', plate: 'PIX9G99', x: -19.2, z: -18.8, yaw: Math.PI / 2 },
  // Near Boteco / Rua do Boleto curb — quick getaway
  { id: 'parked-moto-boteco', archetype: 'moto', color: '#e85d24', plate: 'ZUN2A50', x: 7.5, z: -13.2, yaw: Math.PI / 2 },
  // Near Oficina Martelinho in Porto Sul
  { id: 'parked-oficina', archetype: 'van', color: '#2e6f95', secondary: '#f4ecdc', plate: 'OFC2M44', x: -73.0, z: -14.8, yaw: Math.PI / 2 },
  // Inside Porto Sul dockyard (near Depósito do Zé)
  { id: 'parked-porto', archetype: 'pickup', color: '#e6d8c0', plate: 'CAI5X12', x: -92.0, z: -31.5, yaw: 0 },
  // Beside Ed. Mar & Dívida bay in Copabacana Leste
  { id: 'parked-copa', archetype: 'taxi', color: '#f2be22', secondary: '#fff5d1', plate: 'RIO1T10', x: 46.5, z: -13.6, yaw: Math.PI / 2 },
  // Vila dos Ipês residential curb pocket
  { id: 'parked-vila', archetype: 'sedan', color: '#3d5a4c', plate: 'IPE8S33', x: 94.0, z: -13.6, yaw: -Math.PI / 2 },
  // Leme dos Boletos parking lot — flashy sports car reward to discover!
  { id: 'parked-leme-gt', archetype: 'sports', color: '#f0b824', secondary: '#1c1f24', plate: 'VRC0G01', x: 152.0, z: -22.0, yaw: Math.PI },
  // Centro near Cine Gambiarra
  { id: 'parked-centro', archetype: 'sedan', color: '#d6dade', plate: 'CIN4F76', x: 11.2, z: -53.8, yaw: 0 },
  // Garagem do Chinelão driveway
  { id: 'parked-garage-moto', archetype: 'moto', color: '#2f8a6e', plate: 'GRG3M07', x: -78.5, z: -102.0, yaw: Math.PI / 2 },
  // PMVR cruiser parked outside industrial gate
  { id: 'parked-police-west', archetype: 'police', color: '#1b2638', secondary: '#f4f5f7', plate: 'PMV0R99', x: -152.0, z: -15.0, yaw: Math.PI / 2 },
  // ---- Phase 4: Niterói do Pix parked fleet ----
  { id: 'parked-niteroi-orla-gt', archetype: 'sports', color: '#1ea3a8', secondary: '#f2f7fa', plate: 'PIX0G01', x: 412.0, z: -10.8, yaw: Math.PI / 2 },
  { id: 'parked-niteroi-taxi', archetype: 'taxi', color: '#f2be22', secondary: '#fff5d1', plate: 'NIT4T22', x: 482.0, z: -14.2, yaw: Math.PI / 2 },
  { id: 'parked-niteroi-van', archetype: 'van', color: '#2b6d80', secondary: '#eef5f7', plate: 'DEV9V05', x: 506.0, z: -14.5, yaw: -Math.PI / 2 },
  { id: 'parked-niteroi-moto', archetype: 'moto', color: '#28c4b5', plate: 'ZAP8M77', x: 502.0, z: -57.2, yaw: Math.PI / 2 },
  { id: 'parked-niteroi-pickup', archetype: 'pickup', color: '#d97b1e', plate: 'PET3P19', x: 636.0, z: -108.5, yaw: Math.PI / 2 },
  { id: 'parked-niteroi-autodromo', archetype: 'sports', color: '#d9322b', secondary: '#f4f5f7', plate: 'BOX1R01', x: 706.0, z: -19.5, yaw: Math.PI },
  // ---- Phase 6: Mega World regional parked fleet ----
  { id: 'parked-barra-suv', archetype: 'pickup', color: '#2b5d7a', plate: 'BRR4E11', x: -492.0, z: -14.0, yaw: Math.PI / 2 },
  { id: 'parked-jacare-uno', archetype: 'popular', color: '#e8e4da', hasLadder: true, plate: 'JCR7L02', x: -532.0, z: -262.0, yaw: 0 },
  { id: 'parked-alto-moto', archetype: 'moto', color: '#d9483b', plate: 'ALT9M33', x: -534.0, z: -618.0, yaw: Math.PI / 2 },
  { id: 'parked-serra-van', archetype: 'van', color: '#6b4d38', secondary: '#efe7d6', plate: 'SRR3V09', x: -112.0, z: -486.0, yaw: 0 },
  { id: 'parked-sapo-pickup', archetype: 'pickup', color: '#5c7c40', plate: 'SAP0R12', x: -146.0, z: -746.0, yaw: Math.PI / 2 },
  { id: 'parked-usina-sedan', archetype: 'sedan', color: '#474c54', plate: 'USN5X44', x: 356.0, z: -496.0, yaw: Math.PI / 2 },
  { id: 'parked-lapa-taxi', archetype: 'taxi', color: '#f2be22', secondary: '#fff5d1', plate: 'LPA1T77', x: 878.0, z: -14.0, yaw: Math.PI / 2 },
  { id: 'parked-aero-gt', archetype: 'sports', color: '#1b2638', secondary: '#f5b841', plate: 'AIR0G09', x: 1188.0, z: -168.0, yaw: Math.PI / 2 },
  { id: 'parked-vila-povo', archetype: 'popular', color: '#c44536', plate: 'VLP2C18', x: 1232.0, z: 230.0, yaw: Math.PI / 2 },
  { id: 'parked-ilha-sol', archetype: 'sports', color: '#16a085', secondary: '#f4f0e4', plate: 'SOL7A01', x: 1372.0, z: 572.0, yaw: Math.PI },
];

interface HighwayPatrolSpawn {
  roadId: string;
  archetype: VehicleArchetype;
  color: string;
  secondary?: string;
  plate: string;
  t: number;
  dir: 1 | -1;
}

/** 18 active highway & outer-region vehicles bringing every district of the 10.26 km² map to life. */
const HIGHWAY_PATROL_SPAWNS: readonly HighwayPatrolSpawn[] = [
  { roadId: 'rod-barra-sul', archetype: 'sedan', color: '#2b5d7a', plate: 'BRR1A01', t: 0.28, dir: 1 },
  { roadId: 'rod-barra-sul', archetype: 'sports', color: '#e63946', secondary: '#f1faee', plate: 'BRR2G88', t: 0.72, dir: -1 },
  { roadId: 'rod-barra-lagoa', archetype: 'taxi', color: '#f2be22', secondary: '#fff5d1', plate: 'BRR3T12', t: 0.45, dir: 1 },
  { roadId: 'rod-cabo-oeste-sul', archetype: 'pickup', color: '#386641', plate: 'CBO1P05', t: 0.4, dir: -1 },
  { roadId: 'rod-cabo-praia-brava', archetype: 'van', color: '#457b9d', secondary: '#f1faee', plate: 'CBO2V09', t: 0.55, dir: 1 },
  { roadId: 'rod-jacare-eixo', archetype: 'popular', color: '#e9c46a', plate: 'JCR1U41', t: 0.52, dir: -1 },
  { roadId: 'rod-jacare-norte', archetype: 'moto', color: '#f4a261', plate: 'JCR2M77', t: 0.38, dir: 1 },
  { roadId: 'rod-serra-leste', archetype: 'pickup', color: '#6d597a', plate: 'SRR1P30', t: 0.48, dir: 1 },
  { roadId: 'rod-rural-eixo', archetype: 'pickup', color: '#8f4722', plate: 'RRC1F11', t: 0.35, dir: 1 },
  { roadId: 'rod-porto-gamboa', archetype: 'van', color: '#2a9d8f', secondary: '#f4ecdc', plate: 'GMB1V22', t: 0.5, dir: 1 },
  { roadId: 'rod-gamboa-lapa', archetype: 'taxi', color: '#f2be22', secondary: '#fff5d1', plate: 'LPA1T08', t: 0.44, dir: 1 },
  { roadId: 'rod-lapa-expresso', archetype: 'sedan', color: '#d6dade', plate: 'LPA2S19', t: 0.34, dir: 1 },
  { roadId: 'rod-lapa-expresso', archetype: 'police', color: '#1b2638', secondary: '#f4f5f7', plate: 'PMV0R03', t: 0.78, dir: -1 },
  { roadId: 'rod-aeroporto-acesso', archetype: 'taxi', color: '#f2be22', secondary: '#fff5d1', plate: 'AIR1T90', t: 0.6, dir: -1 },
  { roadId: 'rod-marina-do-sol', archetype: 'sports', color: '#f0b824', secondary: '#1c1f24', plate: 'MRN1G07', t: 0.36, dir: 1 },
  { roadId: 'rod-vila-povo', archetype: 'popular', color: '#c44536', plate: 'VLP1C55', t: 0.5, dir: -1 },
  { roadId: 'rod-praia-povo', archetype: 'sedan', color: '#3b6ea5', plate: 'PRP1S33', t: 0.62, dir: -1 },
  { roadId: 'rod-pescadores-ponte', archetype: 'van', color: '#d46a2e', secondary: '#f5efe0', plate: 'PSC1V14', t: 0.46, dir: 1 },
];

const _drvState: DrivingState = {
  x: 0,
  z: 0,
  yaw: 0,
  speed: 0,
  steerAngle: 0,
  braking: false,
  latSpeed: 0,
  yawRate: 0,
};
const _colOut: CollisionResolution = { x: 0, z: 0, collided: false, hitX: false, hitZ: false };

function loadGarageEntries(): StoredVehicleEntry[] {
  try {
    const raw = window.localStorage.getItem(GARAGE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_GARAGE_SLOTS).filter(
      (e): e is StoredVehicleEntry =>
        Boolean(e && typeof e.id === 'string' && typeof e.archetype === 'string' && typeof e.color === 'string'),
    );
  } catch {
    return [];
  }
}

function saveGarageEntries(list: StoredVehicleEntry[]): void {
  try {
    window.localStorage.setItem(GARAGE_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

function intersectionEdgePoint(
  hIndex: number,
  vIndex: number,
  dir: CardinalDir,
  kind: 'entry' | 'exit',
): { x: number; z: number } {
  const inter = INTERSECTIONS[intersectionIndex(hIndex, vIndex)];
  const pad = 1.6;
  if (dir === 'E') {
    return {
      x: kind === 'entry' ? inter.x - inter.halfW - pad : inter.x + inter.halfW + pad,
      z: laneCoordForDirection('E', hIndex, vIndex),
    };
  }
  if (dir === 'W') {
    return {
      x: kind === 'entry' ? inter.x + inter.halfW + pad : inter.x - inter.halfW - pad,
      z: laneCoordForDirection('W', hIndex, vIndex),
    };
  }
  if (dir === 'S') {
    return {
      x: laneCoordForDirection('S', hIndex, vIndex),
      z: kind === 'entry' ? inter.z - inter.halfD - pad : inter.z + inter.halfD + pad,
    };
  }
  return {
    x: laneCoordForDirection('N', hIndex, vIndex),
    z: kind === 'entry' ? inter.z + inter.halfD + pad : inter.z - inter.halfD - pad,
  };
}

/**
 * Unified Phase 3 vehicle subsystem:
 * - 24 live road-grid traffic vehicles + 10 parked vehicles across 8 archetypes
 * - GTA-style stealing/hijacking (parked & occupied traffic cars) with stolen state
 * - Smooth arcade player driving with solid building collisions & suspension pitch/roll
 * - Active PMVR police chase steering + flashing lightbars + siren pulses
 * - Personal garage persistence (up to 4 cars at Garagem do Chinelão) & repair bay
 */
export class TrafficManager {
  public readonly group = new THREE.Group();
  public readonly parkedColliders: AabbCollider[] = [];
  public garageEntries: StoredVehicleEntry[] = [];

  private readonly lib: MaterialLibrary;
  private readonly records: VehicleRecord[] = [];
  private readonly markers: VehicleMarker[] = [];
  private readonly rand = mulberry32(5150);
  private readonly onHorn?: (x: number, z: number, pitchScale: number) => void;
  private tickCounter = 0;
  private activeVisibleCount = 0;
  private activePoliceCount = 0;
  private lodScale = 1;
  private playerVehicleId: string | null = null;
  private personalSpawnCounter = 0;

  constructor(
    lib: MaterialLibrary,
    scene: THREE.Scene,
    onHorn?: (x: number, z: number, pitchScale: number) => void,
  ) {
    this.lib = lib;
    this.group.name = 'traffic-root';
    this.onHorn = onHorn;
    this.garageEntries = typeof window !== 'undefined' ? loadGarageEntries() : [];

    for (let i = 0; i < PARKED_SPAWNS.length; i++) {
      const p = PARKED_SPAWNS[i];
      const rig = buildVehicle(
        {
          archetype: p.archetype,
          primaryColor: p.color,
          secondaryColor: p.secondary,
          hasLadder: p.hasLadder,
          plateCode: p.plate,
        },
        lib,
      );
      const isRoadY = Math.abs(p.z + 4) < 5.5 || Math.abs(p.z + 45) < 4.5 || Math.abs(p.z + 102) < 6;
      const isOuter = p.x < -245 || p.x > 780 || p.z < -265 || p.z > 145;
      const y = isOuter
        ? Math.max(0.08, groundHeightAt(p.x, p.z) + (isOnMegaRoad(p.x, p.z, 1) ? 0.08 : 0.06))
        : isRoadY
          ? 0.01
          : 0.16;
      rig.root.position.set(p.x, y, p.z);
      rig.root.rotation.y = p.yaw;
      this.group.add(rig.root);

      this.records.push({
        id: p.id,
        rig,
        name: VEHICLE_HANDLING[p.archetype].name,
        archetype: p.archetype,
        color: p.color,
        plate: p.plate,
        isParked: true,
        isPolice: p.archetype === 'police',
        isPersonal: false,
        stolen: false,
        driverPresent: false,
        driverEjected: false,
        drivenByPlayer: false,
        health: 100,
        dir: 'E',
        fromH: 0,
        fromV: 0,
        toH: 0,
        toV: 1,
        phase: 'straight',
        x: p.x,
        y,
        z: p.z,
        yaw: p.yaw,
        speed: 0,
        cruiseSpeed: 8,
        wheelAngle: 0,
        steerAngle: 0,
        turnT: 0,
        turnStartX: p.x,
        turnStartZ: p.z,
        turnEndX: p.x,
        turnEndZ: p.z,
        turnCtrlX: p.x,
        turnCtrlZ: p.z,
        turnLength: 10,
        turnNextDir: 'E',
        turnNextH: 0,
        turnNextV: 1,
        stoppedTimer: 0,
        hornCooldown: 5,
        lod: 'near',
        sirenOn: false,
        sirenTimer: 0,
        bumpCooldown: 0,
      });

      this.markers.push({
        x: p.x,
        z: p.z,
        yaw: p.yaw,
        color: rig.minimapColor,
        isParked: true,
        isPolice: p.archetype === 'police',
        isStolen: false,
      });
    }

    for (let i = 0; i < ACTIVE_SPAWNS.length; i++) {
      const s = ACTIVE_SPAWNS[i];
      const rig = buildVehicle(
        {
          archetype: s.archetype,
          primaryColor: s.color,
          secondaryColor: s.secondary,
          hasLadder: s.hasLadder,
          plateCode: s.plate,
        },
        lib,
      );
      const dest = nextIntersectionIndex(s.hIndex, s.vIndex, s.dir);
      const startPt = intersectionEdgePoint(s.hIndex, s.vIndex, s.dir, 'exit');
      const endPt = intersectionEdgePoint(dest.hIndex, dest.vIndex, s.dir, 'entry');
      const x = startPt.x + (endPt.x - startPt.x) * s.t;
      const z = startPt.z + (endPt.z - startPt.z) * s.t;
      const yaw = dirToYaw(s.dir);

      rig.root.position.set(x, 0.01, z);
      rig.root.rotation.y = yaw;
      this.group.add(rig.root);

      const baseCruise =
        s.archetype === 'sports'
          ? 11.4
          : s.archetype === 'moto'
            ? 10.6
            : s.archetype === 'police'
              ? 9.2
              : s.archetype === 'taxi'
                ? 8.8
                : s.archetype === 'van'
                  ? 6.9
                  : s.archetype === 'pickup'
                    ? 7.5
                    : 8.0 + (s.hasLadder ? 1.4 : 0);

      this.records.push({
        id: `traffic-${i}`,
        rig,
        name: VEHICLE_HANDLING[s.archetype].name,
        archetype: s.archetype,
        color: s.color,
        plate: s.plate,
        isParked: false,
        isPolice: s.archetype === 'police',
        isPersonal: false,
        stolen: false,
        driverPresent: true,
        driverEjected: false,
        drivenByPlayer: false,
        health: 100,
        dir: s.dir,
        fromH: s.hIndex,
        fromV: s.vIndex,
        toH: dest.hIndex,
        toV: dest.vIndex,
        phase: 'straight',
        x,
        y: 0.01,
        z,
        yaw,
        speed: baseCruise * 0.72,
        cruiseSpeed: baseCruise + (this.rand() - 0.5) * 1.1,
        wheelAngle: 0,
        steerAngle: 0,
        turnT: 0,
        turnStartX: x,
        turnStartZ: z,
        turnEndX: x,
        turnEndZ: z,
        turnCtrlX: x,
        turnCtrlZ: z,
        turnLength: 10,
        turnNextDir: s.dir,
        turnNextH: dest.hIndex,
        turnNextV: dest.vIndex,
        stoppedTimer: 0,
        hornCooldown: 3 + this.rand() * 6,
        lod: 'near',
        sirenOn: false,
        sirenTimer: 0,
        bumpCooldown: 0,
      });

      this.markers.push({
        x,
        z,
        yaw,
        color: rig.minimapColor,
        isParked: false,
        isPolice: s.archetype === 'police',
        isStolen: false,
      });
    }

    // Spawn 18 active highway patrol vehicles across outer regions
    for (let i = 0; i < HIGHWAY_PATROL_SPAWNS.length; i++) {
      const hs = HIGHWAY_PATROL_SPAWNS[i];
      const seg = MEGA_HIGHWAYS.find((r) => r.id === hs.roadId);
      if (!seg) continue;
      const rig = buildVehicle(
        {
          archetype: hs.archetype,
          primaryColor: hs.color,
          secondaryColor: hs.secondary,
          plateCode: hs.plate,
        },
        lib,
      );
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const len = Math.max(1, Math.hypot(dx, dz));
      const fwdX = (dx / len) * hs.dir;
      const fwdZ = (dz / len) * hs.dir;
      const rightX = -dz / len;
      const rightZ = dx / len;
      const laneOffset = Math.min(3.1, seg.width * 0.24) * hs.dir;
      const x = seg.x1 + dx * hs.t + rightX * laneOffset;
      const z = seg.z1 + dz * hs.t + rightZ * laneOffset;
      const y = Math.max(0.05, groundHeightAt(x, z) + 0.06);
      const yaw = Math.atan2(fwdX, fwdZ);
      rig.root.position.set(x, y, z);
      rig.root.rotation.y = yaw;
      this.group.add(rig.root);

      const cruise =
        hs.archetype === 'sports'
          ? 16.5
          : hs.archetype === 'moto'
            ? 14.8
            : hs.archetype === 'police'
              ? 13.5
              : hs.archetype === 'van'
                ? 10.6
                : 12.2 + (this.rand() - 0.5) * 1.4;

      this.records.push({
        id: `highway-${i}`,
        rig,
        name: VEHICLE_HANDLING[hs.archetype].name,
        archetype: hs.archetype,
        color: hs.color,
        plate: hs.plate,
        isParked: false,
        isPolice: hs.archetype === 'police',
        isPersonal: false,
        stolen: false,
        driverPresent: true,
        driverEjected: false,
        drivenByPlayer: false,
        health: 100,
        dir: 'E',
        fromH: 0,
        fromV: 0,
        toH: 0,
        toV: 1,
        phase: 'straight',
        x,
        y,
        z,
        yaw,
        speed: cruise,
        cruiseSpeed: cruise,
        wheelAngle: 0,
        steerAngle: 0,
        turnT: 0,
        turnStartX: x,
        turnStartZ: z,
        turnEndX: x,
        turnEndZ: z,
        turnCtrlX: x,
        turnCtrlZ: z,
        turnLength: 10,
        turnNextDir: 'E',
        turnNextH: 0,
        turnNextV: 1,
        stoppedTimer: 0,
        hornCooldown: 5 + this.rand() * 5,
        lod: 'mid',
        sirenOn: false,
        sirenTimer: 0,
        bumpCooldown: 0,
        highwaySeg: seg,
        highwayT: hs.t,
        highwayDir: hs.dir,
        highwayLaneOffset: Math.min(3.1, seg.width * 0.24),
      });

      this.markers.push({
        x,
        z,
        yaw,
        color: rig.minimapColor,
        isParked: false,
        isPolice: hs.archetype === 'police',
        isStolen: false,
      });
    }

    scene.add(this.group);
  }

  public setQuality(quality: GraphicsQuality): void {
    this.lodScale = quality === 'low' ? 0.68 : quality === 'medium' ? 1.0 : 1.35;
  }

  public getCounts(): { active: number; total: number; policeActive: number } {
    return { active: this.activeVisibleCount, total: this.records.length, policeActive: this.activePoliceCount };
  }

  public getMarkers(): readonly VehicleMarker[] {
    return this.markers;
  }

  public getVehicleById(id: string): VehicleRecord | null {
    for (let i = 0; i < this.records.length; i++) {
      if (this.records[i].id === id) return this.records[i];
    }
    return null;
  }

  public getPlayerVehicle(): VehicleRecord | null {
    if (!this.playerVehicleId) return null;
    return this.getVehicleById(this.playerVehicleId);
  }

  public getPlayerVehicleHud(): VehicleHudSnapshot | null {
    const v = this.getPlayerVehicle();
    if (!v) return null;
    return {
      name: v.name,
      archetype: v.archetype,
      speedKmh: speedToKmh(v.speed),
      health: Math.round(v.health),
      stolen: v.stolen,
      isPolice: v.isPolice,
      plate: v.plate,
    };
  }

  public getDoorWorldPosition(v: VehicleRecord, side: -1 | 1 = -1): { x: number; z: number } {
    const rightX = Math.cos(v.yaw);
    const rightZ = -Math.sin(v.yaw);
    const offset = v.rig.halfWidth + (v.archetype === 'moto' ? 0.72 : 0.85);
    return {
      x: v.x + rightX * offset * side,
      z: v.z + rightZ * offset * side,
    };
  }

  public findNearestEnterableVehicle(x: number, z: number, maxDist = 4.2): VehicleRecord | null {
    let best: VehicleRecord | null = null;
    let bestSq = maxDist * maxDist;
    for (let i = 0; i < this.records.length; i++) {
      const v = this.records[i];
      if (!v.rig.root.visible) continue;
      if (v.drivenByPlayer) continue;
      const dx = v.x - x;
      const dz = v.z - z;
      const dSq = dx * dx + dz * dz;
      const effectiveMax = maxDist + (v.archetype === 'moto' ? 0 : 0.65);
      if (dSq <= effectiveMax * effectiveMax && dSq < bestSq) {
        bestSq = dSq;
        best = v;
      }
    }
    return best;
  }

  public claimVehicle(id: string): { vehicle: VehicleRecord; hadDriver: boolean } | null {
    const v = this.getVehicleById(id);
    if (!v) return null;
    const hadDriver = v.driverPresent && !v.driverEjected;
    v.drivenByPlayer = true;
    v.isParked = true; // once claimed/abandoned it stays where left
    v.speed = Math.max(-2, Math.min(2, v.speed * 0.2));
    v.steerAngle = 0;
    v.sirenOn = false;
    v.rig.setSirenActive(false, 0);
    if (!v.isPersonal) {
      v.stolen = true;
    }
    if (hadDriver) {
      v.driverPresent = false;
      v.driverEjected = true;
    }
    this.playerVehicleId = v.id;
    return { vehicle: v, hadDriver };
  }

  public releasePlayerVehicle(): VehicleRecord | null {
    const v = this.getPlayerVehicle();
    if (!v) return null;
    v.drivenByPlayer = false;
    v.speed *= 0.25;
    v.latSpeed = 0;
    v.yawRate = 0;
    v.rig.setBraking(false);
    v.rig.bodyGroup.rotation.x = 0;
    v.rig.bodyGroup.rotation.z = 0;
    this.playerVehicleId = null;
    return v;
  }

  public stepPlayerVehicle(
    dt: number,
    input: DrivingInput,
    collisions: CollisionSystem,
    onImpact?: (intensity: number) => void,
  ): VehicleRecord | null {
    const v = this.getPlayerVehicle();
    if (!v) return null;

    _drvState.x = v.x;
    _drvState.z = v.z;
    _drvState.yaw = v.yaw;
    _drvState.speed = v.speed;
    _drvState.steerAngle = v.steerAngle;
    _drvState.braking = false;
    _drvState.latSpeed = v.latSpeed ?? 0;
    _drvState.yawRate = v.yawRate ?? 0;

    const surface = getBridgeElevationAt(v.x, v.z) !== null ? 'asphalt' : getSurfaceType(v.x, v.z);
    stepDrivingPhysics(_drvState, input, v.archetype, dt, surfaceGripMultiplier(surface));

    // Clamp to mega playable world bounds
    const clampedX = Math.max(MEGA_WORLD_BOUNDS.minX + 12, Math.min(MEGA_WORLD_BOUNDS.maxX - 12, _drvState.x));
    const clampedZ = Math.max(MEGA_WORLD_BOUNDS.minZ + 12, Math.min(MEGA_WORLD_BOUNDS.maxZ - 12, _drvState.z));

    const colRadius = v.archetype === 'moto' ? 0.65 : v.rig.halfWidth * 0.92;
    collisions.resolveCircle(clampedX, clampedZ, colRadius, _colOut, 3);

    if (_colOut.collided && Math.abs(_drvState.speed) > 3.2) {
      const impact = Math.min(1, Math.abs(_drvState.speed) / 20);
      v.health = Math.max(10, v.health - impact * 13);

      // Compute exact wall contact side relative to car heading so the dent matches the hit!
      const pushX = clampedX - _colOut.x;
      const pushZ = clampedZ - _colOut.z;
      const pushLen = Math.hypot(pushX, pushZ);
      const hitWorldX =
        pushLen > 1e-4
          ? _colOut.x + (pushX / pushLen) * v.rig.halfLength
          : _colOut.x + Math.sin(_drvState.yaw) * Math.sign(_drvState.speed || 1) * v.rig.halfLength;
      const hitWorldZ =
        pushLen > 1e-4
          ? _colOut.z + (pushZ / pushLen) * v.rig.halfLength
          : _colOut.z + Math.cos(_drvState.yaw) * Math.sign(_drvState.speed || 1) * v.rig.halfLength;
      const localImpact = computeLocalImpact(
        _colOut.x,
        _colOut.z,
        _drvState.yaw,
        hitWorldX,
        hitWorldZ,
        v.rig.halfWidth,
        v.rig.halfLength,
      );
      v.dentSeed = (v.dentSeed ?? 0) + 1;
      v.rig.applyDent(localImpact, Math.min(1, impact * 0.95), v.dentSeed);

      // Off-center crash applies realistic rotational bounce/spin kick
      _drvState.yawRate = (_drvState.yawRate ?? 0) - localImpact.x * impact * 1.45;
      _drvState.latSpeed = (_drvState.latSpeed ?? 0) * 0.45;
      _drvState.speed *= -0.16;
      onImpact?.(impact);
    }

    // Vehicle-to-vehicle crash detection & mutual localized denting!
    for (let i = 0; i < this.records.length; i++) {
      const other = this.records[i];
      if (other === v || !other.rig.root.visible) continue;
      const dx = _colOut.x - other.x;
      const dz = _colOut.z - other.z;
      const sumR = colRadius + (other.archetype === 'moto' ? 0.65 : other.rig.halfWidth * 0.92);
      const dSq = dx * dx + dz * dz;
      if (dSq >= sumR * sumR || dSq < 1e-6) continue;

      const d = Math.sqrt(dSq);
      const nx = dx / d;
      const nz = dz / d;
      const overlap = sumR - d;
      _colOut.x += nx * overlap * 0.65;
      _colOut.z += nz * overlap * 0.65;
      if (!other.isParked || overlap > 0.08) {
        other.x -= nx * overlap * 0.35;
        other.z -= nz * overlap * 0.35;
      }

      const relSpeed = Math.abs(_drvState.speed - other.speed * 0.5);
      if (relSpeed > 3.2) {
        const impact = Math.min(1, relSpeed / 19);
        const contactX = (_colOut.x + other.x) * 0.5;
        const contactZ = (_colOut.z + other.z) * 0.5;
        v.health = Math.max(10, v.health - impact * 9);
        other.health = Math.max(10, other.health - impact * 9);

        v.dentSeed = (v.dentSeed ?? 0) + 1;
        other.dentSeed = (other.dentSeed ?? 0) + 1;
        const impactSelf = computeLocalImpact(
          _colOut.x,
          _colOut.z,
          _drvState.yaw,
          contactX,
          contactZ,
          v.rig.halfWidth,
          v.rig.halfLength,
        );
        const impactOther = computeLocalImpact(
          other.x,
          other.z,
          other.yaw,
          contactX,
          contactZ,
          other.rig.halfWidth,
          other.rig.halfLength,
        );
        v.rig.applyDent(impactSelf, Math.min(1, impact * 0.92), v.dentSeed);
        other.rig.applyDent(impactOther, Math.min(1, impact * 0.92), other.dentSeed);

        _drvState.yawRate = (_drvState.yawRate ?? 0) - impactSelf.x * impact * 1.25;
        _drvState.speed *= 0.42;
        other.speed *= 0.35;
        onImpact?.(impact * 0.9);
      }
    }

    const prevX = v.x;
    const prevZ = v.z;
    const nextH = groundHeightAt(_colOut.x, _colOut.z);
    // Safety guard against plunging into bay water or deep ocean off bridges/beaches
    if (isInBayWater(_colOut.x, _colOut.z) || (getBridgeElevationAt(_colOut.x, _colOut.z) === null && nextH < WATER_LEVEL - 0.18)) {
      _drvState.speed *= -0.15;
    } else {
      v.x = _colOut.x;
      v.z = _colOut.z;
    }
    v.yaw = _drvState.yaw;
    v.speed = _drvState.speed;
    v.steerAngle = _drvState.steerAngle;
    v.latSpeed = _drvState.latSpeed ?? 0;
    v.yawRate = _drvState.yawRate ?? 0;

    const moved = Math.hypot(v.x - prevX, v.z - prevZ);
    const bridgeY = getBridgeElevationAt(v.x, v.z);
    v.y =
      bridgeY !== null
        ? bridgeY
        : isOnAsphalt(v.x, v.z)
          ? 0.01
          : Math.max(0.01, groundHeightAt(v.x, v.z) + (isOnMegaRoad(v.x, v.z, 0.5) ? 0.04 : 0));

    v.rig.root.position.set(v.x, v.y, v.z);
    v.rig.root.rotation.y = v.yaw;
    v.rig.setBraking(_drvState.braking);
    v.rig.setDetailVisible(true);

    // Expressive suspension roll & pitch + lateral drift lean + bridge slope alignment
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const hF = bridgeY !== null ? groundHeightAt(v.x + fwdX * 1.4, v.z + fwdZ * 1.4) : v.y;
    const hB = bridgeY !== null ? groundHeightAt(v.x - fwdX * 1.4, v.z - fwdZ * 1.4) : v.y;
    const slopePitch = bridgeY !== null ? -Math.atan2(hF - hB, 2.8) : 0;

    const leanFactor = v.archetype === 'moto' ? 0.30 : 0.068;
    const driftRoll = THREE.MathUtils.clamp((v.latSpeed ?? 0) * 0.012, -0.09, 0.09);
    const targetRoll = -v.steerAngle * Math.min(1, Math.abs(v.speed) / 14) * leanFactor - driftRoll;
    const accelPitch = _drvState.braking && Math.abs(v.speed) > 1.5 ? 0.038 : input.throttle > 0.2 ? -0.024 : 0;
    v.rig.bodyGroup.rotation.z = THREE.MathUtils.damp(v.rig.bodyGroup.rotation.z, targetRoll, 9, dt);
    v.rig.bodyGroup.rotation.x = THREE.MathUtils.damp(v.rig.bodyGroup.rotation.x, accelPitch + slopePitch, 9, dt);

    if (moved > 0.0005) {
      const sign = v.speed >= 0 ? 1 : -1;
      v.wheelAngle += (moved / v.rig.wheelRadius) * sign;
      for (let w = 0; w < v.rig.wheelPivots.length; w++) {
        v.rig.wheelPivots[w].rotation.x = v.wheelAngle;
      }
    }

    const idx = this.records.indexOf(v);
    if (idx >= 0) {
      this.markers[idx].x = v.x;
      this.markers[idx].z = v.z;
      this.markers[idx].yaw = v.yaw;
      this.markers[idx].isStolen = v.stolen;
    }

    return v;
  }

  public repairPlayerVehicle(): boolean {
    const v = this.getPlayerVehicle();
    if (!v || v.health >= 99) return false;
    v.health = 100;
    v.rig.resetDamage();
    return true;
  }

  public setGarageEntries(entries: StoredVehicleEntry[]): void {
    this.garageEntries = [...entries];
    saveGarageEntries(this.garageEntries);
  }

  public storePlayerVehicleInGarage(maxSlots: number = MAX_GARAGE_SLOTS): { ok: boolean; name: string; count: number; replaced: boolean } {
    const v = this.getPlayerVehicle();
    if (!v) return { ok: false, name: '', count: this.garageEntries.length, replaced: false };
    const entry: StoredVehicleEntry = {
      id: v.id,
      name: v.name,
      archetype: v.archetype,
      color: v.color,
      plate: v.plate,
    };
    const res = addVehicleToGarage(this.garageEntries, entry, maxSlots);
    if (res.ok) {
      v.isPersonal = true;
      v.stolen = false;
      v.health = 100;
      saveGarageEntries(this.garageEntries);
    }
    return { ok: res.ok, name: v.name, count: this.garageEntries.length, replaced: res.replaced };
  }

  public spawnFromGarage(slotIndex: number, x: number, z: number, yaw: number): VehicleRecord | null {
    const entry = this.garageEntries[slotIndex];
    if (!entry) return null;
    this.personalSpawnCounter++;
    const rig = buildVehicle(
      {
        archetype: entry.archetype,
        primaryColor: entry.color,
        plateCode: entry.plate,
      },
      this.lib,
    );
    rig.root.position.set(x, 0.04, z);
    rig.root.rotation.y = yaw;
    this.group.add(rig.root);

    const rec: VehicleRecord = {
      id: `personal-${this.personalSpawnCounter}-${entry.id}`,
      rig,
      name: entry.name,
      archetype: entry.archetype,
      color: entry.color,
      plate: entry.plate,
      isParked: true,
      isPolice: entry.archetype === 'police',
      isPersonal: true,
      stolen: false,
      driverPresent: false,
      driverEjected: false,
      drivenByPlayer: false,
      health: 100,
      dir: 'E',
      fromH: 0,
      fromV: 0,
      toH: 0,
      toV: 1,
      phase: 'straight',
      x,
      y: 0.04,
      z,
      yaw,
      speed: 0,
      cruiseSpeed: 9,
      wheelAngle: 0,
      steerAngle: 0,
      turnT: 0,
      turnStartX: x,
      turnStartZ: z,
      turnEndX: x,
      turnEndZ: z,
      turnCtrlX: x,
      turnCtrlZ: z,
      turnLength: 10,
      turnNextDir: 'E',
      turnNextH: 0,
      turnNextV: 1,
      stoppedTimer: 0,
      hornCooldown: 5,
      lod: 'near',
      sirenOn: false,
      sirenTimer: 0,
      bumpCooldown: 0,
    };
    this.records.push(rec);
    this.markers.push({
      x,
      z,
      yaw,
      color: '#4de1a0',
      isParked: true,
      isPolice: false,
      isStolen: false,
    });
    return rec;
  }

  /** Pushes an actor circle cleanly out of any vehicle except the currently driven one. */
  public resolveActorAgainstVehicles(
    x: number,
    z: number,
    radius: number,
    out: { x: number; z: number; hit: boolean; hitPolice: boolean; hitSpeed: number },
    ignoreVehicleId: string | null = null,
  ): void {
    out.x = x;
    out.z = z;
    out.hit = false;
    out.hitPolice = false;
    out.hitSpeed = 0;

    for (let i = 0; i < this.records.length; i++) {
      const a = this.records[i];
      if (!a.rig.root.visible) continue;
      if (a.id === ignoreVehicleId || a.drivenByPlayer) continue;
      const dx = out.x - a.x;
      const dz = out.z - a.z;
      const maxR = a.rig.halfLength + radius + 0.5;
      if (dx * dx + dz * dz > maxR * maxR) continue;

      const sinY = Math.sin(a.yaw);
      const cosY = Math.cos(a.yaw);
      const localZ = dx * sinY + dz * cosY;
      const localX = dx * cosY - dz * sinY;

      const hw = a.rig.halfWidth;
      const hl = a.rig.halfLength;
      const clX = Math.max(-hw, Math.min(localX, hw));
      const clZ = Math.max(-hl, Math.min(localZ, hl));
      const pdx = localX - clX;
      const pdz = localZ - clZ;
      const dSq = pdx * pdx + pdz * pdz;
      if (dSq >= radius * radius) continue;

      let pushLX = 0;
      let pushLZ = 0;
      if (dSq > 1e-8) {
        const d = Math.sqrt(dSq);
        const ov = radius - d;
        pushLX = (pdx / d) * ov;
        pushLZ = (pdz / d) * ov;
      } else {
        pushLX = (localX >= 0 ? 1 : -1) * (hw - Math.abs(localX) + radius);
      }

      out.x += pushLX * cosY + pushLZ * sinY;
      out.z += -pushLX * sinY + pushLZ * cosY;
      out.hit = true;
      if (a.isPolice) out.hitPolice = true;
      if (Math.abs(a.speed) > out.hitSpeed) out.hitSpeed = Math.abs(a.speed);
    }
  }

  public hasPoliceLineOfSight(
    playerX: number,
    playerZ: number,
    collisions: CollisionSystem,
    range = 42,
  ): boolean {
    const rSq = range * range;
    for (let i = 0; i < this.records.length; i++) {
      const v = this.records[i];
      if (!v.isPolice || v.drivenByPlayer || v.driverEjected) continue;
      const dx = playerX - v.x;
      const dz = playerZ - v.z;
      if (dx * dx + dz * dz > rSq) continue;
      if (!collisions.raycastSegment2D(v.x, v.z, playerX, playerZ).hit) return true;
    }
    return false;
  }

  public getPolicePositions(): { x: number; z: number }[] {
    const list: { x: number; z: number }[] = [];
    for (let i = 0; i < this.records.length; i++) {
      const v = this.records[i];
      if (v.isPolice && !v.drivenByPlayer && !v.driverEjected) {
        list.push({ x: v.x, z: v.z });
      }
    }
    return list;
  }

  /** Returns active police cruisers near the scene so PMVR officers can physically disembark. */
  public getPoliceCruisers(): {
    id: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    speed: number;
    sirenOn: boolean;
  }[] {
    const list: {
      id: string;
      x: number;
      y: number;
      z: number;
      yaw: number;
      speed: number;
      sirenOn: boolean;
    }[] = [];
    for (let i = 0; i < this.records.length; i++) {
      const v = this.records[i];
      if (v.isPolice && !v.drivenByPlayer && !v.driverEjected && v.rig.root.visible) {
        list.push({
          id: v.id,
          x: v.x,
          y: v.y,
          z: v.z,
          yaw: v.yaw,
          speed: v.speed,
          sirenOn: v.sirenOn,
        });
      }
    }
    return list;
  }

  /**
   * Immediately parks & stops a police cruiser once its officers exit on foot so
   * empty cruisers never keep chasing or ramming the player!
   */
  public markCruiserDisembarked(cruiserId: string): void {
    const v = this.getVehicleById(cruiserId);
    if (!v || !v.isPolice || v.drivenByPlayer) return;
    v.driverPresent = false;
    v.driverEjected = true;
    v.isParked = true;
    v.speed = 0;
    v.latSpeed = 0;
    v.yawRate = 0;
    v.rig.setBraking(true);
  }

  /** Restores previously emptied police cruisers to active patrol after wanted level clears. */
  public reboardCruisers(): void {
    for (let i = 0; i < this.records.length; i++) {
      const v = this.records[i];
      if (!v.isPolice || v.drivenByPlayer) continue;
      if (v.driverEjected) {
        v.driverEjected = false;
        v.driverPresent = true;
        v.isParked = false;
        v.sirenOn = false;
        v.rig.setBraking(false);
        v.rig.setSirenActive(false, 0);
      }
    }
  }

  public update(
    dt: number,
    elapsed: number,
    focusX: number,
    focusZ: number,
    playerX: number,
    playerZ: number,
    npcPositions: readonly { x: number; z: number }[],
    wantedStars: number,
    collisions: CollisionSystem,
    allowAudio: boolean,
    onSirenPulse?: (x: number, z: number) => void,
    onPoliceBumpPlayer?: (x: number, z: number) => void,
  ): void {
    this.tickCounter++;
    const nearSq = (95 * this.lodScale) ** 2;
    const midSq = (210 * this.lodScale) ** 2;
    let visible = 0;
    let chasingPolice = 0;

    for (let i = 0; i < this.records.length; i++) {
      const a = this.records[i];
      if (a.drivenByPlayer) {
        visible++;
        continue;
      }

      const fdx = a.x - focusX;
      const fdz = a.z - focusZ;
      const dSq = fdx * fdx + fdz * fdz;

      const tier = dSq <= nearSq ? 'near' : dSq <= midSq ? 'mid' : 'far';
      a.lod = tier;

      if (a.isPolice && !a.driverEjected && wantedStars > 0) {
        chasingPolice++;
        a.sirenOn = true;
        a.rig.setSirenActive(true, elapsed);
        if (!a.rig.root.visible) a.rig.root.visible = true;
        a.rig.setDetailVisible(tier !== 'far');
        this.stepPoliceChase(a, dt, playerX, playerZ, collisions, wantedStars, allowAudio, onSirenPulse, onPoliceBumpPlayer);
        visible++;
      } else {
        const keepSirenForEmpty = a.isPolice && a.driverEjected && wantedStars > 0 && !a.drivenByPlayer;
        if (keepSirenForEmpty) {
          a.sirenOn = true;
          a.speed = 0;
          a.rig.setSirenActive(true, elapsed);
          a.rig.setBraking(true);
        } else if (a.sirenOn) {
          a.sirenOn = false;
          a.rig.setSirenActive(false, elapsed);
        }

        if (a.isParked) {
          const vis = tier !== 'far';
          if (a.rig.root.visible !== vis) a.rig.root.visible = vis;
          if (vis) {
            a.rig.setDetailVisible(tier === 'near');
            visible++;
          }
        } else {
          if (tier === 'far') {
            if (a.rig.root.visible) a.rig.root.visible = false;
            if ((this.tickCounter + i) % 10 === 0) {
              if (a.highwaySeg) {
                this.stepHighwayPatrol(a, dt * 10, playerX, playerZ);
              } else {
                this.stepAgent(a, dt * 10, elapsed, playerX, playerZ, npcPositions, false);
              }
            }
          } else {
            if (!a.rig.root.visible) a.rig.root.visible = true;
            a.rig.setDetailVisible(tier === 'near');
            visible++;
            if (tier === 'near' || (this.tickCounter + i) % 3 === 0) {
              const stepDt = tier === 'near' ? dt : dt * 3;
              if (a.highwaySeg) {
                this.stepHighwayPatrol(a, stepDt, playerX, playerZ);
              } else {
                this.stepAgent(
                  a,
                  stepDt,
                  elapsed,
                  playerX,
                  playerZ,
                  npcPositions,
                  allowAudio && tier === 'near',
                );
              }
            }
          }
        }
      }

      const m = this.markers[i];
      m.x = a.x;
      m.z = a.z;
      m.yaw = a.yaw;
      m.isParked = a.isParked;
      m.isPolice = a.isPolice;
      m.isStolen = a.stolen;
    }

    this.activeVisibleCount = visible;
    this.activePoliceCount = chasingPolice;
  }

  private stepPoliceChase(
    a: VehicleRecord,
    dt: number,
    playerX: number,
    playerZ: number,
    collisions: CollisionSystem,
    wantedStars: number,
    allowAudio: boolean,
    onSirenPulse?: (x: number, z: number) => void,
    onPoliceBumpPlayer?: (x: number, z: number) => void,
  ): void {
    const dx = playerX - a.x;
    const dz = playerZ - a.z;
    const dist = Math.hypot(dx, dz);

    if (a.bumpCooldown > 0) a.bumpCooldown = Math.max(0, a.bumpCooldown - dt);
    if (allowAudio && onSirenPulse && dist < 72) {
      a.sirenTimer -= dt;
      if (a.sirenTimer <= 0) {
        a.sirenTimer = 0.85;
        onSirenPulse(a.x, a.z);
      }
    }

    // Relocate far-off cruiser gently near an outer intersection when chase starts
    if (dist > 115) {
      const rx = playerX + (dx > 0 ? -72 : 72);
      const rz = playerZ + (dz > 0 ? -24 : 24);
      a.x = Math.max(MEGA_WORLD_BOUNDS.minX + 24, Math.min(MEGA_WORLD_BOUNDS.maxX - 24, rx));
      a.z = Math.max(MEGA_WORLD_BOUNDS.minZ + 24, Math.min(MEGA_WORLD_BOUNDS.maxZ - 24, rz));
      a.yaw = Math.atan2(playerX - a.x, playerZ - a.z);
      a.speed = 11;
    }

    const desiredYaw = Math.atan2(dx, dz);
    const turnRate = 1.9 + wantedStars * 0.22;
    a.yaw += shortestAngleDelta(a.yaw, desiredYaw) * Math.min(1, dt * turnRate);

    const chaseSpeed = dist > 7 ? Math.min(17.5, 10.5 + wantedStars * 1.45) : 3.2;
    a.speed += (chaseSpeed - a.speed) * Math.min(1, dt * 3.8);

    const nextX = a.x + Math.sin(a.yaw) * a.speed * dt;
    const nextZ = a.z + Math.cos(a.yaw) * a.speed * dt;
    collisions.resolveCircle(nextX, nextZ, a.rig.halfWidth * 0.9, _colOut, 2);

    // If clipped on a building corner, steer around briefly
    if (_colOut.collided) {
      a.yaw += dt * 1.9;
      a.speed *= 0.65;
    }

    const moved = Math.hypot(_colOut.x - a.x, _colOut.z - a.z);
    const groundY = groundHeightAt(_colOut.x, _colOut.z);
    if (!isInBayWater(_colOut.x, _colOut.z) && (getBridgeElevationAt(_colOut.x, _colOut.z) !== null || groundY >= WATER_LEVEL - 0.12)) {
      a.x = Math.max(MEGA_WORLD_BOUNDS.minX + 12, Math.min(MEGA_WORLD_BOUNDS.maxX - 12, _colOut.x));
      a.z = Math.max(MEGA_WORLD_BOUNDS.minZ + 12, Math.min(MEGA_WORLD_BOUNDS.maxZ - 12, _colOut.z));
    }
    a.y = getBridgeElevationAt(a.x, a.z) ?? Math.max(0.04, groundHeightAt(a.x, a.z) + 0.04);
    // Slow down cleanly inside tactical disembark ring (~11–18m from target)
    if (dist < 18 && dist > 9) {
      a.speed *= Math.max(0.2, 1 - dt * 1.4);
    }
    a.rig.root.position.set(a.x, a.y, a.z);
    a.rig.root.rotation.y = a.yaw;
    const pFwdX = Math.sin(a.yaw);
    const pFwdZ = Math.cos(a.yaw);
    const phF = groundHeightAt(a.x + pFwdX * 1.6, a.z + pFwdZ * 1.6);
    const phB = groundHeightAt(a.x - pFwdX * 1.6, a.z - pFwdZ * 1.6);
    a.rig.bodyGroup.rotation.x = THREE.MathUtils.damp(
      a.rig.bodyGroup.rotation.x,
      THREE.MathUtils.clamp(-Math.atan2(phF - phB, 3.2), -0.35, 0.35),
      8,
      dt,
    );
    a.rig.setBraking(dist < 8.5);

    if (moved > 0.001) {
      a.wheelAngle += moved / a.rig.wheelRadius;
      for (let w = 0; w < a.rig.wheelPivots.length; w++) {
        a.rig.wheelPivots[w].rotation.x = a.wheelAngle;
      }
    }

    if (dist < 4.2 && a.bumpCooldown <= 0) {
      a.bumpCooldown = 1.45;
      onPoliceBumpPlayer?.(a.x, a.z);
    }
  }

  private stepAgent(
    a: VehicleRecord,
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    npcPositions: readonly { x: number; z: number }[],
    allowHorn: boolean,
  ): void {
    const fwdX = Math.sin(a.yaw);
    const fwdZ = Math.cos(a.yaw);
    const rightX = Math.cos(a.yaw);
    const rightZ = -Math.sin(a.yaw);

    let gapToLead = Infinity;
    for (let j = 0; j < this.records.length; j++) {
      const other = this.records[j];
      if (other === a || other.isParked) continue;
      const dx = other.x - a.x;
      const dz = other.z - a.z;
      const along = dx * fwdX + dz * fwdZ;
      if (along <= 0 || along > 22) continue;
      const lateral = Math.abs(dx * rightX + dz * rightZ);
      if (lateral > 1.75) continue;
      const gap = along - a.rig.halfLength - other.rig.halfLength;
      if (gap < gapToLead) gapToLead = gap;
    }

    let gapToObstacle = Infinity;
    let blockedByPlayer = false;
    {
      const pdx = playerX - a.x;
      const pdz = playerZ - a.z;
      const along = pdx * fwdX + pdz * fwdZ;
      if (along > 0 && along < 12) {
        const lat = Math.abs(pdx * rightX + pdz * rightZ);
        if (lat < a.rig.halfWidth + 0.65) {
          gapToObstacle = along - a.rig.halfLength - 0.5;
          blockedByPlayer = true;
        }
      }
      for (let k = 0; k < npcPositions.length; k++) {
        const np = npcPositions[k];
        const ndx = np.x - a.x;
        const ndz = np.z - a.z;
        const alongN = ndx * fwdX + ndz * fwdZ;
        if (alongN <= 0 || alongN > 10) continue;
        const latN = Math.abs(ndx * rightX + ndz * rightZ);
        if (latN > a.rig.halfWidth + 0.55) continue;
        const g = alongN - a.rig.halfLength - 0.45;
        if (g < gapToObstacle) gapToObstacle = g;
      }
    }

    let distToStopLine = Infinity;
    let lightState: 'green' | 'yellow' | 'red' = 'green';
    let targetSpeed = a.phase === 'turn' ? a.cruiseSpeed * 0.68 : a.cruiseSpeed;

    if (a.phase === 'straight') {
      const stopPt = intersectionEdgePoint(a.toH, a.toV, a.dir, 'entry');
      const v = dirToVector(a.dir);
      distToStopLine = (stopPt.x - a.x) * v.x + (stopPt.z - a.z) * v.z - a.rig.halfLength;
      const inter = INTERSECTIONS[intersectionIndex(a.toH, a.toV)];
      if (inter.hasTrafficLight) {
        lightState = getIntersectionSignal(elapsed, inter.phaseOffset, dirAxis(a.dir));
      }
    }

    targetSpeed = computeVehicleTargetSpeed(
      targetSpeed,
      distToStopLine,
      lightState,
      gapToLead,
      gapToObstacle,
    );

    const braking = targetSpeed < a.speed - 0.25 || targetSpeed < 0.4;
    const accel = braking ? 9.5 : 4.2;
    if (a.speed < targetSpeed) {
      a.speed = Math.min(targetSpeed, a.speed + accel * dt);
    } else {
      a.speed = Math.max(targetSpeed, a.speed - accel * dt);
    }

    if (a.lod === 'near') {
      a.rig.setBraking(braking);
      const pitchTarget = braking && a.speed > 0.5 ? 0.025 : targetSpeed > a.speed + 1 ? -0.014 : 0;
      a.rig.bodyGroup.rotation.x = THREE.MathUtils.damp(a.rig.bodyGroup.rotation.x, pitchTarget, 8, dt);
    }

    if (a.hornCooldown > 0) a.hornCooldown = Math.max(0, a.hornCooldown - dt);
    const stalled =
      a.speed < 0.25 &&
      (blockedByPlayer ||
        gapToLead < 3.6 ||
        gapToObstacle < 3.6 ||
        (a.phase === 'straight' && lightState === 'green' && distToStopLine < 3.5));
    if (stalled) {
      a.stoppedTimer += dt;
      const threshold = blockedByPlayer ? 1.5 : 3.2;
      if (allowHorn && this.onHorn && a.stoppedTimer > threshold && a.hornCooldown <= 0) {
        a.hornCooldown = 7 + this.rand() * 6;
        this.onHorn(a.x, a.z, a.rig.hornPitch);
      }
      if (
        a.stoppedTimer > 7.5 &&
        !blockedByPlayer &&
        Math.hypot(playerX - a.x, playerZ - a.z) > 5.5 &&
        (lightState === 'green' || a.stoppedTimer > 12.0)
      ) {
        a.speed = Math.max(a.speed, Math.min(2.8, a.cruiseSpeed * 0.45));
        if (a.stoppedTimer > 12.5) {
          a.stoppedTimer = 0;
        }
      }
    } else {
      a.stoppedTimer = 0;
    }

    const moveDist = a.speed * dt;
    if (a.phase === 'straight') {
      const v = dirToVector(a.dir);
      a.x += v.x * moveDist;
      a.z += v.z * moveDist;

      if (a.dir === 'E' || a.dir === 'W') {
        const laneZ = laneCoordForDirection(a.dir, a.toH, a.toV);
        a.z += (laneZ - a.z) * Math.min(1, dt * 6);
      } else {
        const laneX = laneCoordForDirection(a.dir, a.toH, a.toV);
        a.x += (laneX - a.x) * Math.min(1, dt * 6);
      }

      const stopPt = intersectionEdgePoint(a.toH, a.toV, a.dir, 'entry');
      const rem = (stopPt.x - a.x) * v.x + (stopPt.z - a.z) * v.z;
      if (rem <= a.rig.halfLength + 0.05) {
        const nextDir = chooseNextDirection(a.toH, a.toV, a.dir, this.rand());
        const nextDest = nextIntersectionIndex(a.toH, a.toV, nextDir);
        const exitPt = intersectionEdgePoint(a.toH, a.toV, nextDir, 'exit');

        const inter = INTERSECTIONS[intersectionIndex(a.toH, a.toV)];
        const ctrlX =
          a.dir === 'E' || a.dir === 'W'
            ? nextDir === 'N' || nextDir === 'S'
              ? exitPt.x
              : inter.x
            : a.x;
        const ctrlZ =
          a.dir === 'N' || a.dir === 'S'
            ? nextDir === 'E' || nextDir === 'W'
              ? exitPt.z
              : inter.z
            : a.z;

        const chord = Math.hypot(exitPt.x - a.x, exitPt.z - a.z);
        const legA = Math.hypot(ctrlX - a.x, ctrlZ - a.z);
        const legB = Math.hypot(exitPt.x - ctrlX, exitPt.z - ctrlZ);

        a.phase = 'turn';
        a.turnT = 0;
        a.turnStartX = a.x;
        a.turnStartZ = a.z;
        a.turnCtrlX = ctrlX;
        a.turnCtrlZ = ctrlZ;
        a.turnEndX = exitPt.x;
        a.turnEndZ = exitPt.z;
        a.turnLength = Math.max(2.0, (chord + legA + legB) * 0.5);
        a.turnNextDir = nextDir;
        a.turnNextH = nextDest.hIndex;
        a.turnNextV = nextDest.vIndex;
      } else {
        const targetYaw = dirToYaw(a.dir);
        a.yaw += shortestAngleDelta(a.yaw, targetYaw) * Math.min(1, dt * 8);
      }
    } else {
      a.turnT += moveDist / a.turnLength;
      if (a.turnT >= 1) {
        a.x = a.turnEndX;
        a.z = a.turnEndZ;
        a.fromH = a.toH;
        a.fromV = a.toV;
        a.dir = a.turnNextDir;
        a.toH = a.turnNextH;
        a.toV = a.turnNextV;
        a.yaw = dirToYaw(a.dir);
        a.phase = 'straight';
      } else {
        const t = a.turnT;
        const mt = 1 - t;
        a.x = mt * mt * a.turnStartX + 2 * mt * t * a.turnCtrlX + t * t * a.turnEndX;
        a.z = mt * mt * a.turnStartZ + 2 * mt * t * a.turnCtrlZ + t * t * a.turnEndZ;
        const tx = 2 * mt * (a.turnCtrlX - a.turnStartX) + 2 * t * (a.turnEndX - a.turnCtrlX);
        const tz = 2 * mt * (a.turnCtrlZ - a.turnStartZ) + 2 * t * (a.turnEndZ - a.turnCtrlZ);
        if (tx * tx + tz * tz > 1e-4) {
          const desiredYaw = Math.atan2(tx, tz);
          a.yaw += shortestAngleDelta(a.yaw, desiredYaw) * Math.min(1, dt * 12);
        }
      }
    }

    const maxX = HORIZONTAL_ROADS[0].maxSpan;
    const minX = HORIZONTAL_ROADS[0].minSpan;
    const minZ = VERTICAL_ROADS[0].minSpan;
    const maxZ = VERTICAL_ROADS[0].maxSpan;
    a.x = Math.max(minX, Math.min(maxX, a.x));
    a.z = Math.max(minZ, Math.min(maxZ, a.z));

    a.rig.root.position.set(a.x, 0.01, a.z);
    a.rig.root.rotation.y = a.yaw;

    if (a.lod === 'near' && moveDist > 0.0005) {
      a.wheelAngle += moveDist / a.rig.wheelRadius;
      for (let w = 0; w < a.rig.wheelPivots.length; w++) {
        a.rig.wheelPivots[w].rotation.x = a.wheelAngle;
      }
    }
  }

  private stepHighwayPatrol(
    a: VehicleRecord,
    dt: number,
    playerX: number,
    playerZ: number,
  ): void {
    const seg = a.highwaySeg!;
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = Math.max(1, Math.hypot(dx, dz));
    const dir = a.highwayDir ?? 1;
    const fwdX = (dx / len) * dir;
    const fwdZ = (dz / len) * dir;
    const rightX = -dz / len;
    const rightZ = dx / len;
    const laneOffset = (a.highwayLaneOffset ?? 2.6) * dir;

    // Yield gracefully for player directly in front
    let targetSpeed = a.cruiseSpeed;
    const pdx = playerX - a.x;
    const pdz = playerZ - a.z;
    const along = pdx * fwdX + pdz * fwdZ;
    if (along > 0 && along < 13) {
      const lat = Math.abs(pdx * (-fwdZ) + pdz * fwdX);
      if (lat < a.rig.halfWidth + 1.0) targetSpeed = 0;
    }

    const accel = targetSpeed < a.speed ? 10 : 4.8;
    if (a.speed < targetSpeed) a.speed = Math.min(targetSpeed, a.speed + accel * dt);
    else a.speed = Math.max(targetSpeed, a.speed - accel * dt);

    const stepDist = a.speed * dt;
    let t = (a.highwayT ?? 0.5) + (stepDist / len) * dir;
    if (t >= 0.96) {
      t = 0.96;
      a.highwayDir = -1;
    } else if (t <= 0.04) {
      t = 0.04;
      a.highwayDir = 1;
    }
    a.highwayT = t;

    a.x = seg.x1 + dx * t + rightX * laneOffset;
    a.z = seg.z1 + dz * t + rightZ * laneOffset;
    a.y = Math.max(0.05, groundHeightAt(a.x, a.z) + 0.06);
    const desiredYaw = Math.atan2(fwdX, fwdZ);
    a.yaw += shortestAngleDelta(a.yaw, desiredYaw) * Math.min(1, dt * 8);

    a.rig.root.position.set(a.x, a.y, a.z);
    a.rig.root.rotation.y = a.yaw;
    if (a.lod === 'near') {
      const hF = groundHeightAt(a.x + fwdX * 1.6, a.z + fwdZ * 1.6);
      const hB = groundHeightAt(a.x - fwdX * 1.6, a.z - fwdZ * 1.6);
      a.rig.bodyGroup.rotation.x = THREE.MathUtils.damp(
        a.rig.bodyGroup.rotation.x,
        THREE.MathUtils.clamp(-Math.atan2(hF - hB, 3.2), -0.35, 0.35),
        8,
        dt,
      );
      a.rig.setBraking(targetSpeed < 0.5);
      if (stepDist > 0.0005) {
        a.wheelAngle += stepDist / a.rig.wheelRadius;
        for (let w = 0; w < a.rig.wheelPivots.length; w++) {
          a.rig.wheelPivots[w].rotation.x = a.wheelAngle;
        }
      }
    }
  }
}
