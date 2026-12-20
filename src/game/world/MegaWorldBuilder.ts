import * as THREE from 'three';
import type { ChunkManager } from '../chunks/ChunkManager';
import { mulberry32 } from '../core/random';
import type { AabbCollider } from '../core/types';
import type { MaterialLibrary } from '../rendering/MaterialLibrary';
import { mergeStaticMeshesByMaterial } from '../rendering/MeshMerge';
import {
  getOrganicRegionPolygon,
  MEGA_HIGHWAYS,
  MEGA_POIS,
  MEGA_REGIONS,
  type MegaRegionDef,
} from './MegaWorldLayout';
import { groundHeightAt, WATER_LEVEL } from './Terrain';

export interface MegaWorldHandle {
  group: THREE.Group;
  update: (elapsed: number) => void;
}

function addBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = false,
  receiveShadow = true,
  rotY = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  if (rotY !== 0) mesh.rotation.y = rotY;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function pushCollider(
  colliders: AabbCollider[],
  id: string,
  x: number,
  z: number,
  w: number,
  d: number,
  color = '#999288',
): void {
  colliders.push({
    id,
    minX: x - w * 0.5,
    maxX: x + w * 0.5,
    minZ: z - d * 0.5,
    maxZ: z + d * 0.5,
    kind: 'building',
    color,
  });
}

type FacadeKind = 'residential' | 'glass' | 'colonial';

interface DetailedBuildingOpts {
  parent: THREE.Group;
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  wallColor: string;
  kind?: FacadeKind;
  rotY?: number;
  colliders?: AabbCollider[];
  addTank?: boolean;
  addParapet?: boolean;
}

/**
 * Builds an organic curved 3D landmass slab directly from `getOrganicRegionPolygon`
 * so the 3D coastline matches the Tactical World Map & Minimap curve-for-curve
 * with zero harsh square boxes or gaps!
 */
function buildOrganicLandMesh(
  region: MegaRegionDef,
  mat: THREE.Material,
  topY: number,
  depth = 5.2,
): THREE.Mesh {
  const poly = getOrganicRegionPolygon(region, 36);
  const shape = new THREE.Shape();
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    // ExtrudeGeometry maps Shape (x, y) onto X-Y; rotating X by -PI/2 maps (x, y) -> (x, -z)
    if (i === 0) shape.moveTo(p.x, -p.z);
    else shape.lineTo(p.x, -p.z);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 3.2,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  // After rotateX(-PI/2), +Z maps to +Y; with bevelThickness=0.45 the top cap sits at depth + 0.45
  geo.translate(0, topY - depth - 0.45, 0);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.userData.noMerge = true;
  return mesh;
}

function buildGasStation(
  parent: THREE.Group,
  id: string,
  x: number,
  z: number,
  lib: MaterialLibrary,
  colliders: AabbCollider[],
): void {
  const y = Math.max(0.05, groundHeightAt(x, z));
  const canopyMat = lib.standard('#f2b824', 0.55, 0.15);
  const colMat = lib.standard('#2d3748', 0.7, 0.25);
  const pumpMat = lib.standard('#d9382b', 0.45, 0.2);
  const shopMat = lib.standard('#e8e2d5', 0.85, 0.02);
  const padMat = lib.standard('#9a9690', 0.9, 0.02);

  // Grounded concrete pad extending down into slope
  addBox(parent, 22, 3.0, 20, x, y - 1.45, z - 3, padMat, false, true);
  addBox(parent, 18, 0.9, 10, x, y + 5.2, z, canopyMat, true, true);
  addBox(parent, 0.7, 5.2, 0.7, x - 6.8, y + 2.6, z - 3.2, colMat);
  addBox(parent, 0.7, 5.2, 0.7, x + 6.8, y + 2.6, z - 3.2, colMat);
  addBox(parent, 0.7, 5.2, 0.7, x - 6.8, y + 2.6, z + 3.2, colMat);
  addBox(parent, 0.7, 5.2, 0.7, x + 6.8, y + 2.6, z + 3.2, colMat);
  addBox(parent, 1.2, 2.1, 0.9, x - 2.8, y + 1.05, z, pumpMat);
  addBox(parent, 1.2, 2.1, 0.9, x + 2.8, y + 1.05, z, pumpMat);
  addBox(parent, 12, 4.8, 6.2, x, y + 2.4, z - 8.2, shopMat, true, true);
  pushCollider(colliders, `${id}-shop`, x, z - 8.2, 12.2, 6.4, '#e8e2d5');
}

function addInstancedTrees(
  parent: THREE.Group,
  positions: { x: number; z: number; s: number }[],
  trunkMat: THREE.Material,
  crownMat: THREE.Material,
): void {
  if (positions.length === 0) return;
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.7, 7.2, 6);
  const crownGeo = new THREE.IcosahedronGeometry(4.2, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, positions.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    const y = groundHeightAt(p.x, p.z);
    // Embed trunk slightly below ground so trees never float on slopes
    dummy.position.set(p.x, y + 2.8 * p.s, p.z);
    dummy.scale.set(p.s, p.s, p.s);
    dummy.rotation.y = (i * 1.7) % (Math.PI * 2);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, y + 7.2 * p.s, p.z);
    dummy.scale.set(p.s * 1.18, p.s * 0.95, p.s * 1.18);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  parent.add(trunks, crowns);
}

/**
 * Builds the entire GTA-scale expanded territory around the preserved
 * Vice Rio City & São Carioca urban cores.
 * - Organic curved coastal landmasses derived directly from `getOrganicRegionPolygon`
 * - Continuous terrain-hugging multi-segment highway network (zero floating roads!)
 * - Real-world multi-story textured buildings with deep foundation skirts (zero floating boxes!)
 */
export function buildMegaWorld(
  lib: MaterialLibrary,
  chunks: ChunkManager,
  colliders: AabbCollider[],
  occluders: THREE.Object3D[],
): MegaWorldHandle {
  const group = new THREE.Group();
  group.name = 'phase6-mega-world';
  const rand = mulberry32(6060);

  // Shared PBR materials
  const grassMat = lib.standard('#365f30', 0.94, 0.0);
  const hillMat = lib.standard('#2d502b', 0.95, 0.0);
  const fieldMat = lib.standard('#647e31', 0.94, 0.0);
  const dirtMat = lib.standard('#8b6b46', 0.96, 0.0);
  const sandMat = lib.standard('#e5ce9c', 0.94, 0.0);
  const asphaltMat = lib.standard('#31353a', 0.9, 0.02);
  const stripeMat = lib.standard('#e9c23f', 0.72, 0.0);
  const concreteMat = lib.standard('#bdb7ab', 0.88, 0.02);
  const concreteDarkMat = lib.standard('#6b6a66', 0.9, 0.05);
  const whiteMat = lib.standard('#f0ece4', 0.78, 0.04);
  const glassMat = lib.standard('#2a5c78', 0.2, 0.58);
  const rustMat = lib.standard('#7d4932', 0.88, 0.15);
  const barnRedMat = lib.standard('#9e2b25', 0.86, 0.02);
  const siloMetalMat = lib.standard('#9ca6ad', 0.42, 0.65);
  const trunkMat = lib.standard('#5c4530', 0.95, 0.0);
  const canopyDarkMat = lib.standard('#244d22', 0.92, 0.0);
  const canopyMidMat = lib.standard('#3a6e30', 0.9, 0.0);
  const aquaMat = lib.standard('#1e88a3', 0.25, 0.35);
  const trimMat = lib.standard('#ece4d4', 0.82, 0.02);
  const roofMat = lib.standard('#595753', 0.92, 0.02);
  const tankBlueMat = lib.standard('#1e70b8', 0.46, 0.1);
  const accentColors = ['#d96b43', '#e8b954', '#4d8a99', '#c95c3f', '#6b8f5e', '#d6c3a5', '#e6dfd1'];

  // Cached procedural facade window materials (zero texture cloning!)
  const facadeMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const getFacadeMat = (kind: FacadeKind, wallColor: string): THREE.MeshStandardMaterial => {
    const key = `${kind}_${wallColor}`;
    const existing = facadeMatCache.get(key);
    if (existing) return existing;
    const baseTex =
      kind === 'glass'
        ? lib.textures.createModernGlassMap('#255370', '#d8d8d4', 3, 2)
        : kind === 'colonial'
          ? lib.textures.createColonialFacadeMap(wallColor, '#f0e7d6', '#2a6650')
          : lib.textures.createFacadeWindowMap(wallColor, '#ede4d4', '#263e52', 2, 1);
    const mat = lib.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: baseTex,
        roughness: kind === 'glass' ? 0.22 : 0.84,
        metalness: kind === 'glass' ? 0.56 : 0.04,
      }),
    );
    facadeMatCache.set(key, mat);
    return mat;
  };

  /**
   * Builds a grounded, real-world scaled, multi-story building with textured
   * window facades on all 4 sides, deep concrete foundation skirt extending below
   * the slope (NEVER floats!), rooftop parapet, and optional blue water tank.
   */
  const addDetailedBuilding = (opts: DetailedBuildingOpts): void => {
    const {
      parent,
      id,
      x,
      z,
      w,
      d,
      h,
      wallColor,
      kind = 'residential',
      rotY = 0,
      addTank = true,
      addParapet = true,
    } = opts;
    const groundY = groundHeightAt(x, z);
    const skirtDepth = 8.0; // Guaranteed deep grounding even on hillsides & curved slopes
    const totalH = h + skirtDepth;
    const facMat = getFacadeMat(kind, wallColor);

    const bldgGroup = new THREE.Group();
    bldgGroup.position.set(x, groundY, z);
    if (rotY !== 0) bldgGroup.rotation.y = rotY;
    bldgGroup.userData.noMerge = true;

    // Main multi-story windowed body extending cleanly below ground
    const bodyGeo = new THREE.BoxGeometry(w, totalH, d);
    const bodyMesh = new THREE.Mesh(bodyGeo, [facMat, facMat, roofMat, roofMat, facMat, facMat]);
    bodyMesh.position.y = h * 0.5 - skirtDepth * 0.5;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bodyMesh.userData.noMerge = true;
    bldgGroup.add(bodyMesh);

    // Concrete foundation plinth base band right at street level
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.45, 2.2, d + 0.45), concreteDarkMat);
    plinth.position.y = 0.0;
    plinth.receiveShadow = true;
    plinth.userData.noMerge = true;
    bldgGroup.add(plinth);

    // Rooftop cornice parapet
    if (addParapet) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.75, d + 0.5), trimMat);
      cap.position.y = h + 0.3;
      cap.userData.noMerge = true;
      bldgGroup.add(cap);
    }

    // Rooftop elevator bulkhead / Brazilian blue water tank
    if (addTank && h >= 10) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.05, 1.65, 8), tankBlueMat);
      tank.position.set(w * 0.22, h + 1.45, -d * 0.2);
      tank.userData.noMerge = true;
      bldgGroup.add(tank);
    }

    parent.add(bldgGroup);
    if (opts.colliders) {
      pushCollider(opts.colliders, id, x, z, w + 0.3, d + 0.3, wallColor);
    }
  };

  const regionById = new Map<string, MegaRegionDef>();
  for (const r of MEGA_REGIONS) regionById.set(r.id, r);

  const makeRegionChunk = (name: string, cx: number, cz: number): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    group.add(g);
    chunks.registerTarget(cx, cz, g);
    return g;
  };

  // ---------------------------------------------------------------------------
  // 1. Connecting Mega Highway Network (terrain-draped ribbons, ZERO floating slabs!)
  // ---------------------------------------------------------------------------
  for (const r of MEGA_HIGHWAYS) {
    const mx = (r.x1 + r.x2) * 0.5;
    const mz = (r.z1 + r.z2) * 0.5;
    const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
    const angle = Math.atan2(r.x2 - r.x1, r.z2 - r.z1);
    const gRoad = new THREE.Group();
    gRoad.name = `mega-road-${r.id}`;
    const mat = r.surface === 'dirt' ? dirtMat : asphaltMat;

    // Subdivide EVERY highway into short terrain-following segments so roads ramp smoothly
    // across transitions (e.g. São Carioca -> Lapa) and never float in midair!
    const segCount = Math.max(4, Math.ceil(len / 34));
    const isElevated = r.surface === 'viaduct';
    const deckThick = isElevated ? 1.3 : 1.6;
    for (let s = 0; s < segCount; s++) {
      const tA = s / segCount;
      const tB = (s + 1) / segCount;
      const xA = r.x1 + (r.x2 - r.x1) * tA;
      const zA = r.z1 + (r.z2 - r.z1) * tA;
      const xB = r.x1 + (r.x2 - r.x1) * tB;
      const zB = r.z1 + (r.z2 - r.z1) * tB;
      const yA = groundHeightAt(xA, zA);
      const yB = groundHeightAt(xB, zB);
      const segLen = Math.hypot(xB - xA, yB - yA, zB - zA);
      const cx = (xA + xB) * 0.5;
      const cy = (yA + yB) * 0.5;
      const cz = (zA + zB) * 0.5;

      const slab = new THREE.Mesh(new THREE.BoxGeometry(r.width, deckThick, segLen + 0.8), mat);
      slab.position.set(cx, cy - deckThick * 0.5 + 0.02, cz);
      slab.lookAt(xB, yB - deckThick * 0.5 + 0.02, zB);
      slab.receiveShadow = true;
      gRoad.add(slab);

      if (r.surface !== 'dirt') {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, segLen + 0.25), stripeMat);
        stripe.position.set(cx, cy + 0.035, cz);
        stripe.lookAt(xB, yB + 0.035, zB);
        gRoad.add(stripe);
      }
    }

    // Concrete piers beneath viaducts/bridges
    if (isElevated) {
      const piers = Math.max(2, Math.floor(len / 48));
      for (let p = 0; p <= piers; p++) {
        const t = p / piers;
        const px = r.x1 + (r.x2 - r.x1) * t;
        const pz = r.z1 + (r.z2 - r.z1) * t;
        const py = groundHeightAt(px, pz) - deckThick;
        const pierH = Math.max(2.5, py + 6);
        addBox(gRoad, r.width * 0.72, pierH, 2.8, px, py - pierH * 0.5, pz, concreteMat, false, true, angle);
      }
    }

    group.add(gRoad);
    chunks.registerTarget(mx, mz, gRoad);
  }

  // ---------------------------------------------------------------------------
  // 2. Barra da Esperança (Organic beach curve, lagoon & tall real-scale condos)
  // ---------------------------------------------------------------------------
  const gBarra = makeRegionChunk('chunk-barra-esperanca', -500, 30);
  const barraReg = regionById.get('barra-esperanca')!;
  gBarra.add(buildOrganicLandMesh(barraReg, grassMat, 0.34, 6.0));
  const barraSand = buildOrganicLandMesh(
    { ...barraReg, minZ: 96, maxZ: 215, minX: -750, maxX: -250 },
    sandMat,
    0.26,
    5.0,
  );
  gBarra.add(barraSand);
  const lagoonMesh = new THREE.Mesh(new THREE.CylinderGeometry(102, 102, 0.4, 28), aquaMat);
  lagoonMesh.scale.set(1.0, 1, 0.47);
  lagoonMesh.position.set(MEGA_POIS.barraLagoon.x, 0.32, MEGA_POIS.barraLagoon.z);
  gBarra.add(lagoonMesh);

  for (let i = 0; i < 10; i++) {
    const bx = -685 + i * 44;
    const bz = -62 - (i % 2) * 32;
    const bh = 36 + (i % 4) * 10; // Realistic 10-18 story beachfront condos!
    addDetailedBuilding({
      parent: gBarra,
      id: `barra-tower-${i}`,
      x: bx,
      z: bz,
      w: 22,
      d: 17,
      h: bh,
      wallColor: i % 2 === 0 ? '#ede9e1' : '#d5cfc4',
      kind: i % 3 === 0 ? 'glass' : 'residential',
      colliders,
    });
  }
  buildGasStation(gBarra, 'posto-barra', -495, -34, lib, colliders);
  const barraTrees: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < 42; i++) {
    barraTrees.push({ x: -720 + rand() * 440, z: 98 + rand() * 34, s: 0.9 + rand() * 0.5 });
  }
  addInstancedTrees(gBarra, barraTrees, trunkMat, canopyMidMat);
  mergeStaticMeshesByMaterial(gBarra, lib, occluders);

  // ---------------------------------------------------------------------------
  // 3. Jacaré Velho (Organic suburban landmass, canal & multi-story blocks)
  // ---------------------------------------------------------------------------
  const gJacare = makeRegionChunk('chunk-jacare-velho', -540, -280);
  gJacare.add(buildOrganicLandMesh(regionById.get('jacare-velho')!, grassMat, 1.05, 6.0));
  addBox(gJacare, 480, 0.5, 18, -540, 0.9, -260, aquaMat, false, false);
  for (let i = 0; i < 14; i++) {
    const bx = -760 + (i % 7) * 68;
    const bz = i < 7 ? -195 : -355;
    const bh = 12 + (i % 3) * 5.5;
    addDetailedBuilding({
      parent: gJacare,
      id: `jacare-bldg-${i}`,
      x: bx,
      z: bz,
      w: 24,
      d: 18,
      h: bh,
      wallColor: accentColors[i % accentColors.length],
      kind: i % 2 === 0 ? 'residential' : 'colonial',
      colliders,
    });
  }
  mergeStaticMeshesByMaterial(gJacare, lib, occluders);

  // ---------------------------------------------------------------------------
  // 4. Alto da Cruz (Hillside community & pirate radio tower)
  // ---------------------------------------------------------------------------
  const gAlto = makeRegionChunk('chunk-alto-da-cruz', -560, -580);
  gAlto.add(buildOrganicLandMesh(regionById.get('alto-da-cruz')!, hillMat, 1.4, 8.0));
  const altoPeak = new THREE.Mesh(new THREE.ConeGeometry(225, 42, 20), canopyDarkMat);
  altoPeak.position.set(-560, 18, -600);
  gAlto.add(altoPeak);
  for (let i = 0; i < 20; i++) {
    const hx = -700 + (i % 5) * 52 + (rand() - 0.5) * 14;
    const hz = -520 - Math.floor(i / 5) * 34;
    addDetailedBuilding({
      parent: gAlto,
      id: `alto-house-${i}`,
      x: hx,
      z: hz,
      w: 11,
      d: 10,
      h: 7.5 + (i % 3) * 3.5,
      wallColor: accentColors[i % accentColors.length],
      kind: 'colonial',
      addTank: true,
    });
  }
  const rx = MEGA_POIS.altoRadioTower.x;
  const rz = MEGA_POIS.altoRadioTower.z;
  const ry = groundHeightAt(rx, rz);
  addBox(gAlto, 3.4, 48, 3.4, rx, ry + 20, rz, rustMat, true);
  pushCollider(colliders, 'alto-radio-tower', rx, rz, 4.0, 4.0, '#7d4932');
  const radioBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(1.3, 8, 8),
    lib.trackMat(new THREE.MeshBasicMaterial({ color: '#ff4233' })),
  );
  radioBeacon.position.set(rx, ry + 45, rz);
  radioBeacon.userData.noMerge = true;
  gAlto.add(radioBeacon);
  mergeStaticMeshesByMaterial(gAlto, lib, occluders);

  // ---------------------------------------------------------------------------
  // 5. Serra do Boleto & Hotel Fantasma da Serra
  // ---------------------------------------------------------------------------
  const gSerra = makeRegionChunk('chunk-serra-boleto', -40, -490);
  gSerra.add(buildOrganicLandMesh(regionById.get('serra-do-boleto')!, hillMat, 14.2, 18.0));
  const hx = MEGA_POIS.hotelFantasma.x;
  const hz = MEGA_POIS.hotelFantasma.z;
  addDetailedBuilding({
    parent: gSerra,
    id: 'hotel-fantasma-main',
    x: hx,
    z: hz,
    w: 40,
    d: 18,
    h: 28,
    wallColor: '#7a756c',
    kind: 'residential',
    colliders,
  });
  buildGasStation(gSerra, 'posto-serra', -102, -485, lib, colliders);
  const serraTrees: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < 68; i++) {
    const tx = -230 + rand() * 430;
    const tz = -620 + rand() * 290;
    if (Math.hypot(tx - hx, tz - hz) < 38) continue;
    serraTrees.push({ x: tx, z: tz, s: 1.0 + rand() * 0.85 });
  }
  addInstancedTrees(gSerra, serraTrees, trunkMat, canopyDarkMat);
  mergeStaticMeshesByMaterial(gSerra, lib, occluders);

  // ---------------------------------------------------------------------------
  // 6. Vale da Roça · Vila do Sapo (Organic rural plains, church, barns, silos)
  // ---------------------------------------------------------------------------
  const gRural = makeRegionChunk('chunk-vale-da-roca', -120, -760);
  gRural.add(buildOrganicLandMesh(regionById.get('vale-da-roca')!, fieldMat, 8.1, 14.0));
  const fx = MEGA_POIS.seuJoaoFarm.x;
  const fz = MEGA_POIS.seuJoaoFarm.z;
  addBox(gRural, 26, 13, 18, fx, 8.1 + 4.5, fz, barnRedMat, true, true);
  addBox(gRural, 28, 2.4, 20, fx, 8.1 + 12.1, fz, rustMat);
  const silo1 = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 21, 12), siloMetalMat);
  silo1.position.set(fx + 19, 8.1 + 10.5, fz - 2);
  const silo2 = silo1.clone();
  silo2.position.x = fx + 29;
  gRural.add(silo1, silo2);
  pushCollider(colliders, 'seu-joao-barn', fx, fz, 26.5, 18.5, '#9e2b25');

  const vx = MEGA_POIS.vilaDoSapo.x;
  const vz = MEGA_POIS.vilaDoSapo.z;
  addDetailedBuilding({ parent: gRural, id: 'sapo-church', x: vx + 26, z: vz - 24, w: 18, d: 14, h: 12, wallColor: '#f1ede6', kind: 'colonial', colliders });
  addBox(gRural, 5.5, 24, 5.5, vx + 26, 8.1 + 12, vz - 30, whiteMat);
  addDetailedBuilding({ parent: gRural, id: 'sapo-shop-1', x: vx - 28, z: vz - 20, w: 16, d: 12, h: 8.5, wallColor: '#d6c3a5', kind: 'colonial', colliders });
  addDetailedBuilding({ parent: gRural, id: 'sapo-shop-2', x: vx + 28, z: vz + 22, w: 16, d: 12, h: 8.5, wallColor: '#e8b954', kind: 'colonial', colliders });
  buildGasStation(gRural, 'posto-roca', -158, -735, lib, colliders);
  mergeStaticMeshesByMaterial(gRural, lib, occluders);

  // ---------------------------------------------------------------------------
  // 7. Usina Desativada do Norte (Abandoned cooling towers & turbine hall)
  // ---------------------------------------------------------------------------
  const gUsina = makeRegionChunk('chunk-usina-norte', 370, -510);
  gUsina.add(buildOrganicLandMesh(regionById.get('usina-norte')!, concreteDarkMat, 5.9, 10.0));
  for (let i = 0; i < 2; i++) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(18, 28, 52, 20, 1, true), concreteMat);
    tower.position.set(335 + i * 74, 31, -545);
    tower.castShadow = true;
    tower.material = lib.trackMat(
      new THREE.MeshStandardMaterial({ color: '#aba69e', roughness: 0.9, side: THREE.DoubleSide }),
    );
    gUsina.add(tower);
    pushCollider(colliders, `usina-tower-${i}`, 335 + i * 74, -545, 48, 48, '#aba69e');
  }
  addBox(gUsina, 72, 22, 30, 370, 15.5, -478, rustMat, true, true);
  pushCollider(colliders, 'usina-hall', 370, -478, 73, 31, '#7d4932');
  mergeStaticMeshesByMaterial(gUsina, lib, occluders);

  // ---------------------------------------------------------------------------
  // 8. Porto Velho & Gamboa (Organic north dockyards & tall warehouses)
  // ---------------------------------------------------------------------------
  const gPortoVelho = makeRegionChunk('chunk-porto-velho-gamboa', 680, -290);
  gPortoVelho.add(buildOrganicLandMesh(regionById.get('porto-velho')!, concreteDarkMat, 0.35, 6.0));
  gPortoVelho.add(buildOrganicLandMesh(regionById.get('gamboa')!, concreteDarkMat, 0.55, 6.0));
  for (let i = 0; i < 8; i++) {
    const wx = 445 + i * 76;
    const wz = i % 2 === 0 ? -245 : -345;
    addDetailedBuilding({
      parent: gPortoVelho,
      id: `pv-warehouse-${i}`,
      x: wx,
      z: wz,
      w: 44,
      d: 24,
      h: 14,
      wallColor: i % 3 === 0 ? '#7d4932' : '#9c988f',
      kind: 'residential',
      addTank: false,
      colliders,
    });
  }
  mergeStaticMeshesByMaterial(gPortoVelho, lib, occluders);

  // ---------------------------------------------------------------------------
  // 9. Lapa & Santa Teresa (Arcos da Lapa + FULLY GROUNDED colonial buildings!)
  //    Fixes the floating colored blocks seen in image_a6b85bfd.png!
  // ---------------------------------------------------------------------------
  const gLapa = makeRegionChunk('chunk-lapa-santa-teresa', 920, -10);
  gLapa.add(buildOrganicLandMesh(regionById.get('lapa-santa-teresa')!, grassMat, 0.05, 6.0));
  const ax = MEGA_POIS.arcosDaLapa.x;
  const az = MEGA_POIS.arcosDaLapa.z;
  const ay = groundHeightAt(ax, az);
  addBox(gLapa, 98, 3.4, 7.2, ax, ay + 16.5, az, whiteMat, true, true);
  for (let i = 0; i < 7; i++) {
    addBox(gLapa, 6.4, 22, 7.0, ax - 42 + i * 14, ay + 6.5, az, whiteMat, true, true);
  }
  addBox(gLapa, 13, 4.8, 4.4, ax, ay + 20.5, az, lib.standard('#f2b824', 0.48, 0.2)); // Classic yellow tram

  for (let i = 0; i < 12; i++) {
    const cx = 824 + (i % 4) * 58;
    const cz = 26 + Math.floor(i / 4) * 38;
    const bh = 13 + (i % 3) * 6; // Real 3-6 story Lapa sobrados & townhouses!
    addDetailedBuilding({
      parent: gLapa,
      id: `lapa-bldg-${i}`,
      x: cx,
      z: cz,
      w: 22,
      d: 16,
      h: bh,
      wallColor: accentColors[i % accentColors.length],
      kind: 'colonial',
      colliders,
    });
  }
  const lapaTrees: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < 34; i++) {
    const tx = 790 + rand() * 265;
    const tz = -125 + rand() * 235;
    // Keep highway lane (z=-4) & Arcos facade clear for unobstructed driving & gantry sightline
    if (Math.abs(tz + 4) < 15) continue;
    if (Math.abs(tx - 920) < 14) continue;
    lapaTrees.push({ x: tx, z: tz, s: 0.9 + rand() * 0.5 });
  }
  addInstancedTrees(gLapa, lapaTrees, trunkMat, canopyMidMat);
  mergeStaticMeshesByMaterial(gLapa, lib, occluders);

  // ---------------------------------------------------------------------------
  // 10. Aeroporto Internacional de Vice Rio (Runway, Tower, Hangars, Jets)
  // ---------------------------------------------------------------------------
  const gAero = makeRegionChunk('chunk-aeroporto-internacional', 1340, -110);
  gAero.add(buildOrganicLandMesh(regionById.get('aeroporto-internacional')!, grassMat, 1.55, 7.0));
  const rwx = MEGA_POIS.aeroportoRunway.x;
  const rwz = MEGA_POIS.aeroportoRunway.z;
  addBox(gAero, 430, 0.4, 36, rwx, 1.65, rwz, asphaltMat, false, true);
  for (let i = -8; i <= 8; i++) {
    addBox(gAero, 14, 0.46, 1.4, rwx + i * 24, 1.69, rwz, whiteMat, false, false);
  }
  // Control tower
  addBox(gAero, 11, 42, 11, 1260, 21.6, -210, whiteMat, true, true);
  addBox(gAero, 17, 8, 17, 1260, 44.6, -210, glassMat, true, false);
  pushCollider(colliders, 'aero-tower', 1260, -210, 12, 12, '#f1ede6');
  // Passenger terminal (real-scale glass concourse!) + 3 hangars
  addDetailedBuilding({
    parent: gAero,
    id: 'aero-terminal',
    x: 1200,
    z: -200,
    w: 96,
    d: 36,
    h: 18,
    wallColor: '#ece9e2',
    kind: 'glass',
    addTank: false,
    colliders,
  });
  for (let i = 0; i < 3; i++) {
    const hgx = 1360 + i * 74;
    addBox(gAero, 52, 18, 40, hgx, 9.6, -215, concreteMat, true, true);
    pushCollider(colliders, `aero-hangar-${i}`, hgx, -215, 53, 41, '#bab4a9');
  }
  // Parked stylized regional jet on apron
  addBox(gAero, 36, 4.6, 4.8, 1340, 4.4, -162, whiteMat, true);
  addBox(gAero, 9.2, 1.1, 32, 1338, 3.8, -162, whiteMat, true);
  addBox(gAero, 4.6, 8.2, 1.1, 1324, 7.8, -162, barnRedMat);
  buildGasStation(gAero, 'posto-aero', 1120, -140, lib, colliders);
  mergeStaticMeshesByMaterial(gAero, lib, occluders);

  // ---------------------------------------------------------------------------
  // 11. Praia do Povo & Vila do Povo (Organic curved beach + grounded apartments)
  // ---------------------------------------------------------------------------
  const gPovo = makeRegionChunk('chunk-praia-vila-povo', 980, 260);
  gPovo.add(buildOrganicLandMesh(regionById.get('praia-do-povo')!, sandMat, 0.34, 6.0));
  gPovo.add(buildOrganicLandMesh(regionById.get('vila-do-povo')!, grassMat, 3.4, 8.0));
  for (let i = 0; i < 16; i++) {
    const px = 1095 + (i % 4) * 68;
    const pz = 165 + Math.floor(i / 4) * 56;
    addDetailedBuilding({
      parent: gPovo,
      id: `povo-bldg-${i}`,
      x: px,
      z: pz,
      w: 24,
      d: 18,
      h: 14 + (i % 3) * 7,
      wallColor: accentColors[i % accentColors.length],
      kind: 'residential',
      colliders,
    });
  }
  const povoTrees: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < 42; i++) {
    povoTrees.push({ x: 480 + rand() * 540, z: 255 + rand() * 42, s: 0.85 + rand() * 0.5 });
  }
  addInstancedTrees(gPovo, povoTrees, trunkMat, canopyMidMat);
  mergeStaticMeshesByMaterial(gPovo, lib, occluders);

  // ---------------------------------------------------------------------------
  // 12. Ilha do Sol (Organic curved island, lighthouse & palms)
  // ---------------------------------------------------------------------------
  const gIlha = makeRegionChunk('chunk-ilha-do-sol', 1400, 650);
  gIlha.add(buildOrganicLandMesh(regionById.get('ilha-do-sol')!, sandMat, 0.9, 6.0));
  const islHill = new THREE.Mesh(new THREE.ConeGeometry(135, 22, 22), grassMat);
  islHill.position.set(1410, 9.2, 650);
  gIlha.add(islHill);

  const lx = MEGA_POIS.ilhaDoSolLighthouse.x;
  const lz = MEGA_POIS.ilhaDoSolLighthouse.z;
  const ly = groundHeightAt(lx, lz);
  const lighthouse = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 4.8, 34, 14), whiteMat);
  lighthouse.position.set(lx, ly + 15, lz);
  lighthouse.castShadow = true;
  gIlha.add(lighthouse);
  const lhBand = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.1, 7, 14), barnRedMat);
  lhBand.position.set(lx, ly + 17, lz);
  gIlha.add(lhBand);
  const lhBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(2.4, 10, 10),
    lib.trackMat(new THREE.MeshBasicMaterial({ color: '#ffe58f' })),
  );
  lhBeacon.position.set(lx, ly + 33, lz);
  lhBeacon.userData.noMerge = true;
  gIlha.add(lhBeacon);
  pushCollider(colliders, 'ilha-sol-lighthouse', lx, lz, 9, 9, '#f1ede6');

  const ilhaTrees: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < 46; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = 32 + rand() * 145;
    ilhaTrees.push({ x: 1400 + Math.cos(ang) * rad, z: 650 + Math.sin(ang) * rad * 0.8, s: 0.9 + rand() * 0.65 });
  }
  addInstancedTrees(gIlha, ilhaTrees, trunkMat, canopyMidMat);
  mergeStaticMeshesByMaterial(gIlha, lib, occluders);

  // ---------------------------------------------------------------------------
  // 13. Cabo do Oeste & Praia Brava (Organic headland cliffs, Lighthouse, Cabanas)
  // ---------------------------------------------------------------------------
  const gCabo = makeRegionChunk('chunk-cabo-do-oeste', -1110, 10);
  const caboReg = regionById.get('cabo-do-oeste')!;
  gCabo.add(buildOrganicLandMesh(caboReg, grassMat, 1.0, 6.5));
  gCabo.add(
    buildOrganicLandMesh(
      { ...caboReg, minZ: 135, maxZ: 330, minX: -1350, maxX: -860 },
      sandMat,
      0.42,
      5.5,
    ),
  );
  const clx = MEGA_POIS.caboOesteLighthouse.x;
  const clz = MEGA_POIS.caboOesteLighthouse.z;
  const cly = Math.max(1.0, groundHeightAt(clx, clz));
  const westTower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.5, 32, 12), whiteMat);
  westTower.position.set(clx, cly + 14, clz);
  westTower.castShadow = true;
  gCabo.add(westTower);
  const westBand = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.9, 6, 12), barnRedMat);
  westBand.position.set(clx, cly + 16, clz);
  gCabo.add(westBand);
  pushCollider(colliders, 'cabo-oeste-lighthouse', clx, clz, 8.5, 8.5, '#f1ede6');

  for (let i = 0; i < 8; i++) {
    const bx = -1240 + i * 48;
    addDetailedBuilding({
      parent: gCabo,
      id: `cabo-cabana-${i}`,
      x: bx,
      z: 145,
      w: 14,
      d: 10,
      h: 8.5 + (i % 2) * 3.5,
      wallColor: accentColors[i % accentColors.length],
      kind: 'colonial',
    });
  }
  buildGasStation(gCabo, 'posto-cabo-oeste', -1060, -34, lib, colliders);
  const caboTrees: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < 52; i++) {
    caboTrees.push({ x: -1310 + rand() * 420, z: -260 + rand() * 380, s: 0.9 + rand() * 0.6 });
  }
  addInstancedTrees(gCabo, caboTrees, trunkMat, canopyMidMat);
  mergeStaticMeshesByMaterial(gCabo, lib, occluders);

  // ---------------------------------------------------------------------------
  // 14. Pico Neblina & Represa (Organic alpine ridge, Dam, Observatory)
  // ---------------------------------------------------------------------------
  const gPico = makeRegionChunk('chunk-pico-neblina', -90, -1090);
  gPico.add(buildOrganicLandMesh(regionById.get('pico-neblina')!, hillMat, 16.0, 20.0));
  addBox(gPico, 280, 28, 22, -90, 20.0, -1060, concreteMat, true, true);
  pushCollider(colliders, 'pico-neblina-dam', -90, -1060, 280, 22, '#bab4a9');
  addBox(gPico, 260, 0.8, 120, -90, 29.0, -1140, lib.standard('#1b7f98', 0.2, 0.15), false, false);
  const ox = -90;
  const oz = -1195;
  addDetailedBuilding({ parent: gPico, id: 'pico-neblina-obs', x: ox, z: oz, w: 26, d: 24, h: 16, wallColor: '#f1ede6', kind: 'residential', addTank: false, colliders });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(12, 16, 12), glassMat);
  dome.position.set(ox, groundHeightAt(ox, oz) + 16, oz);
  gPico.add(dome);
  const picoTrees: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < 64; i++) {
    const px = -580 + rand() * 980;
    const pz = -1240 + rand() * 290;
    if (Math.hypot(px - ox, pz - oz) < 38) continue;
    picoTrees.push({ x: px, z: pz, s: 1.05 + rand() * 0.75 });
  }
  addInstancedTrees(gPico, picoTrees, trunkMat, canopyMidMat);
  mergeStaticMeshesByMaterial(gPico, lib, occluders);

  // ---------------------------------------------------------------------------
  // 15. Marina do Sol (Organic east resort coast, tall towers & yacht piers)
  // ---------------------------------------------------------------------------
  const gMarina = makeRegionChunk('chunk-marina-do-sol', 1920, 10);
  const marinaReg = regionById.get('marina-do-sol')!;
  gMarina.add(buildOrganicLandMesh(marinaReg, grassMat, 0.85, 6.0));
  gMarina.add(
    buildOrganicLandMesh(
      { ...marinaReg, minX: 2040, maxX: 2220, minZ: -360, maxZ: 360 },
      sandMat,
      0.35,
      5.5,
    ),
  );
  for (let i = 0; i < 5; i++) {
    const hz = -240 + i * 115;
    const hgt = 38 + (i % 3) * 14; // Real-scale luxury coastal resorts!
    addDetailedBuilding({
      parent: gMarina,
      id: `marina-hotel-${i}`,
      x: 1960,
      z: hz,
      w: 44,
      d: 34,
      h: hgt,
      wallColor: '#f2eee6',
      kind: 'glass',
      colliders,
    });
  }
  for (let i = 0; i < 3; i++) {
    const pz = 20 + i * 85;
    addBox(gMarina, 128, 0.7, 6.0, 2210, 0.55, pz, trunkMat, false, true);
    addBox(gMarina, 20, 3.8, 6.2, 2230, 1.3, pz + 9.5, whiteMat, true);
    addBox(gMarina, 10, 2.8, 4.6, 2232, 3.6, pz + 9.5, glassMat);
  }
  buildGasStation(gMarina, 'posto-marina', 1840, -34, lib, colliders);
  const marinaTrees: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < 42; i++) {
    marinaTrees.push({ x: 1680 + rand() * 380, z: -340 + rand() * 680, s: 0.9 + rand() * 0.6 });
  }
  addInstancedTrees(gMarina, marinaTrees, trunkMat, canopyMidMat);
  mergeStaticMeshesByMaterial(gMarina, lib, occluders);

  // ---------------------------------------------------------------------------
  // 16. Ponta dos Pescadores (Organic fishing island & grounded village houses)
  // ---------------------------------------------------------------------------
  const gPesc = makeRegionChunk('chunk-ponta-pescadores', 825, 670);
  gPesc.add(buildOrganicLandMesh(regionById.get('ponta-pescadores')!, sandMat, 0.85, 6.0));
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const fx = 825 + Math.cos(ang) * (88 + (i % 2) * 35);
    const fz = 670 + Math.sin(ang) * (62 + (i % 2) * 25);
    addDetailedBuilding({
      parent: gPesc,
      id: `pesc-house-${i}`,
      x: fx,
      z: fz,
      w: 14,
      d: 11,
      h: 7.5 + (i % 2) * 3.5,
      wallColor: accentColors[i % accentColors.length],
      kind: 'colonial',
      colliders,
    });
  }
  addBox(gPesc, 8.5, 0.7, 90, 825, 0.55, 815, trunkMat, false, true);
  addBox(gPesc, 15, 2.8, 5.2, 836, 0.85, 838, barnRedMat);
  addBox(gPesc, 15, 2.8, 5.2, 814, 0.85, 845, whiteMat);
  const pescTrees: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < 38; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = 28 + rand() * 175;
    pescTrees.push({ x: 825 + Math.cos(ang) * rad, z: 670 + Math.sin(ang) * rad * 0.72, s: 0.85 + rand() * 0.55 });
  }
  addInstancedTrees(gPesc, pescTrees, trunkMat, canopyMidMat);
  mergeStaticMeshesByMaterial(gPesc, lib, occluders);

  return {
    group,
    update: (elapsed) => {
      lhBeacon.visible = Math.sin(elapsed * 2.4) > -0.3;
      radioBeacon.visible = Math.sin(elapsed * 3.1) > 0;
    },
  };
}
