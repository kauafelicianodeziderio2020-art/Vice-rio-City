import * as THREE from 'three';
import { ChunkManager } from '../chunks/ChunkManager';
import type { AabbCollider } from '../core/types';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { mergeStaticMeshesByMaterial } from '../rendering/MeshMerge';
import { buildBuilding, type BuildingSpec } from './BuildingBuilder';
import {
  buildCoastalPalms,
  buildShadeTrees,
  type PalmSpec,
  type TreeSpec,
} from './FoliageBuilder';
import {
  NITEROI_BLOCKS,
  NITEROI_H_ROADS,
  NITEROI_NORTH_EDGE,
  NITEROI_V_ROADS,
  SECOND_CITY_POIS,
} from './SecondCityLayout';
import { buildBeachKiosk } from './StreetProps';
import { CURB_HEIGHT, groundHeightAt } from './Terrain';
import { buildStreetLamps, type LampSpec } from './UrbanDetailsBuilder';

const _dummy = new THREE.Object3D();

export interface BuiltSecondCity {
  group: THREE.Group;
  update: (elapsed: number) => void;
}

/**
 * Builds the complete second city — **Niterói do Pix** (x: 382..766, z: -192..34) —
 * seamlessly connected across Baía de Guanabarata by both drivable bridges.
 * Features a distinctly modern cool-glass, concrete-white, teal & tech palette
 * contrasting with warm colonial/beachfront Vice Rio City:
 * - Vale do Pix (glass fintech towers & coworking café with accessible interior)
 * - Arena do Vôlei Furado (futuristic Niemeyer-style saucer dome stadium)
 * - Parque da Laje Verde (large green park & reflecting lake)
 * - Posto Pix Turbo, Oficina Martelo Digital & Garagem do Estagiário
 * - Polo Petroquímico Pix (white spherical LPG storage tanks & smokestacks)
 * - Autódromo Improvisado (red/white apex curbs, start gantry & grandstands)
 */
export function buildSecondCity(
  lib: MaterialLibrary,
  chunks: ChunkManager,
  colliders: AabbCollider[],
  occluders: THREE.Object3D[],
): BuiltSecondCity {
  const root = new THREE.Group();
  root.name = 'niteroi-do-pix-root';

  // ---- 1. Continuous ground base, beach, promenade & northern green ridge ----
  const asphaltBase = new THREE.Mesh(
    lib.plane(390, 170),
    (() => {
      const m = lib.standard('#d9dde2', 0.9, 0.02, 'niteroi_asphalt_base');
      m.map = lib.textures.createAsphaltMap(44, 18);
      m.bumpMap = lib.textures.createAsphaltBump(44, 18);
      m.bumpScale = 0.025;
      return m;
    })(),
  );
  asphaltBase.rotation.x = -Math.PI / 2;
  asphaltBase.position.set(577, 0.0, -76);
  asphaltBase.receiveShadow = true;
  root.add(asphaltBase);

  // Modern white-granite & teal-stripe promenade (Orla Icaraí Fake)
  const promMat = lib.standard('#e5e9ec', 0.84, 0.03, 'niteroi_promenade');
  promMat.map = lib.textures.createSidewalkMap(40, 2);
  const promenade = new THREE.Mesh(lib.box(390, CURB_HEIGHT, 8.4), promMat);
  promenade.position.set(577, CURB_HEIGHT / 2, 6.2);
  promenade.receiveShadow = true;
  root.add(promenade);

  const bikePath = new THREE.Mesh(lib.plane(386, 1.5), lib.standard('#1e7a8c', 0.82, 0.02));
  bikePath.rotation.x = -Math.PI / 2;
  bikePath.position.set(577, CURB_HEIGHT + 0.014, 3.0);
  bikePath.receiveShadow = true;
  root.add(bikePath);

  // Niterói beach sloping into ocean
  const sandGeo = lib.trackGeo(new THREE.PlaneGeometry(394, 38, 22, 8));
  sandGeo.rotateX(-Math.PI / 2);
  const sPos = sandGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const wx = sPos.getX(i) + 577;
    const wz = sPos.getZ(i) + 29;
    sPos.setY(i, groundHeightAt(wx, wz));
  }
  sandGeo.computeVertexNormals();
  const sandMat = lib.standard('#f3ebd8', 0.94, 0.0, 'niteroi_sand');
  sandMat.map = lib.textures.createSandMap(24, 3);
  const sand = new THREE.Mesh(sandGeo, sandMat);
  sand.position.set(577, 0, 29);
  sand.receiveShadow = true;
  root.add(sand);

  // Northern green hills framing Niterói do Pix
  const hillGeo = lib.trackGeo(new THREE.PlaneGeometry(410, 140, 36, 18));
  hillGeo.rotateX(-Math.PI / 2);
  const hPos = hillGeo.attributes.position as THREE.BufferAttribute;
  const hCenterZ = NITEROI_NORTH_EDGE - 66;
  for (let i = 0; i < hPos.count; i++) {
    const wx = hPos.getX(i) + 577;
    const wz = hPos.getZ(i) + hCenterZ;
    hPos.setY(i, groundHeightAt(wx, wz) - 0.05);
  }
  hillGeo.computeVertexNormals();
  const hill = new THREE.Mesh(hillGeo, lib.standard('#2f5d38', 0.94, 0.0));
  hill.position.set(577, 0, hCenterZ);
  hill.receiveShadow = true;
  root.add(hill);

  // ---- 2. Raised district slabs for all 20 blocks ----
  const slabsGroup = new THREE.Group();
  const curbMat = lib.standard('#c8cdd1', 0.85, 0.02);
  const techSlabMat = lib.standard('#dce2e8', 0.86, 0.03, 'niteroi_tech_slab');
  techSlabMat.map = lib.textures.createSidewalkMap(8, 6);
  const grassSlabMat = lib.standard('#4b8544', 0.94, 0.0, 'niteroi_park_grass');
  const indSlabMat = lib.standard('#aeb4b8', 0.9, 0.03, 'niteroi_ind_slab');
  indSlabMat.map = lib.textures.createConcretePortMap(8, 5);
  const trackSlabMat = lib.standard('#52575e', 0.88, 0.02, 'niteroi_track_slab');

  for (const blk of NITEROI_BLOCKS) {
    const bw = blk.maxX - blk.minX;
    const bd = blk.maxZ - blk.minZ;
    const cx = (blk.minX + blk.maxX) / 2;
    const cz = (blk.minZ + blk.maxZ) / 2;
    const isPark = blk.id === 'n-block-1-2' || blk.id === 'n-block-2-2' || blk.id === 'n-block-3-2';
    const isInd = blk.id === 'n-block-2-3' || blk.id === 'n-block-3-3';
    const isTrack = blk.id.endsWith('-4');
    const topMat = isPark ? grassSlabMat : isInd ? indSlabMat : isTrack ? trackSlabMat : techSlabMat;
    const slab = new THREE.Mesh(lib.box(bw, CURB_HEIGHT, bd), [
      curbMat, curbMat, topMat, curbMat, curbMat, curbMat,
    ]);
    slab.position.set(cx, CURB_HEIGHT / 2, cz);
    slab.receiveShadow = true;
    slabsGroup.add(slab);
  }
  mergeStaticMeshesByMaterial(slabsGroup, lib);
  root.add(slabsGroup);

  // Instanced dashed white/cyan road lines across Niterói's 6×5 road grid
  const dashes: { x: number; z: number; rotY: number }[] = [];
  for (const h of NITEROI_H_ROADS) {
    for (let x = 406; x <= 736; x += 6.5) {
      if (NITEROI_V_ROADS.some((v) => Math.abs(x - v.coord) < v.width / 2 + 4.5)) continue;
      dashes.push({ x, z: h.coord, rotY: 0 });
    }
  }
  for (const v of NITEROI_V_ROADS) {
    for (let z = -142; z <= -12; z += 6.5) {
      if (NITEROI_H_ROADS.some((h) => Math.abs(z - h.coord) < h.width / 2 + 4.5)) continue;
      dashes.push({ x: v.coord, z, rotY: Math.PI / 2 });
    }
  }
  const dashInst = new THREE.InstancedMesh(
    lib.plane(3.2, 0.22),
    lib.standard('#ecf2f7', 0.82, 0.0),
    dashes.length,
  );
  dashes.forEach((d, i) => {
    _dummy.position.set(d.x, 0.018, d.z);
    _dummy.rotation.set(-Math.PI / 2, 0, d.rotY);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    dashInst.setMatrixAt(i, _dummy.matrix);
  });
  dashInst.instanceMatrix.needsUpdate = true;
  root.add(dashInst);

  // ---- 3. Chunk-registered district groups ----
  const makeChunk = (name: string, cx: number, cz: number): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    root.add(g);
    chunks.registerTarget(cx, cz, g);
    return g;
  };

  const gFintechSul = makeChunk('n-chunk-fintech-sul', 432, -28);
  const gFintechNorte = makeChunk('n-chunk-fintech-norte', 466, -76);
  const gVilaTech = makeChunk('n-chunk-vila-tech', 466, -124);
  const gArena = makeChunk('n-chunk-arena', 568, -28);
  const gParque = makeChunk('n-chunk-parque', 568, -76);
  const gParqueNorte = makeChunk('n-chunk-parque-norte', 568, -124);
  const gBoteco = makeChunk('n-chunk-boteco', 636, -48);
  const gRefinaria = makeChunk('n-chunk-refinaria', 636, -124);
  const gAutodromoSul = makeChunk('n-chunk-autodromo-sul', 706, -32);
  const gAutodromoNorte = makeChunk('n-chunk-autodromo-norte', 706, -110);
  const gOrlaNiteroi = makeChunk('n-chunk-orla-niteroi', 500, 14);

  const addBuildings = (target: THREE.Group, specs: BuildingSpec[]) => {
    for (const s of specs) {
      target.add(buildBuilding(s, lib, colliders, occluders));
    }
  };

  // --- Vale do Pix Sul (Posto Pix Turbo, Oficina Martelo Digital, glass towers) ---
  addBuildings(gFintechSul, [
    {
      id: 'torre-pix-01',
      style: 'modernGlass',
      x: 416,
      z: -36,
      width: 14,
      depth: 12,
      height: 24,
      wallColor: '#1f3645',
      glassColor: '#2c84a8',
      trimColor: '#e4edf2',
      accentColor: '#28c4b5',
      sign: {
        title: 'TORRE DO PIX',
        subtitle: 'TRANSFIRA SEU DESTINO',
        bg: '#0c2c3d',
        fg: '#e8fbf9',
        accent: '#3be0c4',
      },
      minimapColor: '#256c85',
    },
    {
      id: 'oficina-martelo-digital',
      style: 'portWarehouse',
      x: 500,
      z: -24.5,
      width: 14,
      depth: 11,
      height: 5.4,
      wallColor: '#485966',
      accentColor: '#28c4b5',
      sign: {
        title: 'MARTELO DIGITAL',
        subtitle: 'REPARO EXPRESS · NITERÓI DO PIX',
        bg: '#162836',
        fg: '#e8fbf9',
        accent: '#3be0c4',
      },
      minimapColor: '#36586e',
    },
    {
      id: 'torre-nuvem-sul',
      style: 'modernGlass',
      x: 482,
      z: -39,
      width: 14,
      depth: 10,
      height: 18,
      wallColor: '#2a3d4d',
      glassColor: '#4690b8',
      trimColor: '#edf3f7',
      minimapColor: '#386f8c',
    },
    {
      id: 'cafe-unicornio',
      style: 'commercialPopular',
      x: 518,
      z: -38,
      width: 12,
      depth: 10,
      height: 6.2,
      wallColor: '#e6edf0',
      trimColor: '#1e7a8c',
      awning: ['#1e7a8c', '#e6edf0'],
      sign: {
        title: 'CAFÉ UNICÓRNIO',
        subtitle: 'ESPRESSO R$ 29 · PITCH GRÁTIS',
        bg: '#124e5c',
        fg: '#ffffff',
        accent: '#5ae6d1',
      },
      minimapColor: '#72a8b5',
    },
  ]);

  // Posto Pix Turbo (clean canopy with tight column colliders!)
  buildPostoPixTurbo(SECOND_CITY_POIS.postoEast.x, SECOND_CITY_POIS.postoEast.z, gFintechSul, lib, colliders, occluders);

  // --- Vale do Pix Norte & Coworking do Pix (3rd accessible interior!) ---
  addBuildings(gFintechNorte, [
    {
      id: 'coworking-pix-ext',
      style: 'modernGlass',
      x: 500,
      z: -68,
      width: 16,
      depth: 11,
      height: 10.5,
      wallColor: '#e2ebf0',
      glassColor: '#2a8f9c',
      trimColor: '#1c4252',
      accentColor: '#35d1b7',
      sign: {
        title: 'COWORKING DO PIX',
        subtitle: 'ENTRE · CAFÉ & STARTUP',
        bg: '#0e4752',
        fg: '#f2fffd',
        accent: '#49e6c6',
      },
      minimapColor: '#2d7d8a',
    },
    {
      id: 'torre-algoritmo',
      style: 'modernGlass',
      x: 422,
      z: -74,
      width: 14,
      depth: 12,
      height: 28,
      wallColor: '#22303c',
      glassColor: '#3a719c',
      trimColor: '#dfe8ed',
      minimapColor: '#2c5475',
    },
    {
      id: 'hotel-baia-azul',
      style: 'artDeco',
      x: 446,
      z: -74,
      width: 14,
      depth: 11,
      height: 16,
      wallColor: '#dce6ed',
      trimColor: '#ffffff',
      accentColor: '#1d7a94',
      hasBalconies: true,
      sign: {
        title: 'HOTEL BAÍA AZUL',
        subtitle: 'VISTA PRO BOLETO LONGO',
        bg: '#164d63',
        fg: '#fffdf7',
        accent: '#59e0d2',
      },
      minimapColor: '#6999ad',
    },
  ]);

  // Glowing door mat for Coworking do Pix interior
  const doorRing = new THREE.Mesh(
    lib.trackGeo(new THREE.RingGeometry(0.68, 0.96, 20)),
    lib.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#39e3c6',
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    ),
  );
  doorRing.rotation.x = -Math.PI / 2;
  doorRing.position.set(SECOND_CITY_POIS.cafeDoor.x, CURB_HEIGHT + 0.045, SECOND_CITY_POIS.cafeDoor.z);
  doorRing.userData.noMerge = true;
  gFintechNorte.add(doorRing);

  // --- Vila dos Estagiários & Garagem do Estagiário ---
  addBuildings(gVilaTech, [
    {
      id: 'garagem-estagiario',
      style: 'portWarehouse',
      x: 432,
      z: -115,
      width: 16,
      depth: 12,
      height: 5.8,
      wallColor: '#4c5c66',
      accentColor: '#f5b832',
      sign: {
        title: 'GARAGEM DO ESTAGIÁRIO',
        subtitle: 'GUARDE SEU CARRO · NITERÓI',
        bg: '#1c2a33',
        fg: '#fff8e0',
        accent: '#f5c332',
      },
      minimapColor: '#5c707d',
    },
    {
      id: 'res-nuvem-01',
      style: 'residentialMid',
      x: 492,
      z: -114,
      width: 15,
      depth: 9,
      height: 11.2,
      wallColor: '#c9dbe0',
      trimColor: '#f5fafc',
      hasBalconies: true,
    },
    {
      id: 'res-nuvem-02',
      style: 'residentialMid',
      x: 514,
      z: -114,
      width: 14,
      depth: 9,
      height: 9.6,
      wallColor: '#e2e6ec',
      trimColor: '#ffffff',
      hasBalconies: true,
    },
    {
      id: 'res-estagiario-03',
      style: 'residentialMid',
      x: 498,
      z: -138,
      width: 18,
      depth: 8.5,
      height: 10.0,
      wallColor: '#b7d4cc',
      trimColor: '#f5fbf9',
      hasBalconies: true,
    },
  ]);

  // --- Arena do Vôlei Furado (Iconic futuristic white saucer dome!) ---
  const ax = SECOND_CITY_POIS.arenaCenter.x;
  const az = SECOND_CITY_POIS.arenaCenter.z;
  const arenaGroup = new THREE.Group();
  const baseRing = new THREE.Mesh(
    lib.cylinder(19.5, 16.5, 4.2, 24),
    lib.standard('#d8e2e8', 0.55, 0.2),
  );
  baseRing.position.set(ax, CURB_HEIGHT + 2.1, az);
  baseRing.castShadow = true;
  baseRing.receiveShadow = true;
  const domeRoof = new THREE.Mesh(
    lib.cylinder(12.0, 21.8, 5.8, 24),
    lib.standard('#f4f7f9', 0.35, 0.25),
  );
  domeRoof.position.set(ax, CURB_HEIGHT + 7.1, az);
  domeRoof.castShadow = true;
  const accentBand = new THREE.Mesh(
    lib.cylinder(19.9, 19.9, 0.9, 24),
    lib.standard('#1e8a9c', 0.4, 0.28),
  );
  accentBand.position.set(ax, CURB_HEIGHT + 4.0, az);
  arenaGroup.add(baseRing, domeRoof, accentBand);
  gArena.add(arenaGroup);
  occluders.push(baseRing);
  // Accurate square-inscribed stadium collider so players can walk comfortably around the apron
  colliders.push({
    id: 'arena-volei-furado',
    minX: ax - 14.5,
    maxX: ax + 14.5,
    minZ: az - 14.5,
    maxZ: az + 14.5,
    kind: 'building',
    color: '#d8e2e8',
  });

  // --- Parque da Laje Verde (Reflecting lagoon + paths + shade trees) ---
  const lakeX = SECOND_CITY_POIS.parkLake.x;
  const lakeZ = SECOND_CITY_POIS.parkLake.z;
  const lakeWater = new THREE.Mesh(
    lib.cylinder(13.5, 13.5, 0.08, 24),
    lib.standard('#2195a8', 0.18, 0.35),
  );
  lakeWater.position.set(lakeX, CURB_HEIGHT + 0.03, lakeZ);
  const lakeRim = new THREE.Mesh(
    lib.trackGeo(new THREE.RingGeometry(13.2, 14.6, 24)),
    lib.standard('#cfd4d8', 0.85, 0.02),
  );
  lakeRim.rotation.x = -Math.PI / 2;
  lakeRim.position.set(lakeX, CURB_HEIGHT + 0.06, lakeZ);
  gParque.add(lakeWater, lakeRim);
  // North park pavilion
  const pav = new THREE.Mesh(lib.box(10, 3.6, 6), lib.standard('#f2f5f7', 0.7, 0.08));
  pav.position.set(568, CURB_HEIGHT + 1.8, -114);
  pav.castShadow = true;
  gParqueNorte.add(pav);
  colliders.push({
    id: 'parque-pav',
    minX: 563,
    maxX: 573,
    minZ: -117,
    maxZ: -111,
    kind: 'building',
    color: '#dce4e8',
  });

  // --- Jardim Boteco (Cozy modern bars, marina condos) ---
  addBuildings(gBoteco, [
    {
      id: 'bar-vista-baia',
      style: 'commercialPopular',
      x: 626,
      z: -24,
      width: 14,
      depth: 10,
      height: 5.5,
      wallColor: '#e8d7bd',
      trimColor: '#2a5f6e',
      awning: ['#1e7a8c', '#ffffff'],
      sign: {
        title: 'BOTECO VISTA PIX',
        subtitle: 'PETISCOS & CHOPP GELADO',
        bg: '#164d59',
        fg: '#fff9e6',
        accent: '#f5c332',
      },
      minimapColor: '#b39d7a',
    },
    {
      id: 'marina-condo-01',
      style: 'artDeco',
      x: 646,
      z: -36,
      width: 16,
      depth: 11,
      height: 15,
      wallColor: '#dce3e6',
      trimColor: '#ffffff',
      accentColor: '#2b6d80',
      hasBalconies: true,
    },
    {
      id: 'sobrado-niteroi-01',
      style: 'colonialSobrado',
      x: 628,
      z: -74,
      width: 14,
      depth: 10,
      height: 7.5,
      wallColor: '#9ec5cc',
      trimColor: '#ffffff',
      shutterColor: '#1f4e5c',
    },
    {
      id: 'sobrado-niteroi-02',
      style: 'colonialSobrado',
      x: 650,
      z: -74,
      width: 12,
      depth: 10,
      height: 8.2,
      wallColor: '#d9e3e8',
      trimColor: '#ffffff',
      shutterColor: '#24665d',
    },
  ]);

  // --- Polo Petroquímico Pix (Spherical storage tanks & industrial sheds) ---
  addBuildings(gRefinaria, [
    {
      id: 'refinaria-galpao',
      style: 'portWarehouse',
      x: 648,
      z: -138,
      width: 24,
      depth: 10,
      height: 7.8,
      wallColor: '#8d969e',
      accentColor: '#d97b1e',
      sign: {
        title: 'REFINARIA PIX ENERGIA',
        subtitle: '3 DIAS SEM ACIDENTES',
        bg: '#2b343b',
        fg: '#fff7e0',
        accent: '#f5b832',
      },
      minimapColor: '#76828a',
    },
  ]);
  const tankMat = lib.standard('#e8edf0', 0.42, 0.35);
  const tankBandMat = lib.standard('#d95b26', 0.55, 0.25);
  for (const [tx, tz, r] of [[622, -114, 5.2], [638, -114, 5.2], [654, -114, 4.6]] as const) {
    const sphere = new THREE.Mesh(lib.sphere(r, 14), tankMat);
    sphere.position.set(tx, CURB_HEIGHT + r + 1.0, tz);
    sphere.castShadow = true;
    const band = new THREE.Mesh(lib.cylinder(r + 0.08, r + 0.08, 0.55, 14), tankBandMat);
    band.position.set(tx, CURB_HEIGHT + r + 1.0, tz);
    gRefinaria.add(sphere, band);
    colliders.push({
      id: `lpg-tank-${tx}-${tz}`,
      minX: tx - r * 0.85,
      maxX: tx + r * 0.85,
      minZ: tz - r * 0.85,
      maxZ: tz + r * 0.85,
      kind: 'prop',
      color: '#cfd6db',
    });
  }

  // --- Autódromo Improvisado (Start/finish gantry, apex curbs & grandstands) ---
  const trackStrip = new THREE.Mesh(lib.plane(12, 134), lib.standard('#30353b', 0.9, 0.02));
  trackStrip.rotation.x = -Math.PI / 2;
  trackStrip.position.set(706, CURB_HEIGHT + 0.02, -76);
  trackStrip.receiveShadow = true;
  gAutodromoSul.add(trackStrip);

  const redCurbMat = lib.standard('#c9342b', 0.82, 0.02);
  const whiteCurbMat = lib.standard('#f2f0eb', 0.82, 0.02);
  for (let z = -138; z <= -14; z += 4) {
    const m = (z / 4) % 2 === 0 ? redCurbMat : whiteCurbMat;
    const curbL = new THREE.Mesh(lib.box(0.85, 0.14, 3.8), m);
    curbL.position.set(699.6, CURB_HEIGHT + 0.07, z);
    const curbR = curbL.clone();
    curbR.position.x = 712.4;
    gAutodromoSul.add(curbL, curbR);
  }
  // Start / finish gantry arch
  const sgL = new THREE.Mesh(lib.box(0.6, 5.4, 0.6), lib.standard('#252a30', 0.5, 0.4));
  sgL.position.set(698.8, CURB_HEIGHT + 2.7, -26);
  const sgR = sgL.clone();
  sgR.position.x = 713.2;
  const sgSignMat = lib.standard('#ffffff', 0.4, 0.1, 'autodromo_gantry');
  sgSignMat.map = lib.textures.createSignTexture({
    title: 'AUTÓDROMO IMPROVISADO',
    subtitle: 'RECORDE: UNO C/ ESCADA 0:41.2',
    bg: '#1c1f24',
    fg: '#ffffff',
    accent: '#e03c31',
  });
  const sgBoard = new THREE.Mesh(
    lib.box(15.2, 1.5, 0.35),
    [sgL.material, sgL.material, sgL.material, sgL.material, sgSignMat, sgSignMat],
  );
  sgBoard.position.set(706, CURB_HEIGHT + 5.1, -26);
  sgBoard.userData.noMerge = true;
  gAutodromoSul.add(sgL, sgR, sgBoard);

  // Grandstands on east side of Autódromo
  const stand = new THREE.Mesh(lib.box(8.5, 4.6, 36), lib.standard('#c8cfd6', 0.72, 0.08));
  stand.position.set(724, CURB_HEIGHT + 2.3, -72);
  stand.castShadow = true;
  gAutodromoNorte.add(stand);
  colliders.push({
    id: 'autodromo-stand',
    minX: 719.75,
    maxX: 728.25,
    minZ: -90,
    maxZ: -54,
    kind: 'building',
    color: '#b4bec7',
  });

  // --- Orla Icaraí Fake kiosks ---
  gOrlaNiteroi.add(buildBeachKiosk(436, 12.8, 'QUIOSQUE PIX', lib, colliders));
  gOrlaNiteroi.add(buildBeachKiosk(528, 12.8, 'QUIOSQUE NAVE', lib, colliders));
  gOrlaNiteroi.add(buildBeachKiosk(628, 12.8, 'QUIOSQUE MARINA', lib, colliders));

  // Merge static geometry inside every Niterói chunk group for high FPS
  const chunkGroups = [
    gFintechSul, gFintechNorte, gVilaTech, gArena, gParque, gParqueNorte,
    gBoteco, gRefinaria, gAutodromoSul, gAutodromoNorte, gOrlaNiteroi,
  ];
  for (const cg of chunkGroups) {
    const prev = cg.visible;
    cg.visible = true;
    mergeStaticMeshesByMaterial(cg, lib, occluders);
    cg.visible = prev;
  }

  // ---- 4. Instanced palms, park trees & sleek lamps ----
  const palms: PalmSpec[] = [];
  for (let x = 408; x <= 736; x += 22) {
    palms.push({ x, y: 0.02, z: 11.4, height: 7.8 + (x % 5) * 0.4, leanYaw: x * 0.11 });
  }
  root.add(buildCoastalPalms(palms, lib));

  const trees: TreeSpec[] = [
    { x: 546, y: CURB_HEIGHT, z: -60, kind: 'amendoeira', scale: 1.15 },
    { x: 590, y: CURB_HEIGHT, z: -60, kind: 'ipeAmarelo', scale: 1.1 },
    { x: 546, y: CURB_HEIGHT, z: -90, kind: 'ipeRoxo', scale: 1.08 },
    { x: 590, y: CURB_HEIGHT, z: -90, kind: 'amendoeira', scale: 1.12 },
    { x: 552, y: CURB_HEIGHT, z: -116, kind: 'ipeAmarelo', scale: 1.0 },
    { x: 584, y: CURB_HEIGHT, z: -116, kind: 'ipeRoxo', scale: 1.0 },
    { x: 468, y: CURB_HEIGHT, z: -12, kind: 'amendoeira', scale: 0.95 },
    { x: 526, y: CURB_HEIGHT, z: -12, kind: 'ipeAmarelo', scale: 1.0 },
  ];
  root.add(buildShadeTrees(trees, lib));

  const lamps: LampSpec[] = [];
  for (const h of NITEROI_H_ROADS) {
    for (let x = 416; x <= 724; x += 36) {
      if (NITEROI_V_ROADS.some((v) => Math.abs(x - v.coord) < v.width / 2 + 5.5)) continue;
      lamps.push({ x, z: h.coord - h.width / 2 - 0.85, rotY: 0 });
    }
  }
  root.add(buildStreetLamps(lamps, lib));

  // Pulsing start beacons for Corrida da Ponte & Entrega Expresso do Pix
  const raceRingMat = lib.trackMat(
    new THREE.MeshBasicMaterial({ color: '#ff5722', transparent: true, opacity: 0.78 }),
  );
  const raceRing = new THREE.Mesh(lib.trackGeo(new THREE.RingGeometry(1.1, 1.55, 22)), raceRingMat);
  raceRing.rotation.x = -Math.PI / 2;
  raceRing.position.set(SECOND_CITY_POIS.raceStart.x, CURB_HEIGHT + 0.06, SECOND_CITY_POIS.raceStart.z);
  root.add(raceRing);

  const courierRingMat = lib.trackMat(
    new THREE.MeshBasicMaterial({ color: '#3be0c4', transparent: true, opacity: 0.78 }),
  );
  const courierRing = new THREE.Mesh(lib.trackGeo(new THREE.RingGeometry(1.0, 1.4, 22)), courierRingMat);
  courierRing.rotation.x = -Math.PI / 2;
  courierRing.position.set(SECOND_CITY_POIS.courierStart.x, CURB_HEIGHT + 0.06, SECOND_CITY_POIS.courierStart.z);
  root.add(courierRing);

  return {
    group: root,
    update: (elapsed: number) => {
      const p1 = 0.94 + Math.sin(elapsed * 3.4) * 0.1;
      raceRing.scale.setScalar(p1);
      const p2 = 0.94 + Math.cos(elapsed * 3.0) * 0.1;
      courierRing.scale.setScalar(p2);
    },
  };
}

function buildPostoPixTurbo(
  cx: number,
  cz: number,
  target: THREE.Group,
  lib: MaterialLibrary,
  colliders: AabbCollider[],
  occluders: THREE.Object3D[],
): void {
  const canopyMat = lib.standard('#136f82', 0.45, 0.25);
  const stripeMat = lib.standard('#42e3c6', 0.4, 0.2);
  const colMat = lib.standard('#dce3e8', 0.6, 0.15);

  const roof = new THREE.Mesh(lib.box(12.6, 0.68, 7.6), canopyMat);
  roof.position.set(cx, CURB_HEIGHT + 4.35, cz);
  roof.castShadow = true;
  const trim = new THREE.Mesh(lib.box(12.8, 0.22, 7.8), stripeMat);
  trim.position.set(cx, CURB_HEIGHT + 4.02, cz);
  target.add(roof, trim);
  occluders.push(roof);

  // Tight pillar colliders so cars drive straight through under the canopy!
  for (const dx of [-4.6, 4.6]) {
    for (const dz of [-2.4, 2.4]) {
      const col = new THREE.Mesh(lib.box(0.46, 4.1, 0.46), colMat);
      col.position.set(cx + dx, CURB_HEIGHT + 2.05, cz + dz);
      col.castShadow = true;
      target.add(col);
      colliders.push({
        id: `posto-pix-col-${dx}-${dz}`,
        minX: cx + dx - 0.28,
        maxX: cx + dx + 0.28,
        minZ: cz + dz - 0.28,
        maxZ: cz + dz + 0.28,
        kind: 'canopy',
      });
    }
  }
}
