import * as THREE from 'three';
import type { TargetCandidate } from '../combat/CombatLogic';
import { mulberry32 } from '../core/random';
import type { InteractionMessage, InteractionPrompt } from '../core/types';
import { CharacterAnimator, type NpcPoseOverride } from '../entities/CharacterAnimator';
import {
  buildCharacter,
  generateNpcConfig,
  type CharacterRig,
  type NpcDistrictBias,
} from '../entities/CharacterBuilder';
import {
  assignNpcModel,
  type CanonicalAnimState,
  type ModelAssignment,
} from '../entities/CharacterModelCatalog';
import type { CharacterModelLibrary, GlbCharacterController } from '../entities/CharacterModelLibrary';
import { resolveContactIdFromPrompt } from '../missions/CampaignData';
import { CollisionSystem, type CollisionResolution } from '../physics/CollisionSystem';
import { shortestAngleDelta } from '../physics/Movement';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { isOnAsphalt, WORLD_POIS } from '../world/CityLayout';
import { MEGA_HIGHWAYS } from '../world/MegaWorldLayout';
import { RIO_HALF_ISLAND_POIS } from '../world/RioGeography';
import { groundHeightAt, WATER_LEVEL } from '../world/Terrain';
import { pickAmbientBubble, pickDialogue, type DialogueCategory } from './NpcDialogues';
import {
  computeNpcLodTier,
  computeNpcSeparation,
  isCrosswalkBlockedByVehicle,
  reactionForThreat,
  shouldWitnessCallPolice,
  stepNpcBehaviorTimer,
  type NpcBehavior,
  type NpcLodTier,
  type NpcPersonality,
  type NpcRole,
  type NpcStateData,
  type Point2D,
  type Waypoint2D,
} from './NpcLogic';

interface NpcSpawnSpec {
  id?: string;
  customName?: string;
  bias: NpcDistrictBias;
  baseBehavior: 'walk' | 'chat' | 'wait' | 'vendor';
  personality?: NpcPersonality;
  role?: NpcRole;
  waypoints: Waypoint2D[];
  facingYaw?: number;
  startIndex?: number;
}

interface NpcAgent {
  id: string;
  index: number;
  bias: NpcDistrictBias;
  rig: CharacterRig;
  animator: CharacterAnimator;
  state: NpcStateData;
  waypoints: Waypoint2D[];
  x: number;
  y: number;
  z: number;
  yaw: number;
  fleeDirX: number;
  fleeDirZ: number;
  currentSpeed: number;
  lod: NpcLodTier;
  detailVisible: boolean;
  bubbleText: string;
  bubbleTimer: number;
  bubbleCooldown: number;
  bumpCooldown: number;
  fireCooldown: number;
  talkCount: number;
  waitYieldTimer: number;
  koTimer: number;
  isInteriorOnly?: boolean;
  isRegionalDynamic?: boolean;
  modelAssignment: ModelAssignment;
  glb?: GlbCharacterController;
  glbRequested?: boolean;
  cancelGlb?: () => void;
}

const _sep: Point2D = { x: 0, z: 0 };
const _proj = new THREE.Vector3();
const _colOut: CollisionResolution = { x: 0, z: 0, collided: false, hitX: false, hitZ: false };

const PERSONALITIES: readonly NpcPersonality[] = ['calmo', 'medroso', 'esquentado', 'corajoso'];

export const NPC_SPAWNS: readonly NpcSpawnSpec[] = [
  // --- Mission Contact: Toninho do Pix (Beco ao lado do Boteco) ---
  {
    id: 'toninho-do-pix',
    customName: 'Toninho do Pix · Contato do Bairro',
    bias: 'centro',
    baseBehavior: 'wait',
    personality: 'calmo',
    role: 'contact',
    waypoints: [{ x: WORLD_POIS.missionContact.x, z: WORLD_POIS.missionContact.z }],
    facingYaw: -Math.PI * 0.25,
  },
  // --- Phase 6 Main Campaign Cast Contacts (with floating mission beacon) ---
  {
    id: 'inspetor-braga',
    customName: 'Inspetor Braga · Investigador PMVR',
    bias: 'centro',
    baseBehavior: 'wait',
    personality: 'corajoso',
    role: 'contact',
    waypoints: [{ x: 28, z: -66 }],
    facingYaw: 0.4,
  },
  {
    id: 'roberto-valenca',
    customName: 'Roberto Valença · CEO Grupo Atlântico',
    bias: 'centro',
    baseBehavior: 'wait',
    personality: 'calmo',
    role: 'contact',
    waypoints: [{ x: -560, z: -26 }],
    facingYaw: 0.1,
  },
  {
    id: 'kiko-turbinado',
    customName: 'Kiko Turbinado · Piloto do Aeroporto',
    bias: 'porto',
    baseBehavior: 'wait',
    personality: 'corajoso',
    role: 'contact',
    waypoints: [{ x: 1188, z: -180 }],
    facingYaw: -0.4,
  },
  {
    id: 'seu-joao',
    customName: 'Seu João da Roça · Produtor Rural',
    bias: 'vila',
    baseBehavior: 'wait',
    personality: 'calmo',
    role: 'contact',
    waypoints: [{ x: -332, z: -738 }],
    facingYaw: 0.5,
  },
  {
    id: 'marisa-bonde',
    customName: 'Marisa do Bonde · Líder da Lapa',
    bias: 'centro',
    baseBehavior: 'wait',
    personality: 'corajoso',
    role: 'contact',
    waypoints: [{ x: 874, z: -26 }],
    facingYaw: -0.2,
  },

  // --- Copabacana & Orla ---
  { bias: 'orla', baseBehavior: 'chat', waypoints: [{ x: 11.4, z: -12.6 }], facingYaw: Math.PI * 0.45 },
  { bias: 'orla', baseBehavior: 'chat', waypoints: [{ x: 12.9, z: -12.6 }], facingYaw: -Math.PI * 0.55 },
  { bias: 'orla', baseBehavior: 'wait', waypoints: [{ x: -29.0, z: -10.9 }], facingYaw: 0 },
  { bias: 'orla', baseBehavior: 'wait', waypoints: [{ x: -11.4, z: -12.2 }], facingYaw: 0.4 },
  {
    bias: 'orla',
    baseBehavior: 'walk',
    waypoints: [{ x: 9.5, z: 7.4 }, { x: 38, z: 7.4 }, { x: 38, z: 5.5 }, { x: 9.5, z: 5.5 }],
  },
  {
    bias: 'orla',
    baseBehavior: 'walk',
    waypoints: [{ x: -14, z: 7.8 }, { x: -46, z: 7.8 }, { x: -46, z: 5.8 }, { x: -14, z: 5.8 }],
  },
  {
    bias: 'orla',
    baseBehavior: 'walk',
    waypoints: [{ x: -28, z: 6.8 }, { x: 24, z: 6.8 }, { x: 24, z: 8.6 }, { x: -28, z: 8.6 }],
  },
  {
    bias: 'orla',
    baseBehavior: 'walk',
    waypoints: [{ x: -22, z: -11.6 }, { x: 18, z: -11.6 }, { x: 46, z: -11.6 }, { x: 18, z: -11.6 }],
  },
  {
    bias: 'orla',
    baseBehavior: 'walk',
    waypoints: [{ x: 34, z: -11.8 }, { x: 6.2, z: -11.8 }, { x: 6.2, z: -36 }, { x: 6.2, z: -11.8 }],
  },
  {
    bias: 'orla',
    baseBehavior: 'walk',
    waypoints: [{ x: 18, z: 14.5 }, { x: 48, z: 16.5 }, { x: 34, z: 19.2 }],
  },

  // --- Centro & Praça ---
  { bias: 'centro', baseBehavior: 'chat', waypoints: [{ x: 24.5, z: -61.5 }], facingYaw: Math.PI * 0.48 },
  { bias: 'centro', baseBehavior: 'chat', waypoints: [{ x: 26.0, z: -61.5 }], facingYaw: -Math.PI * 0.52 },
  { bias: 'centro', baseBehavior: 'wait', waypoints: [{ x: 35.5, z: -66.0 }], facingYaw: -1.2 },
  {
    bias: 'centro',
    baseBehavior: 'walk',
    waypoints: [{ x: 17, z: -56 }, { x: 42, z: -56 }, { x: 42, z: -74 }, { x: 17, z: -74 }],
  },
  {
    bias: 'centro',
    baseBehavior: 'walk',
    waypoints: [{ x: 6.2, z: -52 }, { x: 52, z: -52 }, { x: 52, z: -78 }, { x: 6.2, z: -78 }],
    startIndex: 1,
  },

  // --- Camelódromo do Zap ---
  { bias: 'camelodromo', baseBehavior: 'vendor', waypoints: [{ x: -20, z: -58.5 }], facingYaw: 0 },
  { bias: 'camelodromo', baseBehavior: 'vendor', waypoints: [{ x: -34, z: -68.5 }], facingYaw: Math.PI },
  { bias: 'camelodromo', baseBehavior: 'chat', waypoints: [{ x: -27, z: -63.5 }], facingYaw: 0.7 },
  {
    bias: 'camelodromo',
    baseBehavior: 'walk',
    waypoints: [{ x: -12, z: -63 }, { x: -46, z: -63 }, { x: -46, z: -52.5 }, { x: -12, z: -52.5 }],
  },
  {
    bias: 'camelodromo',
    baseBehavior: 'walk',
    waypoints: [{ x: -48, z: -74 }, { x: -10, z: -74 }, { x: -10, z: -53 }],
  },

  // --- Vila dos Ipês & Leme dos Boletos ---
  {
    bias: 'vila',
    baseBehavior: 'walk',
    waypoints: [{ x: 68, z: -12.5 }, { x: 112, z: -12.5 }, { x: 112, z: -36 }, { x: 68, z: -36 }],
  },
  {
    bias: 'vila',
    baseBehavior: 'walk',
    waypoints: [{ x: 70, z: -52.5 }, { x: 110, z: -52.5 }, { x: 110, z: -78 }, { x: 70, z: -78 }],
  },
  {
    bias: 'orla',
    baseBehavior: 'walk',
    waypoints: [{ x: 136, z: -12.5 }, { x: 168, z: -12.5 }, { x: 168, z: -32 }, { x: 136, z: -32 }],
  },
  { bias: 'vila', baseBehavior: 'chat', waypoints: [{ x: 86, z: -56.5 }], facingYaw: Math.PI },
  { bias: 'vila', baseBehavior: 'wait', waypoints: [{ x: 146, z: -62.0 }], facingYaw: -0.8 },

  // --- Zona Portuária & Polo Industrial ---
  { bias: 'porto', baseBehavior: 'chat', waypoints: [{ x: -72, z: -12.8 }], facingYaw: 0.9 },
  { bias: 'porto', baseBehavior: 'chat', waypoints: [{ x: -70.6, z: -12.2 }], facingYaw: -2.2 },
  {
    bias: 'porto',
    baseBehavior: 'walk',
    waypoints: [{ x: -68, z: -36 }, { x: -112, z: -36 }, { x: -112, z: -12.5 }, { x: -68, z: -12.5 }],
  },
  {
    bias: 'porto',
    baseBehavior: 'walk',
    waypoints: [{ x: -136, z: -26 }, { x: -168, z: -26 }, { x: -168, z: -12.5 }, { x: -136, z: -12.5 }],
  },

  // --- Distrito Automotivo, Subúrbio da Laje & Santa Gambiarra ---
  {
    bias: 'morro',
    baseBehavior: 'walk',
    waypoints: [{ x: -72, z: -96 }, { x: -102, z: -96 }, { x: -102, z: -116 }, { x: -72, z: -116 }],
  },
  {
    bias: 'centro',
    baseBehavior: 'walk',
    waypoints: [{ x: 12, z: -96 }, { x: 48, z: -96 }, { x: 48, z: -118 }, { x: 12, z: -118 }],
  },
  {
    bias: 'vila',
    baseBehavior: 'walk',
    waypoints: [{ x: 72, z: -96 }, { x: 108, z: -96 }, { x: 108, z: -118 }, { x: 72, z: -118 }],
  },
  {
    bias: 'morro',
    baseBehavior: 'walk',
    waypoints: [{ x: -1.8, z: -135.5 }, { x: -1.8, z: -148.5 }, { x: 4.5, z: -152 }],
  },
  { bias: 'morro', baseBehavior: 'wait', waypoints: [{ x: -5.5, z: -152.5 }], facingYaw: 0.15 },

  // --- Phase 4: Niterói do Pix ambient life (automatically culled when far!) ---
  { bias: 'orla', baseBehavior: 'walk', waypoints: [{ x: 408, z: 6.4 }, { x: 488, z: 6.4 }, { x: 488, z: 8.2 }, { x: 408, z: 8.2 }] },
  { bias: 'orla', baseBehavior: 'walk', waypoints: [{ x: 518, z: 6.6 }, { x: 618, z: 6.6 }, { x: 618, z: 8.2 }, { x: 518, z: 8.2 }] },
  { bias: 'centro', baseBehavior: 'chat', waypoints: [{ x: 496, z: -59.5 }], facingYaw: Math.PI * 0.45 },
  { bias: 'centro', baseBehavior: 'chat', waypoints: [{ x: 497.5, z: -59.5 }], facingYaw: -Math.PI * 0.55 },
  { bias: 'centro', baseBehavior: 'wait', waypoints: [{ x: 504, z: -59.5 }], facingYaw: 0 },
  { bias: 'vila', baseBehavior: 'walk', waypoints: [{ x: 548, z: -68 }, { x: 548, z: -88 }, { x: 588, z: -88 }, { x: 588, z: -68 }] },
  { bias: 'vila', baseBehavior: 'wait', waypoints: [{ x: 568, z: -14.2 }], facingYaw: 0.2 },
  { bias: 'porto', baseBehavior: 'chat', waypoints: [{ x: 632, z: -108.5 }], facingYaw: 0.8 },
  { bias: 'orla', baseBehavior: 'wait', waypoints: [{ x: 702, z: -16.0 }], facingYaw: 1.5 },
  { bias: 'centro', baseBehavior: 'walk', waypoints: [{ x: 416, z: -14 }, { x: 454, z: -14 }, { x: 454, z: -42 }, { x: 416, z: -42 }] },

  // --- Phase 6: Regional NPCs across expanded mega world ---
  { bias: 'orla', baseBehavior: 'walk', waypoints: [{ x: -498, z: -12 }, { x: -535, z: -12 }, { x: -535, z: -24 }, { x: -498, z: -24 }] },
  { bias: 'orla', baseBehavior: 'wait', waypoints: [{ x: -556, z: -22 }], facingYaw: 0.4 },
  { bias: 'porto', baseBehavior: 'chat', waypoints: [{ x: -526, z: -272 }], facingYaw: 1.1 },
  { bias: 'morro', baseBehavior: 'walk', waypoints: [{ x: -518, z: -590 }, { x: -552, z: -590 }, { x: -552, z: -618 }] },
  { bias: 'morro', baseBehavior: 'wait', waypoints: [{ x: -632, z: -605 }], facingYaw: -0.6 },
  { bias: 'vila', baseBehavior: 'chat', waypoints: [{ x: -122, z: -754 }], facingYaw: 0.3 },
  { bias: 'centro', baseBehavior: 'walk', waypoints: [{ x: 868, z: -18 }, { x: 912, z: -18 }, { x: 912, z: 12 }, { x: 868, z: 12 }] },
  { bias: 'centro', baseBehavior: 'wait', waypoints: [{ x: 952, z: 42 }], facingYaw: -0.5 },
  { bias: 'porto', baseBehavior: 'chat', waypoints: [{ x: 556, z: -298 }], facingYaw: 0.4 },
  { bias: 'porto', baseBehavior: 'wait', waypoints: [{ x: 904, z: -252 }], facingYaw: 1.2 },
  { bias: 'orla', baseBehavior: 'wait', waypoints: [{ x: 1192, z: -186 }], facingYaw: 0.2 },
  { bias: 'vila', baseBehavior: 'walk', waypoints: [{ x: 1228, z: 238 }, { x: 1265, z: 238 }, { x: 1265, z: 262 }] },
  { bias: 'orla', baseBehavior: 'wait', waypoints: [{ x: 742, z: 260 }], facingYaw: 0.0 },
  { bias: 'orla', baseBehavior: 'wait', waypoints: [{ x: 1455, z: 682 }], facingYaw: -0.9 },

  // --- Phase 7: Expanded regional & scenic destination life (total 82 exterior NPCs) ---
  { bias: 'orla', baseBehavior: 'wait', waypoints: [{ x: 58, z: 7.4 }], facingYaw: -1.1 },
  { bias: 'orla', baseBehavior: 'chat', waypoints: [{ x: -8.5, z: 14.5 }], facingYaw: 0.6 },
  { bias: 'orla', baseBehavior: 'chat', waypoints: [{ x: -6.9, z: 14.8 }], facingYaw: -2.4 },
  { bias: 'centro', baseBehavior: 'wait', waypoints: [{ x: 25.0, z: -26.5 }], facingYaw: 0.2 },
  { bias: 'orla', baseBehavior: 'walk', waypoints: [{ x: 14, z: 62 }, { x: 28, z: 66 }, { x: 20, z: 76 }] },
  { bias: 'orla', baseBehavior: 'wait', waypoints: [{ x: -22, z: 108 }], facingYaw: -0.5 },
  {
    bias: 'centro',
    baseBehavior: 'walk',
    waypoints: [
      { x: RIO_HALF_ISLAND_POIS.maracana.x - 16, z: RIO_HALF_ISLAND_POIS.maracana.z + 52 },
      { x: RIO_HALF_ISLAND_POIS.maracana.x + 22, z: RIO_HALF_ISLAND_POIS.maracana.z + 52 },
      { x: RIO_HALF_ISLAND_POIS.maracana.x + 4, z: RIO_HALF_ISLAND_POIS.maracana.z + 62 },
    ],
  },
  {
    bias: 'centro',
    baseBehavior: 'wait',
    waypoints: [{ x: RIO_HALF_ISLAND_POIS.maracana.x + 64, z: RIO_HALF_ISLAND_POIS.maracana.z + 10 }],
    facingYaw: -1.4,
  },
  { bias: 'centro', baseBehavior: 'chat', waypoints: [{ x: -232, z: -304 }], facingYaw: 0.0 },
  { bias: 'porto', baseBehavior: 'wait', waypoints: [{ x: -732, z: 128 }], facingYaw: 0.2 },
  { bias: 'vila', baseBehavior: 'chat', waypoints: [{ x: 1006, z: -222 }], facingYaw: 0.8 },
  { bias: 'vila', baseBehavior: 'chat', waypoints: [{ x: 1007.6, z: -221.6 }], facingYaw: -2.2 },
  { bias: 'orla', baseBehavior: 'walk', waypoints: [{ x: -512, z: 132 }, { x: -478, z: 132 }, { x: -478, z: 146 }] },
  { bias: 'vila', baseBehavior: 'walk', waypoints: [{ x: 468, z: -76 }, { x: 468, z: -104 }, { x: 492, z: -104 }] },
  { bias: 'porto', baseBehavior: 'walk', waypoints: [{ x: 1178, z: -168 }, { x: 1208, z: -168 }, { x: 1208, z: -190 }] },
  { bias: 'orla', baseBehavior: 'chat', waypoints: [{ x: 752, z: 266 }], facingYaw: -0.7 },
];

const PANIC_BUBBLES = [
  'Corre que deu ruim!',
  'SOCORRO, MEU FIADO!',
  'Eita, tiro na Atlântida!',
  'Cadê meu ônibus nessas horas?',
  'Isso não tá no grupo do bairro!',
] as const;

const CARJACK_BUBBLES = [
  'Ei! Esse carro é financiado!',
  'Volta aqui com meu Golzinho!',
  'Ainda falta 47 parcelas!',
  'Vou chamar o sindicato!',
] as const;

const CAPANGA_BUBBLES = [
  'O caderninho fica aqui!',
  'Perdeu, playboy da orla!',
  'Hoje não tem pix não!',
] as const;

function biasToDialogue(bias: NpcDistrictBias): DialogueCategory {
  if (bias === 'orla') return 'beach';
  if (bias === 'camelodromo') return 'vendor';
  if (bias === 'vila') return 'chat';
  return bias;
}

function behaviorToPose(behavior: NpcBehavior): NpcPoseOverride {
  switch (behavior) {
    case 'chat':
    case 'talkToPlayer':
      return 'chat';
    case 'phone':
      return 'phone';
    case 'wait':
      return 'wait';
    case 'reactHorn':
      return 'reactHorn';
    case 'reactPlayer':
      return 'reactPlayer';
    case 'flee':
      return 'flee';
    case 'cower':
      return 'cower';
    case 'aiming':
      return 'aiming';
    case 'ko':
      return 'ko';
    default:
      return 'none';
  }
}

function behaviorToAnimState(behavior: NpcBehavior, speed: number): CanonicalAnimState {
  switch (behavior) {
    case 'ko':
      return 'ko';
    case 'flee':
      return 'run';
    case 'aiming':
      return 'combat';
    case 'talkToPlayer':
    case 'chat':
      return 'talk';
    case 'phone':
      return 'interact';
    case 'reactHorn':
    case 'reactPlayer':
    case 'cower':
      return 'react';
    case 'walk':
    case 'cross':
      return speed > 3.1 ? 'run' : speed > 0.18 ? 'walk' : 'idle';
    case 'wait':
    default:
      return speed > 0.18 ? 'walk' : 'idle';
  }
}

export interface HitNpcResult {
  hit: boolean;
  killed: boolean;
  role: NpcRole;
  name: string;
}

/**
 * Phase 3 NPC subsystem:
 * - 35 exterior carioca pedestrians + Toninho do Pix mission contact
 * - Dynamic ejected drivers when the player hijacks occupied traffic vehicles
 * - Separate interior capangas group for Depósito do Zé combat encounter
 * - Personality-driven reactions (calmo/medroso/esquentado/corajoso), flee/cower/KO
 * - GTA-style lock-on target candidate export & bullet hit resolution
 */
export class NpcManager {
  public readonly group = new THREE.Group();
  public readonly depotEnemiesGroup = new THREE.Group();

  private readonly lib: MaterialLibrary;
  private readonly modelLib?: CharacterModelLibrary;
  private readonly agents: NpcAgent[] = [];
  private readonly depotEnemies: NpcAgent[] = [];
  private readonly positions: Point2D[] = [];
  private readonly rand = mulberry32(90210);
  private tickCounter = 0;
  private elapsed = 0;
  private nearCount = 0;
  private midCount = 0;
  private lodScale = 1;
  private ejectedCount = 0;
  private ambientModelCursor = 0;
  private disposed = false;

  constructor(lib: MaterialLibrary, scene: THREE.Scene, modelLib?: CharacterModelLibrary) {
    this.lib = lib;
    this.modelLib = modelLib;
    this.group.name = 'npcs-root';
    this.depotEnemiesGroup.name = 'depot-capangas-root';
    this.depotEnemiesGroup.visible = false;

    const contactBeaconGeo = lib.trackGeo(new THREE.OctahedronGeometry(0.24, 0));
    const contactBeaconMat = lib.trackMat(
      new THREE.MeshBasicMaterial({ color: '#ffd43b', side: THREE.DoubleSide }),
    );

    for (let i = 0; i < NPC_SPAWNS.length; i++) {
      const spec = NPC_SPAWNS[i];
      const cfg = generateNpcConfig(i, spec.bias);
      if (spec.id) cfg.id = spec.id;
      if (spec.customName) cfg.displayName = spec.customName;
      const rig = buildCharacter(cfg, lib);
      const animator = new CharacterAnimator(rig, this.rand() * Math.PI * 2);
      const wpIdx = spec.startIndex ?? 0;
      const startWp = spec.waypoints[wpIdx];
      const y = groundHeightAt(startWp.x, startWp.z);
      const initialBehavior: NpcBehavior =
        spec.baseBehavior === 'vendor' ? 'chat' : spec.baseBehavior;

      rig.root.position.set(startWp.x, y, startWp.z);
      const yaw = spec.facingYaw ?? this.rand() * Math.PI * 2;
      rig.root.rotation.y = yaw;
      if (spec.role === 'contact') {
        const beacon = new THREE.Mesh(contactBeaconGeo, contactBeaconMat);
        beacon.position.set(0, 2.38, 0);
        beacon.name = 'mission-contact-beacon';
        rig.root.add(beacon);
      }
      this.group.add(rig.root);

      const personality = spec.personality ?? PERSONALITIES[i % PERSONALITIES.length];
      const role = spec.role ?? 'civilian';
      const modelAssignment = assignNpcModel(
        cfg.id,
        role === 'contact' ? 0 : this.ambientModelCursor++,
      );

      this.positions.push({ x: startWp.x, z: startWp.z });
      this.agents.push({
        id: cfg.id,
        index: i,
        bias: spec.bias,
        rig,
        animator,
        state: {
          behavior: initialBehavior,
          baseBehavior: spec.baseBehavior,
          personality,
          role,
          hp: role === 'contact' ? 999 : 70,
          maxHp: role === 'contact' ? 999 : 70,
          timer: 2.5 + this.rand() * 7,
          waypointIndex: (wpIdx + 1) % spec.waypoints.length,
          speed: 1.45 + this.rand() * 0.45,
        },
        waypoints: spec.waypoints,
        x: startWp.x,
        y,
        z: startWp.z,
        yaw,
        fleeDirX: 1,
        fleeDirZ: 0,
        currentSpeed: 0,
        lod: 'near',
        detailVisible: true,
        bubbleText: '',
        bubbleTimer: 0,
        bubbleCooldown: 6 + this.rand() * 14,
        bumpCooldown: 0,
        fireCooldown: 1.5,
        talkCount: 0,
        waitYieldTimer: 0,
        koTimer: 0,
        modelAssignment,
      });
    }

    // Spawn 18 reusable ambient pedestrians that seamlessly populate whichever outer region the player visits
    this.buildRegionalDynamicPool();

    // Spawn 2 comedic capangas guarding the Maleta inside Depósito do Zé
    this.buildDepotCapangas();

    scene.add(this.group);
    scene.add(this.depotEnemiesGroup);
  }

  private buildRegionalDynamicPool(): void {
    const dynamicBias: readonly NpcDistrictBias[] = ['orla', 'centro', 'vila', 'porto', 'morro'];
    for (let k = 0; k < 18; k++) {
      const bias = dynamicBias[k % dynamicBias.length];
      const cfg = generateNpcConfig(400 + k, bias);
      cfg.id = `regional-ped-${k}`;
      const rig = buildCharacter(cfg, this.lib);
      const animator = new CharacterAnimator(rig, this.rand() * Math.PI * 2);
      const seg = MEGA_HIGHWAYS[k % MEGA_HIGHWAYS.length];
      const sx = seg.x1 + (seg.x2 - seg.x1) * (0.25 + (k % 5) * 0.12);
      const sz = seg.z1 + (seg.z2 - seg.z1) * (0.25 + (k % 5) * 0.12) + (seg.width * 0.65);
      const sy = Math.max(WATER_LEVEL + 0.15, groundHeightAt(sx, sz));
      rig.root.position.set(sx, sy, sz);
      rig.root.visible = false;
      this.group.add(rig.root);

      const idx = this.agents.length;
      this.positions.push({ x: sx, z: sz });
      this.agents.push({
        id: cfg.id,
        index: idx,
        bias,
        rig,
        animator,
        state: {
          behavior: 'walk',
          baseBehavior: 'walk',
          personality: PERSONALITIES[k % PERSONALITIES.length],
          role: 'civilian',
          hp: 70,
          maxHp: 70,
          timer: 4 + this.rand() * 6,
          waypointIndex: 1,
          speed: 1.45 + this.rand() * 0.5,
        },
        waypoints: [
          { x: sx, z: sz },
          { x: sx + 22, z: sz },
        ],
        x: sx,
        y: sy,
        z: sz,
        yaw: 0,
        fleeDirX: 1,
        fleeDirZ: 0,
        currentSpeed: 0,
        lod: 'far',
        detailVisible: false,
        bubbleText: '',
        bubbleTimer: 0,
        bubbleCooldown: 10 + this.rand() * 14,
        bumpCooldown: 0,
        fireCooldown: 99,
        talkCount: 0,
        waitYieldTimer: 0,
        koTimer: 0,
        isRegionalDynamic: true,
        modelAssignment: assignNpcModel(cfg.id, this.ambientModelCursor++),
      });
    }
  }

  private relocateDynamicPed(a: NpcAgent, playerX: number, playerZ: number): void {
    // Pick nearest highway segment within 260m so pedestrians walk on believable outer sidewalks
    let bestSeg = MEGA_HIGHWAYS[0];
    let bestD = Infinity;
    for (let s = 0; s < MEGA_HIGHWAYS.length; s++) {
      const r = MEGA_HIGHWAYS[s];
      if (r.surface === 'viaduct') continue;
      const dx = r.x2 - r.x1;
      const dz = r.z2 - r.z1;
      const lSq = dx * dx + dz * dz;
      if (lSq < 1) continue;
      const t = Math.max(0.05, Math.min(0.95, ((playerX - r.x1) * dx + (playerZ - r.z1) * dz) / lSq));
      const px = r.x1 + dx * t;
      const pz = r.z1 + dz * t;
      const d = Math.hypot(px - playerX, pz - playerZ);
      if (d < bestD) {
        bestD = d;
        bestSeg = r;
      }
    }
    if (bestD > 280) return;

    const dx = bestSeg.x2 - bestSeg.x1;
    const dz = bestSeg.z2 - bestSeg.z1;
    const len = Math.max(1, Math.hypot(dx, dz));
    const ux = dx / len;
    const uz = dz / len;
    const side = this.rand() > 0.5 ? 1 : -1;
    const baseT = Math.max(0.08, Math.min(0.92, ((playerX - bestSeg.x1) * dx + (playerZ - bestSeg.z1) * dz) / (len * len)));
    const offsetAlong = (this.rand() - 0.5) * 90;
    const tx = Math.max(0.06, Math.min(0.94, baseT + offsetAlong / len));
    const offSide = (bestSeg.width * 0.5 + 2.2) * side;
    const nx = bestSeg.x1 + dx * tx + (-uz) * offSide;
    const nz = bestSeg.z1 + dz * tx + ux * offSide;
    const ny = groundHeightAt(nx, nz);
    if (ny < WATER_LEVEL + 0.15) return;

    a.x = nx;
    a.z = nz;
    a.y = ny;
    a.waypoints = [
      { x: nx - ux * 28, z: nz - uz * 28 },
      { x: nx + ux * 28, z: nz + uz * 28 },
    ];
    a.state.waypointIndex = this.rand() > 0.5 ? 0 : 1;
    a.state.behavior = 'walk';
    a.state.hp = a.state.maxHp;
  }

  private requestAgentGlb(agent: NpcAgent, priority: boolean): void {
    if (!this.modelLib || agent.glbRequested || this.disposed) return;
    agent.glbRequested = true;
    agent.cancelGlb = this.modelLib.requestInstance(
      agent.modelAssignment,
      (ctrl) => {
        if (this.disposed) {
          ctrl.dispose();
          return;
        }
        agent.glb?.dispose();
        agent.glb = ctrl;
        agent.rig.bodyPivot.visible = false;
        agent.rig.root.add(ctrl.root);
        ctrl.setCastShadow(agent.lod === 'near' || Boolean(agent.isInteriorOnly));
        ctrl.setState(behaviorToAnimState(agent.state.behavior, agent.currentSpeed), agent.currentSpeed, undefined, true);
      },
      priority,
    );
  }

  private buildDepotCapangas(): void {
    const specs: { id: string; name: string; x: number; z: number; yaw: number }[] = [
      { id: 'capanga-cleber', name: 'Cléber do Depósito', x: -2.4, z: -2.5, yaw: 0.2 },
      { id: 'capanga-valdir', name: 'Valdir Nota Fria', x: 2.8, z: -4.2, yaw: -0.35 },
    ];
    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const cfg = generateNpcConfig(200 + i, 'porto');
      cfg.id = sp.id;
      cfg.displayName = sp.name;
      cfg.shirtColor = i === 0 ? '#7d2020' : '#2b2d34';
      cfg.bottomColor = '#1e2024';
      const rig = buildCharacter(cfg, this.lib);
      const animator = new CharacterAnimator(rig, i * 1.3);
      rig.root.position.set(sp.x, 0, sp.z);
      rig.root.rotation.y = sp.yaw;
      this.depotEnemiesGroup.add(rig.root);

      this.depotEnemies.push({
        id: sp.id,
        index: i,
        bias: 'porto',
        rig,
        animator,
        state: {
          behavior: 'aiming',
          baseBehavior: 'wait',
          personality: 'corajoso',
          role: 'capanga',
          hp: 90,
          maxHp: 90,
          timer: 99,
          waypointIndex: 0,
          speed: 2.0,
        },
        waypoints: [{ x: sp.x, z: sp.z }],
        x: sp.x,
        y: 0,
        z: sp.z,
        yaw: sp.yaw,
        fleeDirX: 0,
        fleeDirZ: 1,
        currentSpeed: 0,
        lod: 'near',
        detailVisible: true,
        bubbleText: CAPANGA_BUBBLES[i % CAPANGA_BUBBLES.length],
        bubbleTimer: 4,
        bubbleCooldown: 8,
        bumpCooldown: 0,
        fireCooldown: 1.4 + i * 0.65,
        talkCount: 0,
        waitYieldTimer: 0,
        koTimer: 0,
        isInteriorOnly: true,
        modelAssignment: assignNpcModel(sp.id, i),
      });
      this.requestAgentGlb(this.depotEnemies[this.depotEnemies.length - 1], true);
    }
  }

  public resetDepotEnemies(): void {
    const pos = [
      { x: -2.4, z: -2.5 },
      { x: 2.8, z: -4.2 },
    ];
    for (let i = 0; i < this.depotEnemies.length; i++) {
      const e = this.depotEnemies[i];
      e.x = pos[i].x;
      e.z = pos[i].z;
      e.state.hp = e.state.maxHp;
      e.state.behavior = 'aiming';
      e.koTimer = 0;
      e.fireCooldown = 1.4 + i * 0.55;
      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.root.rotation.set(0, 0, 0);
      e.rig.root.visible = true;
    }
  }

  public setQuality(quality: 'low' | 'medium' | 'high'): void {
    this.lodScale = quality === 'low' ? 0.62 : quality === 'medium' ? 0.82 : 1.18;
  }

  public getCounts(): { near: number; mid: number; total: number } {
    return { near: this.nearCount, mid: this.midCount, total: this.agents.length };
  }

  public getPositions(): readonly Point2D[] {
    return this.positions;
  }

  public spawnEjectedDriver(x: number, z: number, playerX: number, playerZ: number): void {
    if (this.ejectedCount >= 6) return;
    this.ejectedCount++;
    const cfg = generateNpcConfig(300 + this.ejectedCount, 'centro');
    cfg.id = `ejected-${this.ejectedCount}`;
    const rig = buildCharacter(cfg, this.lib);
    const animator = new CharacterAnimator(rig, 0);
    const y = groundHeightAt(x, z);
    rig.root.position.set(x, y, z);
    this.group.add(rig.root);

    const dx = x - playerX;
    const dz = z - playerZ;
    const len = Math.max(0.1, Math.hypot(dx, dz));

    this.positions.push({ x, z });
    this.agents.push({
      id: cfg.id,
      index: this.agents.length,
      bias: 'centro',
      rig,
      animator,
      state: {
        behavior: 'flee',
        baseBehavior: 'walk',
        personality: this.ejectedCount % 2 === 0 ? 'esquentado' : 'medroso',
        role: 'civilian',
        hp: 65,
        maxHp: 65,
        timer: 6.5,
        waypointIndex: 0,
        speed: 1.8,
      },
      waypoints: [{ x: x + (dx / len) * 24, z: z + (dz / len) * 24 }, { x, z }],
      x,
      y,
      z,
      yaw: Math.atan2(dx, dz),
      fleeDirX: dx / len,
      fleeDirZ: dz / len,
      currentSpeed: 4.0,
      lod: 'near',
      detailVisible: true,
      bubbleText: CARJACK_BUBBLES[this.ejectedCount % CARJACK_BUBBLES.length],
      bubbleTimer: 3.8,
      bubbleCooldown: 12,
      bumpCooldown: 1.5,
      fireCooldown: 99,
      talkCount: 0,
      waitYieldTimer: 0,
      koTimer: 0,
      modelAssignment: assignNpcModel(cfg.id, this.ambientModelCursor++),
    });
    this.requestAgentGlb(this.agents[this.agents.length - 1], true);
  }

  public notifyHorn(x: number, z: number): void {
    const rSq = 15 * 15;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (a.state.behavior === 'talkToPlayer' || a.state.behavior === 'ko' || a.state.behavior === 'flee') continue;
      const dx = x - a.x;
      const dz = z - a.z;
      if (dx * dx + dz * dz <= rSq) {
        a.state.behavior = 'reactHorn';
        a.state.timer = 1.65 + this.rand() * 0.9;
        a.yaw = Math.atan2(dx, dz);
        a.animator.triggerSquash(0.9, 1.14);
        if (this.rand() > 0.35 && a.bubbleTimer <= 0) {
          a.bubbleText = pickAmbientBubble('horn', Math.floor(this.rand() * 100));
          a.bubbleTimer = 2.8;
          a.bubbleCooldown = 10;
        }
      }
    }
  }

  public notifyThreat(x: number, z: number, kind: 'gunshot' | 'carjack', radius = 26): void {
    const rSq = radius * radius;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (a.state.behavior === 'ko') continue;
      const dx = a.x - x;
      const dz = a.z - z;
      const dSq = dx * dx + dz * dz;
      if (dSq > rSq) continue;
      const react = reactionForThreat(a.state.personality, a.state.role, kind);
      a.state.behavior = react;
      a.state.timer = kind === 'gunshot' ? 6.5 + this.rand() * 3.5 : 4.2 + this.rand() * 2.2;
      const len = Math.max(0.1, Math.sqrt(dSq));
      a.fleeDirX = dx / len;
      a.fleeDirZ = dz / len;
      if (a.bubbleTimer <= 0 && this.rand() > 0.3) {
        const pool = kind === 'gunshot' ? PANIC_BUBBLES : CARJACK_BUBBLES;
        a.bubbleText = pool[Math.floor(this.rand() * pool.length)];
        a.bubbleTimer = 3.1;
        a.bubbleCooldown = 8;
      }
    }
  }

  public getCombatCandidates(insideDepot: boolean): TargetCandidate[] {
    const src = insideDepot ? this.depotEnemies : this.agents;
    const out: TargetCandidate[] = [];
    for (let i = 0; i < src.length; i++) {
      const a = src[i];
      if (!a.rig.root.visible || a.state.behavior === 'ko' || a.state.role === 'contact') continue;
      out.push({
        id: a.id,
        x: a.x,
        y: a.y + 1.25,
        z: a.z,
        priority: a.state.role === 'capanga' ? 3 : a.state.role === 'police' ? 2.5 : 0.4,
      });
    }
    return out;
  }

  public applyBulletHit(targetId: string, damage: number, shooterX: number, shooterZ: number): HitNpcResult {
    const agent =
      this.depotEnemies.find((e) => e.id === targetId) ??
      this.agents.find((a) => a.id === targetId);
    if (!agent || agent.state.behavior === 'ko' || agent.state.role === 'contact') {
      return { hit: false, killed: false, role: 'civilian', name: '' };
    }

    agent.state.hp -= damage;
    agent.animator.triggerSquash(1.18, 0.84);
    const dx = agent.x - shooterX;
    const dz = agent.z - shooterZ;
    const len = Math.max(0.1, Math.hypot(dx, dz));
    agent.fleeDirX = dx / len;
    agent.fleeDirZ = dz / len;

    if (agent.state.hp <= 0) {
      agent.state.hp = 0;
      agent.state.behavior = 'ko';
      agent.koTimer = agent.isInteriorOnly ? 999 : 22;
      agent.bubbleText = '';
      agent.bubbleTimer = 0;
      return { hit: true, killed: true, role: agent.state.role, name: agent.rig.config.displayName };
    }

    if (agent.state.role === 'civilian') {
      agent.state.behavior = 'flee';
      agent.state.timer = 8.0;
      agent.bubbleText = PANIC_BUBBLES[Math.floor(this.rand() * PANIC_BUBBLES.length)];
      agent.bubbleTimer = 2.6;
    }
    return { hit: true, killed: false, role: agent.state.role, name: agent.rig.config.displayName };
  }

  public findNearestInteractable(
    x: number,
    z: number,
    keyLabel: string,
    radius = 3.2,
    activeContactId?: string | null,
  ): InteractionPrompt | null {
    let bestContact: NpcAgent | null = null;
    let bestContactDistSq = (radius + 1.4) * (radius + 1.4);
    let bestCivilian: NpcAgent | null = null;
    let bestCivilianDistSq = radius * radius;

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (a.state.behavior === 'ko' || a.state.behavior === 'flee') continue;
      const dx = a.x - x;
      const dz = a.z - z;
      const dSq = dx * dx + dz * dz;
      const isActiveContact =
        a.state.role === 'contact' &&
        (activeContactId === undefined ||
          (activeContactId !== null && resolveContactIdFromPrompt(a.id) === activeContactId));
      if (isActiveContact) {
        if (dSq <= bestContactDistSq) {
          bestContactDistSq = dSq;
          bestContact = a;
        }
      } else if (dSq <= bestCivilianDistSq) {
        bestCivilianDistSq = dSq;
        bestCivilian = a;
      }
    }

    const best = bestContact ?? bestCivilian;
    if (!best) return null;
    const isActive = best === bestContact;
    const bestDist = Math.sqrt(isActive ? bestContactDistSq : bestCivilianDistSq);
    const shortName = best.rig.config.displayName.split('·')[0].trim();
    return {
      id: best.id,
      kind: isActive ? 'mission_contact' : 'npc',
      label: isActive ? `Falar com ${shortName} (Missão)` : `Conversar com ${shortName}`,
      keyLabel,
      distance: bestDist,
    };
  }

  public startTalk(npcId: string, playerX: number, playerZ: number): InteractionMessage | null {
    const agent = this.agents.find((a) => a.id === npcId);
    if (!agent) return null;
    agent.state.behavior = 'talkToPlayer';
    agent.state.timer = 18.0; // stays facing player until manually dismissed with E/Esc
    agent.yaw = Math.atan2(playerX - agent.x, playerZ - agent.z);
    agent.bubbleTimer = 0;
    agent.talkCount++;

    const [name, role] = agent.rig.config.displayName.split('·').map((s) => s.trim());
    const cat: DialogueCategory =
      agent.talkCount === 1 && agent.state.baseBehavior === 'vendor'
        ? 'vendor'
        : agent.talkCount % 2 === 1
          ? 'greet'
          : biasToDialogue(agent.bias);

    return {
      id: `${agent.id}-${agent.talkCount}`,
      title: name,
      subtitle: role,
      message: pickDialogue(cat, agent.index * 7 + agent.talkCount),
    };
  }

  /** Releases any NPC currently locked in conversation back to normal ambient routine. */
  public endTalk(npcId?: string): void {
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (npcId && a.id !== npcId) continue;
      if (a.state.behavior === 'talkToPlayer') {
        a.state.behavior = a.state.baseBehavior === 'vendor' ? 'chat' : a.state.baseBehavior;
        a.state.timer = 3.0;
      }
    }
  }

  /** Checks if a nearby civilian witnessed a crime and triggers a 190 phone call bubble. */
  public findWitnessForCrime(
    x: number,
    z: number,
    threatKind: 'gunshot' | 'carjack',
  ): { x: number; z: number; name: string } | null {
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const dist = Math.hypot(a.x - x, a.z - z);
      if (shouldWitnessCallPolice(a.state.role, a.state.behavior, a.state.personality, dist, threatKind)) {
        a.state.behavior = 'phone';
        a.state.timer = 4.2;
        a.bubbleText = 'Alô, 190! Confusão aqui!';
        a.bubbleTimer = 3.2;
        return { x: a.x, z: a.z, name: a.rig.config.displayName };
      }
    }
    return null;
  }

  public updateDepotEnemies(
    dt: number,
    playerX: number,
    playerZ: number,
    collisions: CollisionSystem,
    onEnemyShot: (fromX: number, fromZ: number, toX: number, toZ: number, hitPlayer: boolean) => void,
  ): void {
    this.elapsed += dt;
    for (let i = 0; i < this.depotEnemies.length; i++) {
      const e = this.depotEnemies[i];
      if (e.state.behavior === 'ko') {
        if (e.glb) {
          e.glb.setState('ko', 0, 'surprised');
          e.glb.update(dt, this.elapsed);
        } else {
          e.animator.update(dt, 0, 'idle', 0, undefined, 'ko', 0);
        }
        continue;
      }
      const dx = playerX - e.x;
      const dz = playerZ - e.z;
      const dist = Math.hypot(dx, dz);
      e.yaw = Math.atan2(dx, dz);
      e.rig.root.rotation.y = e.yaw;
      e.rig.root.position.set(e.x, 0, e.z);
      if (e.bubbleTimer > 0) e.bubbleTimer = Math.max(0, e.bubbleTimer - dt);

      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0 && dist < 17) {
        e.fireCooldown = 1.65 + this.rand() * 0.85;
        const los = !collisions.raycastSegment2D(e.x, e.z, playerX, playerZ).hit;
        if (los) {
          const hitPlayer = this.rand() < 0.62;
          onEnemyShot(e.x, e.z, playerX, playerZ, hitPlayer);
        }
      }

      if (e.glb) {
        e.glb.setState(e.fireCooldown < 0.25 && dist < 17 ? 'combat' : 'threaten', 0, 'angry');
        e.glb.update(dt, this.elapsed);
      } else {
        e.animator.update(dt, 0, 'idle', 0, undefined, 'aiming', 0);
      }
    }
  }

  public update(
    dt: number,
    focusX: number,
    focusZ: number,
    playerX: number,
    playerZ: number,
    collisions: CollisionSystem,
    vehiclePositions: readonly Point2D[],
    isPlaying: boolean,
  ): void {
    this.tickCounter++;
    this.elapsed += dt;
    const nearDist = 36 * this.lodScale;
    const midDist = 86 * this.lodScale;
    let near = 0;
    let mid = 0;

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const fdx = a.x - focusX;
      const fdz = a.z - focusZ;
      const tier = computeNpcLodTier(fdx * fdx + fdz * fdz, nearDist, midDist);
      a.lod = tier;

      if (a.state.behavior === 'ko') {
        a.koTimer -= dt;
        if (a.koTimer <= 0) {
          a.state.hp = a.state.maxHp;
          a.state.behavior = a.state.baseBehavior === 'vendor' ? 'chat' : a.state.baseBehavior;
          a.state.timer = 4;
          a.rig.root.rotation.set(0, a.yaw, 0);
        } else {
          if (a.glb) {
            a.glb.setState('ko', 0, 'surprised');
            a.glb.update(dt, this.elapsed);
          } else {
            a.animator.update(dt, 0, 'idle', 0, undefined, 'ko', 0);
          }
          continue;
        }
      }

      if (tier === 'far') {
        if (a.rig.root.visible) a.rig.root.visible = false;
        // Dynamically stream reusable outer-region pedestrians near player outside the core cities
        const inOuterRegion = playerX < -245 || playerX > 760 || playerZ < -250 || playerZ > 120;
        if (a.isRegionalDynamic && inOuterRegion && (this.tickCounter + i) % 24 === 0) {
          if (Math.hypot(a.x - playerX, a.z - playerZ) > 95) {
            this.relocateDynamicPed(a, playerX, playerZ);
          }
        } else if ((this.tickCounter + i) % 30 === 0 && a.state.baseBehavior === 'walk') {
          this.stepWaypoint(a, dt * 30, collisions, vehiclePositions, false);
        }
        continue;
      }

      if (!a.rig.root.visible) a.rig.root.visible = true;
      if (this.modelLib && !a.glbRequested) {
        this.requestAgentGlb(a, a.state.role === 'contact' || tier === 'near');
      }
      const wantDetail = tier === 'near';
      if (a.detailVisible !== wantDetail) {
        a.detailVisible = wantDetail;
        if (!a.glb) {
          for (let d = 0; d < a.rig.detailParts.length; d++) {
            a.rig.detailParts[d].visible = wantDetail;
          }
        } else {
          a.glb.setCastShadow(wantDetail);
        }
      }

      if (tier === 'near') near++;
      else mid++;

      if (a.bumpCooldown > 0) a.bumpCooldown = Math.max(0, a.bumpCooldown - dt);
      if (a.bubbleTimer > 0) {
        a.bubbleTimer = Math.max(0, a.bubbleTimer - dt);
      } else if (a.bubbleCooldown > 0) {
        a.bubbleCooldown = Math.max(0, a.bubbleCooldown - dt);
      } else if (tier === 'near' && isPlaying) {
        if (
          a.state.behavior === 'chat' ||
          a.state.behavior === 'phone' ||
          a.state.behavior === 'wait'
        ) {
          if (a.id === 'toninho-do-pix') {
            a.bubbleText = 'Psiu, Caio! Tenho um serviço rápido!';
          } else {
            const cat =
              a.state.baseBehavior === 'vendor'
                ? 'vendor'
                : (a.state.behavior as 'chat' | 'phone' | 'wait');
            a.bubbleText = pickAmbientBubble(cat, Math.floor(this.rand() * 100));
          }
          a.bubbleTimer = 3.1;
          a.bubbleCooldown = a.id === 'toninho-do-pix' ? 7 : 14 + this.rand() * 18;
        } else {
          a.bubbleCooldown = 8 + this.rand() * 10;
        }
      }

      let headLookYaw = 0;
      if (isPlaying && tier === 'near' && a.state.behavior !== 'flee' && a.state.behavior !== 'cower') {
        const pdx = playerX - a.x;
        const pdz = playerZ - a.z;
        const pDistSq = pdx * pdx + pdz * pdz;
        if (pDistSq < 0.85 * 0.85 && a.bumpCooldown <= 0) {
          a.bumpCooldown = 4.5;
          a.state.behavior = 'reactPlayer';
          a.state.timer = 1.4;
          a.bubbleText = pickAmbientBubble('bump', Math.floor(this.rand() * 100));
          a.bubbleTimer = 2.4;
          const d = Math.max(0.05, Math.sqrt(pDistSq));
          a.x -= (pdx / d) * (0.88 - d) * 0.7;
          a.z -= (pdz / d) * (0.88 - d) * 0.7;
        } else if (pDistSq < 5.5 * 5.5) {
          const toPlayer = Math.atan2(pdx, pdz);
          headLookYaw = THREE.MathUtils.clamp(shortestAngleDelta(a.yaw, toPlayer), -0.65, 0.65);
        }
      }

      stepNpcBehaviorTimer(a.state, dt, this.rand());

      if (a.state.behavior === 'flee') {
        const step = 4.15 * dt;
        const nx = a.x + a.fleeDirX * step;
        const nz = a.z + a.fleeDirZ * step;
        collisions.resolveCircle(nx, nz, 0.38, _colOut, 2);
        a.currentSpeed = dt > 1e-4 ? Math.hypot(_colOut.x - a.x, _colOut.z - a.z) / dt : 0;
        a.x = _colOut.x;
        a.z = _colOut.z;
        const targetYaw = Math.atan2(a.fleeDirX, a.fleeDirZ);
        a.yaw += shortestAngleDelta(a.yaw, targetYaw) * (1 - Math.exp(-10 * dt));
      } else if (a.state.behavior === 'walk' || a.state.behavior === 'cross') {
        this.stepWaypoint(a, dt, collisions, vehiclePositions, tier === 'near');
      } else {
        a.currentSpeed = 0;
        if (a.state.behavior === 'talkToPlayer' || a.state.behavior === 'reactPlayer') {
          const targetYaw = Math.atan2(playerX - a.x, playerZ - a.z);
          a.yaw += shortestAngleDelta(a.yaw, targetYaw) * (1 - Math.exp(-8 * dt));
        }
      }

      this.positions[i].x = a.x;
      this.positions[i].z = a.z;
      a.y = groundHeightAt(a.x, a.z);
      a.rig.root.position.set(a.x, a.y, a.z);
      a.rig.root.rotation.y = a.yaw;
      if (tier === 'near' && a.state.role === 'contact') {
        const beacon = a.rig.root.getObjectByName('mission-contact-beacon');
        if (beacon) {
          beacon.rotation.y += dt * 2.2;
          beacon.position.y = 2.38 + Math.sin(this.tickCounter * 0.08 + i) * 0.12;
        }
      }

      if (tier === 'near' || (this.tickCounter + i) % 3 === 0) {
        const animDt = tier === 'near' ? dt : dt * 3;
        if (a.glb) {
          const animState = behaviorToAnimState(a.state.behavior, a.currentSpeed);
          a.glb.setState(animState, a.currentSpeed);
          a.glb.update(animDt, this.elapsed);
        } else {
          const gait = a.state.behavior === 'flee' ? 'run' : a.currentSpeed > 0.2 ? 'walk' : 'idle';
          a.animator.update(
            animDt,
            a.currentSpeed,
            gait,
            0,
            undefined,
            behaviorToPose(a.state.behavior),
            headLookYaw,
          );
        }
      }
    }

    this.nearCount = near;
    this.midCount = mid;
  }

  private stepWaypoint(
    a: NpcAgent,
    dt: number,
    collisions: CollisionSystem,
    vehiclePositions: readonly Point2D[],
    applySeparation: boolean,
  ): void {
    if (a.waypoints.length <= 1) {
      a.currentSpeed = 0;
      return;
    }

    const wp = a.waypoints[a.state.waypointIndex];
    const dx = wp.x - a.x;
    const dz = wp.z - a.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.75) {
      a.state.waypointIndex = (a.state.waypointIndex + 1) % a.waypoints.length;
      a.currentSpeed = 0;
      return;
    }

    let dirX = dx / dist;
    let dirZ = dz / dist;

    const currentlyOnRoad = isOnAsphalt(a.x, a.z);
    const probeX = a.x + dirX * 1.4;
    const probeZ = a.z + dirZ * 1.4;
    if (!currentlyOnRoad && isOnAsphalt(probeX, probeZ)) {
      if (isCrosswalkBlockedByVehicle(probeX, probeZ, vehiclePositions, 5.2)) {
        a.currentSpeed = 0;
        a.waitYieldTimer += dt;
        return;
      }
      a.state.behavior = 'cross';
    } else if (currentlyOnRoad) {
      a.state.behavior = 'cross';
    } else {
      a.state.behavior = 'walk';
    }

    if (applySeparation) {
      computeNpcSeparation(this.positions, a.index, 1.15, _sep);
      dirX += _sep.x * 0.9;
      dirZ += _sep.z * 0.9;
      // Reflexive dodge away from closely approaching vehicles so pedestrians feel smart
      for (let v = 0; v < vehiclePositions.length; v++) {
        const vx = a.x - vehiclePositions[v].x;
        const vz = a.z - vehiclePositions[v].z;
        const vDistSq = vx * vx + vz * vz;
        if (vDistSq < 36 && vDistSq > 0.25) {
          const vDist = Math.sqrt(vDistSq);
          const push = (1 - vDist / 6) * 2.1;
          dirX += (vx / vDist) * push;
          dirZ += (vz / vDist) * push;
        }
      }
      const len = Math.hypot(dirX, dirZ);
      if (len > 1e-4) {
        dirX /= len;
        dirZ /= len;
      }
    }

    const stepDist = a.state.speed * (a.state.behavior === 'cross' ? 1.18 : 1.0) * dt;
    const nextX = a.x + dirX * Math.min(stepDist, dist);
    const nextZ = a.z + dirZ * Math.min(stepDist, dist);

    collisions.resolveCircle(nextX, nextZ, 0.38, _colOut, 2);
    const moved = Math.hypot(_colOut.x - a.x, _colOut.z - a.z);
    a.x = _colOut.x;
    a.z = _colOut.z;
    a.currentSpeed = dt > 1e-4 ? moved / dt : 0;

    if (moved < 0.005 * (dt * 60)) {
      a.waitYieldTimer += dt;
      if (a.waitYieldTimer > 2.2) {
        a.waitYieldTimer = 0;
        a.state.waypointIndex = (a.state.waypointIndex + 1) % a.waypoints.length;
      }
    } else {
      a.waitYieldTimer = 0;
    }

    const targetYaw = Math.atan2(dirX, dirZ);
    a.yaw += shortestAngleDelta(a.yaw, targetYaw) * (1 - Math.exp(-8 * Math.min(dt, 0.25)));
  }

  public updateSpeechBubbles(
    camera: THREE.PerspectiveCamera,
    viewportW: number,
    viewportH: number,
    bubbleEls: readonly (HTMLDivElement | null)[],
    visible: boolean,
    insideDepot = false,
  ): void {
    let used = 0;
    const src = insideDepot ? this.depotEnemies : this.agents;

    if (visible && viewportW > 0 && viewportH > 0) {
      const camX = camera.position.x;
      const camZ = camera.position.z;

      for (let i = 0; i < src.length && used < bubbleEls.length; i++) {
        const a = src[i];
        if ((!insideDepot && a.lod !== 'near') || a.bubbleTimer <= 0 || !a.bubbleText) continue;
        const dx = a.x - camX;
        const dz = a.z - camZ;
        if (dx * dx + dz * dz > 24 * 24) continue;

        _proj.set(a.x, a.y + 2.15 * a.rig.config.proportions.heightScale, a.z);
        _proj.project(camera);
        if (_proj.z < -1 || _proj.z > 1) continue;
        if (_proj.x < -0.92 || _proj.x > 0.92 || _proj.y < -0.78 || _proj.y > 0.85) continue;

        const sx = (_proj.x * 0.5 + 0.5) * viewportW;
        const sy = (-_proj.y * 0.5 + 0.5) * viewportH;
        const el = bubbleEls[used];
        if (el) {
          if (el.textContent !== a.bubbleText) {
            el.textContent = a.bubbleText;
          }
          el.style.opacity = a.bubbleTimer < 0.45 ? (a.bubbleTimer / 0.45).toFixed(2) : '1';
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
        used++;
      }
    }

    for (let i = used; i < bubbleEls.length; i++) {
      const el = bubbleEls[i];
      if (el && el.style.opacity !== '0') {
        el.style.opacity = '0';
        el.style.transform = 'translate3d(-9999px, -9999px, 0)';
      }
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const list of [this.agents, this.depotEnemies]) {
      for (let i = 0; i < list.length; i++) {
        list[i].cancelGlb?.();
        list[i].cancelGlb = undefined;
        list[i].glb?.dispose();
        list[i].glb = undefined;
      }
    }
  }
}
