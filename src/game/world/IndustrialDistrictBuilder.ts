import * as THREE from 'three';
import type { AabbCollider } from '../core/types';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { buildBuilding } from './BuildingBuilder';
import { CURB_HEIGHT } from './Terrain';
import { buildShippingContainers } from './UrbanDetailsBuilder';

function buildSiloCluster(
  x: number,
  z: number,
  lib: MaterialLibrary,
  colliders: AabbCollider[],
  occluders: THREE.Object3D[],
): THREE.Group {
  const g = new THREE.Group();
  const concreteMat = lib.standard('#b6b2a8', 0.88, 0.04);
  const trimMat = lib.standard('#c9402e', 0.55, 0.16);
  const steelMat = lib.standard('#5e6770', 0.48, 0.35);

  const offsets: [number, number, number, number][] = [
    [-3.6, 0, 2.7, 13.5],
    [2.4, 0, 2.7, 13.5],
    [-0.6, -5.0, 2.4, 11.2],
  ];
  for (let i = 0; i < offsets.length; i++) {
    const [ox, oz, r, h] = offsets[i];
    const cyl = new THREE.Mesh(lib.cylinder(r, r, h, 14), concreteMat);
    cyl.position.set(x + ox, CURB_HEIGHT + h / 2, z + oz);
    cyl.castShadow = true;
    cyl.receiveShadow = true;
    const band = new THREE.Mesh(lib.cylinder(r + 0.1, r + 0.1, 0.85, 14), trimMat);
    band.position.set(x + ox, CURB_HEIGHT + h - 1.6, z + oz);
    const cap = new THREE.Mesh(lib.cylinder(r * 0.55, r + 0.15, 1.3, 14), steelMat);
    cap.position.set(x + ox, CURB_HEIGHT + h + 0.65, z + oz);
    g.add(cyl, band, cap);
    occluders.push(cyl);

    colliders.push({
      id: `silo-${x}-${i}`,
      minX: x + ox - r,
      maxX: x + ox + r,
      minZ: z + oz - r,
      maxZ: z + oz + r,
      kind: 'building',
      color: '#a39e94',
    });
  }

  // Tall striped factory smokestack
  const stack = new THREE.Mesh(lib.cylinder(0.85, 1.45, 22, 10), concreteMat);
  stack.position.set(x + 6.5, CURB_HEIGHT + 11, z - 4.2);
  stack.castShadow = true;
  const stripe1 = new THREE.Mesh(lib.cylinder(1.06, 1.15, 2.6, 10), trimMat);
  stripe1.position.set(x + 6.5, CURB_HEIGHT + 15.5, z - 4.2);
  const stripe2 = new THREE.Mesh(lib.cylinder(0.92, 1.0, 2.4, 10), trimMat);
  stripe2.position.set(x + 6.5, CURB_HEIGHT + 19.6, z - 4.2);
  g.add(stack, stripe1, stripe2);

  return g;
}

function buildGarageBay(
  x: number,
  z: number,
  lib: MaterialLibrary,
  colliders: AabbCollider[],
  occluders: THREE.Object3D[],
): THREE.Group {
  const g = new THREE.Group();
  const wallMat = lib.standard('#42484f', 0.8, 0.12);
  const accentMat = lib.standard('#f5b841', 0.45, 0.15);
  const floorMat = lib.standard('#2d3136', 0.9, 0.05);
  const doorMat = lib.standard('#1e2226', 0.65, 0.2);

  // Open drive-in shelter on the north-west block (Garagem do Chinelão)
  const w = 14.5;
  const d = 11.2;
  const h = 4.6;

  const backWall = new THREE.Mesh(lib.box(w, h, 0.6), wallMat);
  backWall.position.set(x, CURB_HEIGHT + h / 2, z - d / 2);
  const leftWall = new THREE.Mesh(lib.box(0.6, h, d), wallMat);
  leftWall.position.set(x - w / 2, CURB_HEIGHT + h / 2, z);
  const rightWall = new THREE.Mesh(lib.box(0.6, h, d), wallMat);
  rightWall.position.set(x + w / 2, CURB_HEIGHT + h / 2, z);
  const roof = new THREE.Mesh(lib.box(w + 0.8, 0.55, d + 1.4), wallMat);
  roof.position.set(x, CURB_HEIGHT + h + 0.25, z + 0.2);
  const fascia = new THREE.Mesh(lib.box(w + 0.95, 0.45, 0.25), accentMat);
  fascia.position.set(x, CURB_HEIGHT + h + 0.2, z + d / 2 + 0.9);
  const bayFloor = new THREE.Mesh(lib.plane(w - 1.2, d - 0.6), floorMat);
  bayFloor.rotation.x = -Math.PI / 2;
  bayFloor.position.set(x, CURB_HEIGHT + 0.025, z);
  // Subtle bay parking lines
  const stripe = new THREE.Mesh(lib.plane(0.22, d - 2.4), accentMat);
  stripe.rotation.x = -Math.PI / 2;
  stripe.position.set(x, CURB_HEIGHT + 0.032, z - 0.4);
  const innerDoor = new THREE.Mesh(lib.box(3.4, 2.8, 0.2), doorMat);
  innerDoor.position.set(x - 3.8, CURB_HEIGHT + 1.4, z - d / 2 + 0.4);

  // Overhead sign
  const signMat = lib.standard('#ffffff', 0.42, 0.1, 'garage_sign');
  signMat.map = lib.textures.createSignTexture({
    title: 'GARAGEM DO CHINELÃO',
    subtitle: 'GUARDE ATÉ 4 VEÍCULOS · [E]',
    bg: '#1c2026',
    fg: '#f5c332',
    accent: '#e85d44',
  });
  const signBoard = new THREE.Mesh(lib.box(9.8, 1.55, 0.24), [
    wallMat,
    wallMat,
    wallMat,
    wallMat,
    signMat,
    signMat,
  ]);
  signBoard.position.set(x, CURB_HEIGHT + h + 1.25, z + d / 2 + 0.85);

  g.add(backWall, leftWall, rightWall, roof, fascia, bayFloor, stripe, innerDoor, signBoard);
  occluders.push(backWall, leftWall, rightWall);

  // Perimeter colliders keeping the front open for driving right inside!
  colliders.push(
    { id: 'garage-back', minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2 - 0.4, maxZ: z - d / 2 + 0.4, kind: 'building', color: '#4c545c' },
    { id: 'garage-left', minX: x - w / 2 - 0.4, maxX: x - w / 2 + 0.4, minZ: z - d / 2, maxZ: z + d / 2, kind: 'building', color: '#4c545c' },
    { id: 'garage-right', minX: x + w / 2 - 0.4, maxX: x + w / 2 + 0.4, minZ: z - d / 2, maxZ: z + d / 2, kind: 'building', color: '#4c545c' },
  );
  return g;
}

function buildParkingLotMarkings(x: number, z: number, lib: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const tarmacMat = lib.standard('#383c42', 0.9, 0.02);
  const lineMat = lib.standard('#f2e4b3', 0.85, 0.0);

  const pad = new THREE.Mesh(lib.plane(42, 26), tarmacMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(x, CURB_HEIGHT + 0.018, z);
  pad.receiveShadow = true;
  g.add(pad);

  for (let i = -3; i <= 3; i++) {
    const lineN = new THREE.Mesh(lib.plane(0.18, 5.4), lineMat);
    lineN.rotation.x = -Math.PI / 2;
    lineN.position.set(x + i * 5.2, CURB_HEIGHT + 0.026, z - 8.2);
    const lineS = lineN.clone();
    lineS.position.z = z + 8.2;
    g.add(lineN, lineS);
  }
  return g;
}

/**
 * Populates the Phase 3 expanded city chunks: Polo Industrial do Cimento,
 * Distrito Automotivo (with Garagem do Chinelão), Subúrbio da Laje,
 * Santa Gambiarra, Leme dos Boletos (public parking lot & east beach condos),
 * Parque Leste, and Residencial Brisa.
 */
export function populatePhase3Districts(
  groups: {
    indSul: THREE.Group;
    indNorte: THREE.Group;
    indTopo: THREE.Group;
    auto: THREE.Group;
    suburbio: THREE.Group;
    santa: THREE.Group;
    leme: THREE.Group;
    parqueLeste: THREE.Group;
    resBrisa: THREE.Group;
  },
  lib: MaterialLibrary,
  colliders: AabbCollider[],
  occluders: THREE.Object3D[],
): void {
  const addB = (target: THREE.Group, specs: Parameters<typeof buildBuilding>[0][]) => {
    for (const s of specs) target.add(buildBuilding(s, lib, colliders, occluders));
  };

  // --- Polo Industrial Sul (-177..-129, -40..-10) ---
  addB(groups.indSul, [
    {
      id: 'fabrica-cimento',
      style: 'portWarehouse',
      x: -154,
      z: -24.5,
      width: 19.5,
      depth: 13.0,
      height: 8.6,
      wallColor: '#8f8b80',
      accentColor: '#c9402e',
      sign: {
        title: 'CIMENTOS PACIÊNCIA',
        subtitle: 'POEIRA PREMIUM DESDE 1978',
        bg: '#402620',
        fg: '#fff7e0',
        accent: '#f5b841',
      },
      minimapColor: '#7c766d',
    },
  ]);
  groups.indSul.add(buildSiloCluster(-138, -32.5, lib, colliders, occluders));

  // --- Polo Industrial Norte (-177..-129, -81..-50) ---
  addB(groups.indNorte, [
    {
      id: 'metalurgica-gambiarra',
      style: 'portWarehouse',
      x: -154,
      z: -62,
      width: 22.0,
      depth: 14.0,
      height: 8.2,
      wallColor: '#6d7782',
      accentColor: '#d98a1c',
      sign: {
        title: 'METALÚRGICA SOLDA FINA',
        subtitle: 'PEÇAS, ESCADAS & PORTÕES',
        bg: '#1c2b3a',
        fg: '#fff7e0',
        accent: '#f5c332',
      },
    },
  ]);
  groups.indNorte.add(
    buildShippingContainers(
      [
        { x: -162, z: -75.5, stack: 2, color: '#b53328', label: 'CIM-04' },
        { x: -151, z: -75.5, stack: 1, color: '#2b5d7a', label: 'IND-19' },
        { x: -140, z: -75.5, stack: 2, color: '#3b734c', label: 'ACO-82' },
      ],
      lib,
      colliders,
      occluders,
    ),
  );

  // --- Distrito do Cimento (NW top block: -177..-129, -123..-91) ---
  addB(groups.indTopo, [
    {
      id: 'deposito-norte',
      style: 'portWarehouse',
      x: -152,
      z: -108,
      width: 24,
      depth: 14,
      height: 7.4,
      wallColor: '#7a7771',
      accentColor: '#1f5a78',
      sign: {
        title: 'CENTRAL DE CARGAS',
        subtitle: 'SETOR NORTE · ACESSO RÁPIDO',
        bg: '#16384d',
        fg: '#fff7e0',
        accent: '#f5b841',
      },
    },
  ]);
  groups.indTopo.add(buildSiloCluster(-166, -118, lib, colliders, occluders));

  // --- Distrito Automotivo (-119..-65, -123..-91) with Garagem do Chinelão! ---
  groups.auto.add(buildGarageBay(-84, -108.5, lib, colliders, occluders));
  addB(groups.auto, [
    {
      id: 'auto-pecas-turbo',
      style: 'commercialPopular',
      x: -108,
      z: -108,
      width: 14.0,
      depth: 11.5,
      height: 6.2,
      wallColor: '#c95c3f',
      trimColor: '#fff6e6',
      awning: ['#222830', '#f5b841'],
      sign: {
        title: 'TURBO DA ESQUINA',
        subtitle: 'AUTOPEÇAS & SOM AUTOMOTIVO',
        bg: '#232830',
        fg: '#fff7e0',
        accent: '#f5b841',
      },
    },
  ]);

  // --- Subúrbio da Laje / Comunidade da Antena (-55..55, -123..-91) ---
  addB(groups.suburbio, [
    {
      id: 'laje-oeste-1',
      style: 'colonialSobrado',
      x: -42,
      z: -105,
      width: 12,
      depth: 10,
      height: 7.4,
      wallColor: '#d97a4f',
      trimColor: '#fff6e8',
      shutterColor: '#2a4d69',
    },
    {
      id: 'laje-oeste-2',
      style: 'residentialMid',
      x: -21,
      z: -107,
      width: 14,
      depth: 10,
      height: 9.6,
      wallColor: '#e6c57a',
      trimColor: '#fff8ec',
      hasBalconies: true,
      sign: {
        title: 'BAR DO SINAL FRACO',
        subtitle: 'WIFI SÓ NA LAJE · ESPETO R$ 8',
        bg: '#1c4d4a',
        fg: '#fff7e0',
        accent: '#f5c332',
      },
    },
    {
      id: 'laje-leste-1',
      style: 'residentialMid',
      x: 20,
      z: -108,
      width: 14.5,
      depth: 10.5,
      height: 11.2,
      wallColor: '#90b8b0',
      trimColor: '#fff8ec',
      hasBalconies: true,
    },
    {
      id: 'laje-leste-2',
      style: 'colonialSobrado',
      x: 42,
      z: -107,
      width: 12.5,
      depth: 10,
      height: 7.8,
      wallColor: '#d9a452',
      trimColor: '#fff8ec',
      shutterColor: '#8f3a2b',
    },
  ]);

  // --- Santa Gambiarra (65..119, -123..-91) ---
  addB(groups.santa, [
    {
      id: 'sg-sobrado-1',
      style: 'colonialSobrado',
      x: 78,
      z: -106,
      width: 13.5,
      depth: 10.5,
      height: 8.2,
      wallColor: '#e8b996',
      trimColor: '#fff7ea',
      shutterColor: '#245e47',
    },
    {
      id: 'sg-artdeco',
      style: 'artDeco',
      x: 103,
      z: -106,
      width: 14.5,
      depth: 11,
      height: 13.6,
      wallColor: '#f0dfbe',
      trimColor: '#fffaf0',
      accentColor: '#9c2d3a',
      hasBalconies: true,
      sign: {
        title: 'SOLAR SANTA GAMBIARRA',
        subtitle: 'VISTA PRO MAR E PRO FIO',
        bg: '#521b22',
        fg: '#fff7e0',
        accent: '#f5c332',
      },
    },
  ]);

  // --- Leme dos Boletos (Far East south block: 129..177, -40..-10) ---
  groups.leme.add(buildParkingLotMarkings(153, -25, lib));
  addB(groups.leme, [
    {
      id: 'guarita-estacionamento',
      style: 'commercialPopular',
      x: 135,
      z: -16,
      width: 5.5,
      depth: 4.5,
      height: 3.6,
      wallColor: '#f2c14e',
      trimColor: '#1d252c',
      sign: {
        title: 'ROTATIVO R$ 25',
        subtitle: 'PIX OU CHORO',
        bg: '#1c242b',
        fg: '#f5c332',
        accent: '#e85d44',
      },
    },
  ]);

  // --- Parque Leste (129..177, -81..-50) ---
  addB(groups.parqueLeste, [
    {
      id: 'mercado-leste',
      style: 'commercialPopular',
      x: 148,
      z: -62,
      width: 16,
      depth: 12,
      height: 6.4,
      wallColor: '#e6d8c0',
      trimColor: '#1f6e4a',
      awning: ['#1f6e4a', '#f7f2e7'],
      sign: {
        title: 'MERCADO DO LESTE',
        subtitle: 'AÇAÍ, PADARIA & FEIRA',
        bg: '#154d34',
        fg: '#fff7e0',
        accent: '#f5c332',
      },
    },
    {
      id: 'torre-leme',
      style: 'modernGlass',
      x: 168,
      z: -70,
      width: 10.5,
      depth: 12,
      height: 22.0,
      wallColor: '#253c4f',
      glassColor: '#3f84b0',
      trimColor: '#d4e2ea',
      accentColor: '#1c4d70',
    },
  ]);

  // --- Residencial Brisa (Far East north block: 129..177, -123..-91) ---
  addB(groups.resBrisa, [
    {
      id: 'brisa-torre-1',
      style: 'residentialMid',
      x: 146,
      z: -107,
      width: 14,
      depth: 12,
      height: 14.8,
      wallColor: '#e6dfd2',
      trimColor: '#fffaf0',
      hasBalconies: true,
    },
    {
      id: 'brisa-torre-2',
      style: 'residentialMid',
      x: 166,
      z: -107,
      width: 13,
      depth: 12,
      height: 12.2,
      wallColor: '#c9b39c',
      trimColor: '#fffaf0',
      hasBalconies: true,
      facing: 'N',
    },
  ]);
}
