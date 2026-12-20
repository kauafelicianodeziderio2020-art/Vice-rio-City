import * as THREE from 'three';
import type { AabbCollider } from '../core/types';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { ESCADARIA, HARBOR_PIER } from './CityLayout';
import { CURB_HEIGHT } from './Terrain';

function makeSignMat(lib: MaterialLibrary, key: string, title: string, subtitle: string, bg: string, fg: string, accent: string): THREE.MeshStandardMaterial {
  const mat = lib.standard('#ffffff', 0.48, 0.08, `sp_sign_${key}`);
  if (!mat.map) {
    mat.map = lib.textures.createSignTexture({ title, subtitle, bg, fg, accent });
    mat.needsUpdate = true;
  }
  return mat;
}

/** Iconic Brazilian curved shell payphone ("Orelhão"). */
export function buildOrelhao(x: number, z: number, lib: MaterialLibrary, colliders: AabbCollider[]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, CURB_HEIGHT, z);
  const pole = new THREE.Mesh(lib.cylinder(0.06, 0.075, 1.55, 8), lib.standard('#30343a', 0.55, 0.5));
  pole.position.y = 0.78;
  pole.castShadow = true;
  const shell = new THREE.Mesh(lib.sphere(0.46, 10, 8), lib.standard('#1762a8', 0.34, 0.14));
  shell.scale.set(0.86, 1.24, 0.92);
  shell.position.y = 1.72;
  shell.castShadow = true;
  const handset = new THREE.Mesh(lib.box(0.24, 0.36, 0.2), lib.standard('#1a1d21', 0.5, 0.2));
  handset.position.set(0, 1.52, 0.18);
  g.add(pole, shell, handset);
  colliders.push({ id: `orelhao-${x}-${z}`, minX: x - 0.42, maxX: x + 0.42, minZ: z - 0.42, maxZ: z + 0.42, kind: 'prop' });
  return g;
}

/** Neighborhood newspaper & magazine kiosk ("Banca do Fofoca"). */
export function buildBancaDoFofoca(x: number, z: number, lib: MaterialLibrary, colliders: AabbCollider[]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, CURB_HEIGHT, z);
  const body = new THREE.Mesh(lib.box(2.7, 2.25, 1.85), lib.standard('#1d5e58', 0.65, 0.15));
  body.position.y = 1.12;
  body.castShadow = true;
  const roof = new THREE.Mesh(lib.box(3.2, 0.34, 2.45), lib.standard('#f2b72b', 0.55, 0.12));
  roof.position.y = 2.38;
  roof.castShadow = true;
  const rack = new THREE.Mesh(lib.box(2.2, 1.15, 0.2), lib.standard('#302822', 0.85, 0.02));
  rack.position.set(0, 0.85, 0.96);
  rack.rotation.x = -0.22;
  const magColors = ['#d94032', '#266ca8', '#f2b72b', '#228a58', '#f0e8d8', '#8f3a8e'];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      const mag = new THREE.Mesh(
        lib.box(0.32, 0.42, 0.06),
        lib.standard(magColors[(row * 5 + col) % magColors.length], 0.55, 0.05),
      );
      mag.position.set(-0.8 + col * 0.4, 0.62 + row * 0.46, 1.14 - row * 0.08 + 0.05);
      mag.rotation.x = -0.22;
      g.add(mag);
    }
  }
  const sign = new THREE.Mesh(
    lib.plane(2.9, 0.58),
    makeSignMat(lib, 'banca', 'BANCA DO FOFOCA', 'JORNAIS & BOATOS', '#17423e', '#fff7e0', '#f2b72b'),
  );
  sign.position.set(0, 2.66, 1.24);
  g.add(body, roof, rack, sign);
  colliders.push({ id: `banca-${x}`, minX: x - 1.36, maxX: x + 1.36, minZ: z - 0.94, maxZ: z + 1.06, kind: 'kiosk', color: '#1d5e58' });
  return g;
}

/** Classic Rio sidewalk boteco plastic tables & striped umbrellas. */
export function buildBotecoPatio(x: number, z: number, lib: MaterialLibrary, colliders: AabbCollider[]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, CURB_HEIGHT, z);
  const yellow = lib.standard('#f0b829', 0.58, 0.05);
  const red = lib.standard('#c83b2b', 0.72, 0.02);
  const white = lib.standard('#f0ebe0', 0.65, 0.04);
  const poleMat = lib.standard('#c8cdd3', 0.4, 0.65);

  const offsets: [number, number][] = [
    [-2.1, 0],
    [2.1, 0],
  ];
  for (let i = 0; i < offsets.length; i++) {
    const [ox, oz] = offsets[i];
    const top = new THREE.Mesh(lib.box(1.1, 0.08, 1.1), i === 0 ? yellow : white);
    top.position.set(ox, 0.74, oz);
    top.castShadow = true;
    const ped = new THREE.Mesh(lib.cylinder(0.08, 0.22, 0.72, 6), i === 0 ? yellow : white);
    ped.position.set(ox, 0.36, oz);
    const pole = new THREE.Mesh(lib.cylinder(0.03, 0.03, 2.35, 6), poleMat);
    pole.position.set(ox, 1.2, oz);
    const shade = new THREE.Mesh(lib.cylinder(0.18, 1.38, 0.42, 8), i === 0 ? red : lib.standard('#1762a8', 0.72, 0.02));
    shade.position.set(ox, 2.42, oz);
    shade.castShadow = true;
    g.add(top, ped, pole, shade);
    colliders.push({
      id: `boteco-table-${x}-${i}`,
      minX: x + ox - 0.62,
      maxX: x + ox + 0.62,
      minZ: z + oz - 0.62,
      maxZ: z + oz + 0.62,
      kind: 'prop',
    });
  }
  return g;
}

/** Sunlit Rio beach kiosk ("Quiosque Água de Coco") with thatched overhang. */
export function buildBeachKiosk(
  x: number,
  z: number,
  title: string,
  lib: MaterialLibrary,
  colliders: AabbCollider[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0.02, z);
  const deck = new THREE.Mesh(lib.box(4.8, 0.18, 3.6), lib.standard('#9a734a', 0.88, 0.02));
  deck.position.y = 0.09;
  const counter = new THREE.Mesh(lib.box(3.4, 1.12, 2.2), lib.standard('#1d7a66', 0.7, 0.08));
  counter.position.y = 0.74;
  counter.castShadow = true;
  const roof = new THREE.Mesh(lib.cylinder(0.45, 3.15, 1.1, 6), lib.standard('#c89c56', 0.94, 0.0));
  roof.position.y = 3.15;
  roof.castShadow = true;
  const postMat = lib.standard('#6d4c2f', 0.88, 0.02);
  for (const [px, pz] of [[-1.5, -0.95], [1.5, -0.95], [-1.5, 0.95], [1.5, 0.95]]) {
    const p = new THREE.Mesh(lib.cylinder(0.08, 0.09, 2.65, 6), postMat);
    p.position.set(px, 1.48, pz);
    g.add(p);
  }
  const sign = new THREE.Mesh(
    lib.plane(2.9, 0.62),
    makeSignMat(lib, `kiosk_${title}`, title, 'COCO GELADO · MATE', '#0e5243', '#fff7e0', '#f5c332'),
  );
  sign.rotation.y = Math.PI;
  sign.position.set(0, 2.38, -1.16);
  g.add(deck, counter, roof, sign);
  colliders.push({
    id: `kiosk-${x}-${z}`,
    minX: x - 2.0,
    maxX: x + 2.0,
    minZ: z - 1.4,
    maxZ: z + 1.4,
    kind: 'kiosk',
    color: '#c89c56',
  });
  return g;
}

/** Iconic Rio beach lifeguard watchtower ("Posto 6¾"). */
export function buildLifeguardPost(x: number, z: number, lib: MaterialLibrary, colliders: AabbCollider[]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, -0.32, z);
  const red = lib.standard('#c9342b', 0.62, 0.08);
  const white = lib.standard('#f3eee3', 0.72, 0.04);
  const base = new THREE.Mesh(lib.box(2.6, 2.1, 2.4), white);
  base.position.y = 1.05;
  base.castShadow = true;
  const deck = new THREE.Mesh(lib.box(3.4, 0.25, 3.1), red);
  deck.position.y = 2.22;
  const cabin = new THREE.Mesh(lib.box(2.4, 1.9, 2.2), white);
  cabin.position.y = 3.3;
  cabin.castShadow = true;
  const glass = new THREE.Mesh(lib.box(2.48, 0.78, 2.28), lib.standard('#1e3242', 0.16, 0.65));
  glass.position.y = 3.45;
  const roof = new THREE.Mesh(lib.box(3.1, 0.28, 2.9), red);
  roof.position.y = 4.38;
  g.add(base, deck, cabin, glass, roof);
  colliders.push({ id: `lifeguard-${x}`, minX: x - 1.5, maxX: x + 1.5, minZ: z - 1.4, maxZ: z + 1.4, kind: 'kiosk', color: '#c9342b' });
  return g;
}

/** Covered Rio bus shelter ("Linha 404 — Não Encontrada"). */
export function buildBusShelter(x: number, z: number, lib: MaterialLibrary, colliders: AabbCollider[]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, CURB_HEIGHT, z);
  const metal = lib.standard('#2d333b', 0.45, 0.55);
  const back = new THREE.Mesh(lib.box(4.2, 2.15, 0.12), lib.standard('#4b6578', 0.2, 0.4));
  back.position.set(0, 1.15, -0.58);
  const roof = new THREE.Mesh(lib.box(4.6, 0.18, 1.75), metal);
  roof.position.set(0, 2.38, 0.05);
  roof.castShadow = true;
  const bench = new THREE.Mesh(lib.box(3.1, 0.12, 0.46), lib.standard('#9a6c40', 0.85, 0.02));
  bench.position.set(0, 0.48, -0.2);
  const sign = new THREE.Mesh(
    lib.plane(1.1, 0.72),
    makeSignMat(lib, 'bus404', 'LINHA 404', 'NÃO ENCONTRADA', '#154c9e', '#fff', '#f5c332'),
  );
  sign.position.set(2.45, 2.05, 0);
  const post = new THREE.Mesh(lib.cylinder(0.05, 0.05, 2.4, 6), metal);
  post.position.set(2.45, 1.2, 0);
  g.add(back, roof, bench, sign, post);
  colliders.push({ id: `bus-${x}-${z}`, minX: x - 2.2, maxX: x + 2.2, minZ: z - 0.7, maxZ: z + 0.1, kind: 'prop' });
  return g;
}

/** Three-tier ornamental stone fountain for Centro · Largo da Garapa. */
export function buildPlazaFountain(
  x: number,
  z: number,
  lib: MaterialLibrary,
  colliders: AabbCollider[],
): { group: THREE.Group; waterJet: THREE.Mesh } {
  const g = new THREE.Group();
  g.position.set(x, CURB_HEIGHT, z);
  const stone = lib.standard('#d8cfc0', 0.84, 0.03);
  const darkStone = lib.standard('#9e9586', 0.88, 0.02);
  const water = lib.trackMat(
    new THREE.MeshStandardMaterial({ color: '#2b9eb3', roughness: 0.12, metalness: 0.25 }),
  );

  const rim = new THREE.Mesh(lib.cylinder(4.2, 4.5, 0.65, 16), stone);
  rim.position.y = 0.32;
  rim.castShadow = true;
  rim.receiveShadow = true;
  const pool = new THREE.Mesh(lib.cylinder(3.75, 3.75, 0.1, 16), water);
  pool.position.y = 0.62;
  const col = new THREE.Mesh(lib.cylinder(0.65, 1.0, 2.4, 12), darkStone);
  col.position.y = 1.4;
  col.castShadow = true;
  const bowl = new THREE.Mesh(lib.cylinder(2.0, 0.9, 0.42, 14), stone);
  bowl.position.y = 2.05;
  bowl.castShadow = true;
  const topBowl = new THREE.Mesh(lib.cylinder(1.05, 0.45, 0.34, 12), stone);
  topBowl.position.y = 3.05;
  const waterJet = new THREE.Mesh(lib.cylinder(0.18, 0.45, 1.15, 10), lib.standard('#b9eff7', 0.15, 0.1));
  waterJet.position.y = 3.72;

  g.add(rim, pool, col, bowl, topBowl, waterJet);
  colliders.push({
    id: 'fountain-largo',
    minX: x - 4.3,
    maxX: x + 4.3,
    minZ: z - 4.3,
    maxZ: z + 4.3,
    kind: 'kiosk',
    color: '#2b9eb3',
  });
  return { group: g, waterJet };
}

/** Towering yellow/rust harbor gantry crane giving Zona Portuária an iconic skyline silhouette. */
export function buildPortCrane(
  x: number,
  z: number,
  rotY: number,
  lib: MaterialLibrary,
  colliders: AabbCollider[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, CURB_HEIGHT, z);
  g.rotation.y = rotY;
  const yellow = lib.standard('#d99b1e', 0.52, 0.35);
  const rust = lib.standard('#8c3b27', 0.72, 0.28);
  const dark = lib.standard('#25292e', 0.6, 0.4);

  // 4 towering A-frame legs
  for (const [lx, lz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) {
    const leg = new THREE.Mesh(lib.box(0.68, 17.5, 0.68), yellow);
    leg.position.set(lx * 0.78, 8.75, lz * 0.78);
    leg.rotation.z = lx > 0 ? 0.08 : -0.08;
    leg.castShadow = true;
    g.add(leg);
  }
  // Cross girders & machinery house
  const girder = new THREE.Mesh(lib.box(5.6, 0.9, 5.8), rust);
  girder.position.y = 12.0;
  const crown = new THREE.Mesh(lib.box(4.2, 2.8, 4.6), rust);
  crown.position.y = 18.6;
  crown.castShadow = true;
  // Long horizontal cantilever boom
  const boom = new THREE.Mesh(lib.box(24.0, 1.05, 1.35), yellow);
  boom.position.set(-4.5, 17.2, 0);
  boom.castShadow = true;
  // Hanging spreader beam
  const cable = new THREE.Mesh(lib.box(0.18, 8.5, 0.18), dark);
  cable.position.set(-13.5, 12.6, 0);
  const spreader = new THREE.Mesh(lib.box(3.4, 0.55, 1.8), rust);
  spreader.position.set(-13.5, 8.2, 0);
  g.add(girder, crown, boom, cable, spreader);

  // 4 tight leg colliders rotated with the crane so players can walk cleanly under the arch!
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const legHalf = 0.42;
  for (const [lx, lz] of [[-2.03, -2.03], [2.03, -2.03], [-2.03, 2.03], [2.03, 2.03]]) {
    const wx = x + lx * cos + lz * sin;
    const wz = z - lx * sin + lz * cos;
    colliders.push({
      id: `crane-${x}-${z}-leg-${lx}-${lz}`,
      minX: wx - legHalf,
      maxX: wx + legHalf,
      minZ: wz - legHalf,
      maxZ: wz + legHalf,
      kind: 'prop',
      color: '#d99b1e',
    });
  }
  return g;
}

/** Row of vibrant striped market stalls for Camelódromo do Zap. */
export function buildCamelodromoRow(
  x: number,
  z: number,
  count: number,
  lib: MaterialLibrary,
  colliders: AabbCollider[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, CURB_HEIGHT, z);
  const palettes: [string, string][] = [
    ['#d63a2f', '#f5efe2'],
    ['#1d6fa5', '#f5c332'],
    ['#1b8a5a', '#f5efe2'],
    ['#e86f2c', '#f5efe2'],
    ['#8f3168', '#f5c332'],
  ];
  const tableMat = lib.standard('#8b623b', 0.88, 0.02);
  const poleMat = lib.standard('#383d44', 0.55, 0.5);
  const spacing = 4.2;

  for (let i = 0; i < count; i++) {
    const ox = (i - (count - 1) / 2) * spacing;
    const [a, b] = palettes[i % palettes.length];
    const tarpMat = lib.standard('#ffffff', 0.88, 0.02, `cam_${a}_${b}`);
    if (!tarpMat.map) {
      tarpMat.map = lib.textures.createStripeAwningMap(a, b);
      tarpMat.needsUpdate = true;
    }
    const tarp = new THREE.Mesh(lib.box(3.55, 0.16, 2.7), tarpMat);
    tarp.position.set(ox, 2.65, 0);
    tarp.rotation.x = 0.12;
    tarp.castShadow = true;
    const counter = new THREE.Mesh(lib.box(3.2, 0.96, 1.45), tableMat);
    counter.position.set(ox, 0.48, 0);
    counter.castShadow = true;
    const goods = new THREE.Mesh(lib.box(2.5, 0.36, 0.95), lib.standard(a, 0.72, 0.08));
    goods.position.set(ox, 1.12, 0);
    const p1 = new THREE.Mesh(lib.cylinder(0.05, 0.05, 2.6, 6), poleMat);
    p1.position.set(ox - 1.48, 1.3, -0.95);
    const p2 = p1.clone();
    p2.position.set(ox + 1.48, 1.3, -0.95);
    g.add(tarp, counter, goods, p1, p2);
  }

  const totalW = count * spacing - 0.6;
  colliders.push({
    id: `camelodromo-row-${x}-${z}`,
    minX: x - totalW / 2,
    maxX: x + totalW / 2,
    minZ: z - 0.95,
    maxZ: z + 0.95,
    kind: 'kiosk',
    color: '#e86f2c',
  });
  return g;
}

/**
 * Colorful Selarón-inspired walkable Escadaria do Wi-Fi climbing from Rua do
 * Mirante (z = -91.5) up to the Mirante do 1 Tracinho lookout terrace (y = 5.4).
 */
export function buildEscadariaDoWifi(lib: MaterialLibrary, colliders: AabbCollider[]): THREE.Group {
  const g = new THREE.Group();
  g.name = 'escadaria-do-wifi';

  const tileMat = lib.standard('#ffffff', 0.62, 0.08, 'esc_tile');
  if (!tileMat.map) {
    const tex = lib.textures.createEscadariaTileMap().clone();
    tex.repeat.set(3, 1);
    tex.needsUpdate = true;
    tileMat.map = tex;
    tileMat.needsUpdate = true;
  }
  const treadMat = lib.standard('#343230', 0.88, 0.02);
  const redWallMat = lib.standard('#b83227', 0.72, 0.05);
  const deckMat = lib.standard('#d8cfc0', 0.86, 0.02);

  // 18 broad instanced mosaic steps matching Terrain.ts ramp slope exactly (1 draw call + 1!)
  const steps = 18;
  const width = ESCADARIA.maxX - ESCADARIA.minX;
  const totalLen = ESCADARIA.startZ - ESCADARIA.endZ;
  const totalRise = ESCADARIA.miranteHeight - CURB_HEIGHT;
  const stepD = totalLen / steps;
  const stepH = totalRise / steps;

  const stepMesh = new THREE.InstancedMesh(lib.box(width, stepH + 0.14, stepD + 0.08), [
    redWallMat,
    redWallMat,
    treadMat,
    treadMat,
    tileMat,
    tileMat,
  ], steps);
  stepMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < steps; i++) {
    const sz = ESCADARIA.startZ - (i + 0.5) * stepD;
    const sy = CURB_HEIGHT + (i + 0.5) * stepH - 0.04;
    dummy.position.set(0, sy, sz);
    dummy.updateMatrix();
    stepMesh.setMatrixAt(i, dummy.matrix);
  }
  stepMesh.instanceMatrix.needsUpdate = true;
  g.add(stepMesh);

  // Sloped crimson flanking parapet walls
  const slopeLen = Math.hypot(totalLen, totalRise);
  const slopeAngle = Math.atan2(totalRise, totalLen);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(lib.box(0.55, 1.35, slopeLen), redWallMat);
    wall.position.set(
      side * (width / 2 + 0.28),
      CURB_HEIGHT + totalRise / 2 + 0.35,
      (ESCADARIA.startZ + ESCADARIA.endZ) / 2,
    );
    wall.rotation.x = slopeAngle;
    wall.castShadow = true;
    g.add(wall);
    colliders.push({
      id: `esc-wall-${side}`,
      minX: side * (width / 2 + 0.28) - 0.35,
      maxX: side * (width / 2 + 0.28) + 0.35,
      minZ: ESCADARIA.endZ,
      maxZ: ESCADARIA.startZ,
      kind: 'barrier',
    });
  }

  // Mirante do 1 Tracinho flat lookout terrace deck
  const deckW = ESCADARIA.miranteMaxX - ESCADARIA.miranteMinX;
  const deckD = ESCADARIA.endZ - ESCADARIA.miranteEndZ;
  const deck = new THREE.Mesh(lib.box(deckW, 0.5, deckD), deckMat);
  deck.position.set(0, ESCADARIA.miranteHeight - 0.22, (ESCADARIA.endZ + ESCADARIA.miranteEndZ) / 2);
  deck.receiveShadow = true;
  g.add(deck);

  // Low mosaic parapet on south edge (left & right of the stairs) so vista stays completely open!
  for (const side of [-1, 1]) {
    const segW = ESCADARIA.miranteMaxX - ESCADARIA.maxX - 0.5;
    const cx = side * (ESCADARIA.maxX + 0.5 + segW / 2);
    const rail = new THREE.Mesh(lib.box(segW, 0.95, 0.45), tileMat);
    rail.position.set(cx, ESCADARIA.miranteHeight + 0.48, ESCADARIA.endZ + 0.2);
    rail.castShadow = true;
    g.add(rail);
    colliders.push({
      id: `mirante-rail-${side}`,
      minX: cx - segW / 2,
      maxX: cx + segW / 2,
      minZ: ESCADARIA.endZ - 0.1,
      maxZ: ESCADARIA.endZ + 0.55,
      kind: 'barrier',
    });
  }

  // Iconic "MIRANTE DO 1 TRACINHO" welcome plaque near stair foot
  const plaquePost = new THREE.Mesh(lib.box(0.22, 2.2, 0.22), lib.standard('#26292e', 0.55, 0.4));
  plaquePost.position.set(5.2, CURB_HEIGHT + 1.1, -92.5);
  const plaque = new THREE.Mesh(
    lib.plane(2.4, 0.85),
    makeSignMat(lib, 'mirante_plaque', 'ESCADARIA DO WI-FI', 'MIRANTE DO 1 TRACINHO ↑', '#b83227', '#fff7e0', '#f5c332'),
  );
  plaque.position.set(5.2, CURB_HEIGHT + 2.0, -92.35);
  g.add(plaquePost, plaque);

  return g;
}

/** Neighborhood futsal court for Jardim Carioca. */
export function buildFutsalCourt(x: number, z: number, lib: MaterialLibrary, colliders: AabbCollider[]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, CURB_HEIGHT + 0.03, z);
  const courtMat = lib.standard('#ffffff', 0.88, 0.02, 'futsal_mat');
  if (!courtMat.map) {
    courtMat.map = lib.textures.createCourtMap();
    courtMat.needsUpdate = true;
  }
  const slab = new THREE.Mesh(lib.plane(26, 14), courtMat);
  slab.rotation.x = -Math.PI / 2;
  slab.receiveShadow = true;
  g.add(slab);

  // Two white goal frames
  const white = lib.standard('#f3f1eb', 0.45, 0.35);
  for (const side of [-1, 1]) {
    const gx = side * 11.4;
    const cross = new THREE.Mesh(lib.box(0.14, 0.14, 3.6), white);
    cross.position.set(gx, 2.0, 0);
    const p1 = new THREE.Mesh(lib.box(0.14, 2.0, 0.14), white);
    p1.position.set(gx, 1.0, -1.75);
    const p2 = p1.clone();
    p2.position.set(gx, 1.0, 1.75);
    g.add(cross, p1, p2);
    // Two thin post colliders per goal leaving the full goal mouth open to walk through!
    for (const pz of [-1.75, 1.75]) {
      colliders.push({
        id: `goal-${side}-${pz}`,
        minX: x + gx - 0.14,
        maxX: x + gx + 0.14,
        minZ: z + pz - 0.14,
        maxZ: z + pz + 0.14,
        kind: 'prop',
      });
    }
  }
  return g;
}

/** Walkable timber harbor pier with a gently bobbing colorful wooden fishing boat. */
export function buildHarborPier(lib: MaterialLibrary): { group: THREE.Group; boat: THREE.Group } {
  const g = new THREE.Group();
  const wood = lib.standard('#7d5a3b', 0.9, 0.02);
  const darkWood = lib.standard('#4e3824', 0.92, 0.02);
  const w = HARBOR_PIER.maxX - HARBOR_PIER.minX;
  const d = HARBOR_PIER.maxZ - HARBOR_PIER.minZ;
  const cx = (HARBOR_PIER.minX + HARBOR_PIER.maxX) / 2;
  const cz = (HARBOR_PIER.minZ + HARBOR_PIER.maxZ) / 2;

  const deck = new THREE.Mesh(lib.box(w, 0.28, d), wood);
  deck.position.set(cx, CURB_HEIGHT + 0.08, cz);
  deck.receiveShadow = true;
  g.add(deck);

  for (let pz = HARBOR_PIER.minZ + 2; pz <= HARBOR_PIER.maxZ - 1; pz += 5) {
    for (const px of [HARBOR_PIER.minX + 0.5, HARBOR_PIER.maxX - 0.5]) {
      const piling = new THREE.Mesh(lib.cylinder(0.24, 0.26, 2.8, 7), darkWood);
      piling.position.set(px, -0.5, pz);
      g.add(piling);
    }
  }

  // Docked colorful wooden fishing boat ("Sardinha Express")
  const boat = new THREE.Group();
  boat.position.set(HARBOR_PIER.minX - 2.8, -0.35, HARBOR_PIER.maxZ + 0.5);
  const hull = new THREE.Mesh(lib.box(2.4, 0.95, 6.4), lib.standard('#1d5e96', 0.65, 0.08));
  hull.castShadow = true;
  const stripe = new THREE.Mesh(lib.box(2.48, 0.24, 6.48), lib.standard('#f2b72b', 0.55, 0.08));
  stripe.position.y = 0.26;
  const cab = new THREE.Mesh(lib.box(1.55, 1.35, 2.0), lib.standard('#f3eee3', 0.72, 0.04));
  cab.position.set(0, 1.0, -0.6);
  boat.add(hull, stripe, cab);
  g.add(boat);

  return { group: g, boat };
}
