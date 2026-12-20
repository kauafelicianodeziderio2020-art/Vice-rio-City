import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/random';
import type { AabbCollider } from '../core/types';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { getIntersectionSignal, type TrafficLightState } from '../traffic/TrafficLogic';
import { ESCADARIA, INTERSECTIONS } from './CityLayout';
import { isInsideLandmarkClearZone } from './RioGeography';
import { CURB_HEIGHT, groundHeightAt } from './Terrain';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export interface LampSpec {
  x: number;
  z: number;
  /** Direction the gooseneck arm points (radians, +Z = 0, -Z = PI) */
  rotY: number;
}

/**
 * Instanced Rio gooseneck arched streetlamps (pole + curved arm + glowing head)
 * rendered in just 2 draw calls total across the entire expanded city.
 */
export function buildStreetLamps(specs: readonly LampSpec[], lib: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = 'street-lamps';
  if (specs.length === 0) return g;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 4.9, 0),
    new THREE.Vector3(0, 5.75, 0.35),
    new THREE.Vector3(0, 5.95, 1.35),
    new THREE.Vector3(0, 5.8, 1.95),
  ]);
  const armGeo = new THREE.TubeGeometry(curve, 10, 0.085, 6, false);
  const baseGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.72, 6);
  baseGeo.translate(0, 0.36, 0);
  const poleGeo = lib.trackGeo(mergeGeometries([baseGeo, armGeo], false)!);
  baseGeo.dispose();
  armGeo.dispose();

  const poleMat = lib.standard('#252a30', 0.42, 0.62);
  const headGeo = lib.box(0.42, 0.14, 0.68);
  const headMat = lib.registerNightEmissive(
    lib.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fff3cf',
        emissive: '#ffdf96',
        emissiveIntensity: 0.35,
        roughness: 0.3,
      }),
    ),
    0.25,
    2.5,
  );

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, specs.length);
  const heads = new THREE.InstancedMesh(headGeo, headMat, specs.length);
  poles.castShadow = true;

  const poolGeo = lib.trackGeo(new THREE.PlaneGeometry(8.2, 8.2));
  poolGeo.rotateX(-Math.PI / 2);
  let poolMap: THREE.CanvasTexture | undefined;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
      grad.addColorStop(0, 'rgba(255, 222, 148, 0.92)');
      grad.addColorStop(0.45, 'rgba(255, 198, 108, 0.36)');
      grad.addColorStop(1, 'rgba(255, 190, 96, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      poolMap = lib.trackTexture(new THREE.CanvasTexture(c));
    }
  }
  const poolMat = lib.registerNightOpacity(
    lib.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#ffd98a',
        map: poolMap,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    ),
    0,
    0.42,
  );
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, specs.length);
  pools.renderOrder = 3;

  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    _dummy.position.set(s.x, CURB_HEIGHT, s.z);
    _dummy.rotation.set(0, s.rotY, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    poles.setMatrixAt(i, _dummy.matrix);

    const hx = s.x + Math.sin(s.rotY) * 2.02;
    const hz = s.z + Math.cos(s.rotY) * 2.02;
    _dummy.position.set(hx, CURB_HEIGHT + 5.74, hz);
    _dummy.updateMatrix();
    heads.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(hx, 0.04, hz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.updateMatrix();
    pools.setMatrixAt(i, _dummy.matrix);
  }
  poles.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  pools.instanceMatrix.needsUpdate = true;
  g.add(poles, heads, pools);
  return g;
}

/**
 * Single-draw-call catenary overhead utility cables strung softly between
 * neighboring streetlamps on the same curb for authentic Rio street texture.
 */
export function buildOverheadCables(specs: readonly LampSpec[], lib: MaterialLibrary): THREE.LineSegments {
  const verts: number[] = [];
  const segs = 4;

  for (let i = 0; i < specs.length; i++) {
    const a = specs[i];
    // Connect to the closest lamp east (+X) on nearly the same Z curb
    let bestE: LampSpec | null = null;
    let bestED = 38;
    for (let j = 0; j < specs.length; j++) {
      if (i === j) continue;
      const b = specs[j];
      if (Math.abs(b.z - a.z) < 0.8 && b.x > a.x + 8 && b.x - a.x < bestED) {
        bestED = b.x - a.x;
        bestE = b;
      }
    }
    if (bestE) {
      const y0 = CURB_HEIGHT + 5.15;
      const sag = Math.min(1.05, bestED * 0.032);
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;
        const x0 = a.x + (bestE.x - a.x) * t0;
        const x1 = a.x + (bestE.x - a.x) * t1;
        const cy0 = y0 - 4 * sag * t0 * (1 - t0);
        const cy1 = y0 - 4 * sag * t1 * (1 - t1);
        verts.push(x0, cy0, a.z, x1, cy1, bestE.z);
        verts.push(x0, cy0 - 0.22, a.z, x1, cy1 - 0.22, bestE.z);
      }
    }
  }

  const geo = lib.trackGeo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  const mat = lib.trackMat(new THREE.LineBasicMaterial({ color: 0x1e2024, transparent: true, opacity: 0.65 }));
  return new THREE.LineSegments(geo, mat);
}

interface SignalHeadBinding {
  phaseOffset: number;
  axis: 'EW' | 'NS';
  red: THREE.Mesh;
  yellow: THREE.Mesh;
  green: THREE.Mesh;
  lastState: TrafficLightState | null;
}

/**
 * Real working 3-aspect Brazilian cantilevered semáforos at all 6 signalized
 * intersections, synchronized directly with `TrafficLogic.getIntersectionSignal`.
 */
export function buildTrafficLights(lib: MaterialLibrary): {
  group: THREE.Group;
  update: (elapsed: number) => void;
} {
  const g = new THREE.Group();
  g.name = 'traffic-lights';

  const poleMat = lib.standard('#20242a', 0.45, 0.58);
  const housingMat = lib.standard('#17191c', 0.58, 0.25);

  const makeLens = (color: string, on: boolean) =>
    lib.trackMat(
      on
        ? new THREE.MeshBasicMaterial({ color, toneMapped: false })
        : new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.1 }),
    );

  const mats = {
    redOn: makeLens('#ff2f26', true),
    redOff: makeLens('#3d1311', false),
    yellowOn: makeLens('#ffcc1a', true),
    yellowOff: makeLens('#3f330d', false),
    greenOn: makeLens('#1ee860', true),
    greenOff: makeLens('#0f331b', false),
  };

  const bindings: SignalHeadBinding[] = [];

  for (const inter of INTERSECTIONS) {
    if (!inter.hasTrafficLight) continue;

    // Two poles per signalized intersection (one facing EW, one facing NS).
    // Along Av. Atlântida (hIndex === 0), place the NS gantry on the NW corner
    // so the south boardwalk & iconic Posto/Boteco sightlines stay unobstructed.
    const nsZ =
      inter.hIndex === 0 ? inter.z - inter.halfD - 0.9 : inter.z + inter.halfD + 0.9;
    const placements: { px: number; pz: number; rotY: number; axis: 'EW' | 'NS' }[] = [
      { px: inter.x + inter.halfW + 0.9, pz: inter.z - inter.halfD - 0.9, rotY: 0, axis: 'EW' },
      { px: inter.x - inter.halfW - 0.9, pz: nsZ, rotY: Math.PI / 2, axis: 'NS' },
    ];

    for (const pl of placements) {
      const unit = new THREE.Group();
      unit.position.set(pl.px, CURB_HEIGHT, pl.pz);
      unit.rotation.y = pl.rotY;

      const post = new THREE.Mesh(lib.cylinder(0.11, 0.15, 5.4, 7), poleMat);
      post.position.y = 2.7;
      post.castShadow = true;
      const arm = new THREE.Mesh(lib.box(0.14, 0.14, 3.6), poleMat);
      arm.position.set(0, 5.2, pl.axis === 'EW' ? 1.7 : 1.5);
      unit.add(post, arm);

      const box = new THREE.Mesh(lib.box(0.46, 1.24, 0.42), housingMat);
      const headZ = pl.axis === 'EW' ? 3.2 : 2.9;
      box.position.set(0, 4.95, headZ);
      unit.add(box);

      // Double-sided lens box (shows both approaching directions cleanly!)
      const lensGeo = lib.box(0.5, 0.24, 0.24);
      const red = new THREE.Mesh(lensGeo, mats.redOff);
      red.position.set(0, 5.32, headZ);
      red.userData.noMerge = true;
      const yellow = new THREE.Mesh(lensGeo, mats.yellowOff);
      yellow.position.set(0, 4.95, headZ);
      yellow.userData.noMerge = true;
      const green = new THREE.Mesh(lensGeo, mats.greenOff);
      green.position.set(0, 4.58, headZ);
      green.userData.noMerge = true;
      unit.add(red, yellow, green);

      g.add(unit);
      bindings.push({
        phaseOffset: inter.phaseOffset,
        axis: pl.axis,
        red,
        yellow,
        green,
        lastState: null,
      });
    }
  }

  const update = (elapsed: number) => {
    for (let i = 0; i < bindings.length; i++) {
      const b = bindings[i];
      const st = getIntersectionSignal(elapsed, b.phaseOffset, b.axis);
      if (st === b.lastState) continue;
      b.lastState = st;
      b.red.material = st === 'red' ? mats.redOn : mats.redOff;
      b.yellow.material = st === 'yellow' ? mats.yellowOn : mats.yellowOff;
      b.green.material = st === 'green' ? mats.greenOn : mats.greenOff;
    }
  };
  update(0);

  return { group: g, update };
}

/**
 * Instanced Rio micro-props (iconic orange Comlurb trash bins, wooden benches,
 * curb bollards, red fire hydrants, and dock/market crates) — 1 draw call per category!
 */
export function buildStreetFurniture(
  benches: readonly { x: number; y: number; z: number; rotY: number }[],
  bins: readonly { x: number; z: number }[],
  bollards: readonly { x: number; z: number }[],
  hydrants: readonly { x: number; z: number }[],
  lib: MaterialLibrary,
  colliders: AabbCollider[],
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'street-furniture';

  if (benches.length > 0) {
    const mesh = new THREE.InstancedMesh(lib.box(1.9, 0.52, 0.58), lib.standard('#8b5f38', 0.86, 0.02), benches.length);
    mesh.castShadow = true;
    benches.forEach((b, i) => {
      _dummy.position.set(b.x, b.y + 0.28, b.z);
      _dummy.rotation.set(0, b.rotY, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
      const cosB = Math.abs(Math.cos(b.rotY));
      const sinB = Math.abs(Math.sin(b.rotY));
      const bhx = cosB * 0.95 + sinB * 0.29;
      const bhz = sinB * 0.95 + cosB * 0.29;
      colliders.push({
        id: `bench-${b.x}-${b.z}-${i}`,
        minX: b.x - bhx,
        maxX: b.x + bhx,
        minZ: b.z - bhz,
        maxZ: b.z + bhz,
        kind: 'prop',
      });
    });
    mesh.instanceMatrix.needsUpdate = true;
    g.add(mesh);
  }

  // Iconic bright orange Rio Comlurb trash cans!
  if (bins.length > 0) {
    const mesh = new THREE.InstancedMesh(lib.box(0.42, 0.72, 0.36), lib.standard('#e8641c', 0.55, 0.08), bins.length);
    mesh.castShadow = true;
    bins.forEach((b, i) => {
      _dummy.position.set(b.x, CURB_HEIGHT + 0.56, b.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    g.add(mesh);
  }

  if (bollards.length > 0) {
    const mesh = new THREE.InstancedMesh(lib.cylinder(0.11, 0.13, 0.68, 6), lib.standard('#9a968e', 0.82, 0.12), bollards.length);
    bollards.forEach((b, i) => {
      _dummy.position.set(b.x, CURB_HEIGHT + 0.34, b.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    g.add(mesh);
  }

  if (hydrants.length > 0) {
    const mesh = new THREE.InstancedMesh(lib.cylinder(0.14, 0.17, 0.74, 7), lib.standard('#c92d26', 0.5, 0.2), hydrants.length);
    hydrants.forEach((h, i) => {
      _dummy.position.set(h.x, CURB_HEIGHT + 0.37, h.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    g.add(mesh);
  }

  return g;
}

/** Corrugated shipping containers stacked across Zona Portuária. */
export function buildShippingContainers(
  specs: readonly { x: number; z: number; stack?: number; rotY?: number; color: string; label: string }[],
  lib: MaterialLibrary,
  colliders: AabbCollider[],
  occluders: THREE.Object3D[],
): THREE.Group {
  const g = new THREE.Group();
  const cw = 6.2;
  const ch = 2.6;
  const cd = 2.5;

  specs.forEach((s, idx) => {
    const mat = lib.standard('#ffffff', 0.62, 0.34, `cont_${s.color}_${s.label}`);
    if (!mat.map) {
      mat.map = lib.textures.createContainerMap(s.color, s.label);
      mat.needsUpdate = true;
    }
    const levels = s.stack ?? 1;
    const rotY = s.rotY ?? 0;
    for (let lv = 0; lv < levels; lv++) {
      const m = new THREE.Mesh(lib.box(cw, ch, cd), mat);
      m.position.set(s.x, CURB_HEIGHT + ch * (lv + 0.5), s.z);
      m.rotation.y = rotY;
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      if (lv === 0) occluders.push(m);
    }
    const rotated = Math.abs(Math.sin(rotY)) > 0.5;
    const hx = rotated ? cd / 2 : cw / 2;
    const hz = rotated ? cw / 2 : cd / 2;
    colliders.push({
      id: `container-${s.x}-${s.z}-${idx}`,
      minX: s.x - hx,
      maxX: s.x + hx,
      minZ: s.z - hz,
      maxZ: s.z + hz,
      kind: 'container',
      color: s.color,
    });
  });

  return g;
}

export interface HillsideHouseSpot {
  x: number;
  z: number;
  gy: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  colorIndex: number;
  tankOffsetX: number;
  tankScale: number;
}

const HILLSIDE_PALETTE = [
  '#c76743', // exposed Rio terracotta brick
  '#b85c3b',
  '#d9a452', // warm ochre
  '#e3d5be', // cream plaster
  '#4f86a8', // coastal blue
  '#5e9c7d', // sage green
  '#d6796b', // faded coral
  '#c9b89c', // raw cement
  '#e6be5c', // mustard yellow
  '#7c6e8f', // muted lilac
] as const;

/**
 * Deterministic placement for Morro do Wi-Fi Fraco terraced hillside houses,
 * keeping Escadaria do Wi-Fi, Estádio Maracanã (bowl, esplanade & gate
 * corridors), Cristo summit, and the eastern bay edge unobstructed.
 */
export function generateHillsideHouseSpots(count = 155): HillsideHouseSpot[] {
  const rand = mulberry32(202502);
  const spots: HillsideHouseSpot[] = [];
  let attempts = 0;

  while (spots.length < count && attempts < 2800) {
    attempts++;
    // Stay strictly west of the eastern bay shore (x <= 187)
    const x = -225 + rand() * 412;
    const z = -140 - rand() * 68;
    const w = 4.2 + rand() * 4.4;
    const h = 3.8 + rand() * 6.8;
    const d = 4.0 + rand() * 3.8;
    const halfSpan = Math.hypot(w, d) * 0.5;

    // Keep walkable Escadaria do Wi-Fi & Mirante terrace unobstructed
    if (Math.abs(x) < ESCADARIA.miranteMaxX + 5.5 + halfSpan && z > ESCADARIA.miranteEndZ - 6 - halfSpan) {
      continue;
    }

    // Keep Estádio Maracanã (bowl, esplanade, gate corridors) & Cristo summit unobstructed
    if (isInsideLandmarkClearZone(x, z, halfSpan + 3.0)) {
      continue;
    }

    const gy = groundHeightAt(x, z);
    if (gy < 1.0) continue;

    spots.push({
      x,
      z,
      gy,
      w,
      h,
      d,
      rotY: (rand() - 0.5) * 0.24,
      colorIndex: Math.floor(rand() * HILLSIDE_PALETTE.length),
      tankOffsetX: (rand() - 0.5) * w * 0.3,
      tankScale: 0.85 + rand() * 0.35,
    });
  }

  return spots;
}

/**
 * Colorful terraced hillside houses sweeping across Morro do Wi-Fi Fraco
 * with brick/stucco window map, concrete lajes, and rooftop blue water tanks
 * (just 2 draw calls total!).
 */
export function buildHillsideHouses(lib: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = 'hillside-houses';
  const spots = generateHillsideHouseSpots(155);

  const houseMat = lib.standard('#ffffff', 0.88, 0.02, 'hill_house_mat');
  if (!houseMat.map) {
    houseMat.map = lib.textures.createHillHouseMap();
    houseMat.needsUpdate = true;
  }
  const tankMat = lib.standard('#1e70b8', 0.45, 0.08);
  const houses = new THREE.InstancedMesh(lib.box(1, 1, 1), houseMat, Math.max(1, spots.length));
  const tanks = new THREE.InstancedMesh(lib.cylinder(0.45, 0.4, 0.65, 6), tankMat, Math.max(1, spots.length));
  houses.receiveShadow = true;

  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    // Seat foundations slightly deeper into the hillside so downhill corners never float
    const centerY = s.gy + s.h * 0.42 - 1.25;
    _dummy.position.set(s.x, centerY, s.z);
    _dummy.rotation.set(0, s.rotY, 0);
    _dummy.scale.set(s.w, s.h, s.d);
    _dummy.updateMatrix();
    houses.setMatrixAt(i, _dummy.matrix);

    _color.set(HILLSIDE_PALETTE[s.colorIndex]);
    houses.setColorAt(i, _color);

    // Blue rooftop caixa d'água flush on the house roof
    const roofY = centerY + s.h * 0.5;
    _dummy.position.set(s.x + s.tankOffsetX, roofY + 0.3 * s.tankScale, s.z);
    _dummy.scale.setScalar(s.tankScale);
    _dummy.updateMatrix();
    tanks.setMatrixAt(i, _dummy.matrix);
  }

  houses.count = spots.length;
  tanks.count = spots.length;
  houses.instanceMatrix.needsUpdate = true;
  tanks.instanceMatrix.needsUpdate = true;
  if (houses.instanceColor) houses.instanceColor.needsUpdate = true;
  g.add(houses, tanks);
  return g;
}
