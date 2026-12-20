import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/random';
import { MaterialLibrary } from '../rendering/MaterialLibrary';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export interface TreeSpec {
  x: number;
  y: number;
  z: number;
  kind: 'amendoeira' | 'ipeAmarelo' | 'ipeRoxo';
  scale?: number;
}

export interface PalmSpec {
  x: number;
  y: number;
  z: number;
  height?: number;
  leanYaw?: number;
}

export interface UmbrellaSpec {
  x: number;
  y: number;
  z: number;
  color: string;
}

/**
 * Instanced sculpted coastal palm trees (curved TubeGeometry trunk + radiating
 * arched V-fold fronds) — dozens of palms in just 2 draw calls total!
 */
export function buildCoastalPalms(specs: readonly PalmSpec[], lib: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = 'coastal-palms';
  if (specs.length === 0) return g;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.28, 2.4, 0.1),
    new THREE.Vector3(0.85, 5.2, 0.25),
    new THREE.Vector3(1.15, 7.6, 0.3),
  ]);
  const trunkGeo = lib.trackGeo(new THREE.TubeGeometry(curve, 8, 0.22, 6, false));
  const trunkMat = lib.standard('#7c6044', 0.92, 0.0);

  // Merge 7 arched tapering diamond fronds into a single crown geometry
  const frondParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const f = new THREE.ConeGeometry(0.68, 3.6, 4);
    f.scale(1.0, 1.0, 0.22);
    f.translate(0, 1.7, 0);
    f.rotateX(1.22 + (i % 2) * 0.22);
    f.rotateY(angle);
    f.translate(1.15, 7.55, 0.3);
    frondParts.push(f);
  }
  const crownGeo = lib.trackGeo(mergeGeometries(frondParts, false)!);
  for (const p of frondParts) p.dispose();
  // Deep calibrated tropical palm green (HSL lightness ~0.18 so ACES Filmic stays rich)
  const crownMat = lib.standard('#ffffff', 0.86, 0.0, 'palm_crown');

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, specs.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, specs.length);
  trunks.castShadow = true;
  crowns.castShadow = true;

  const greens = ['#234f25', '#2a5a28', '#1f4722', '#2f612a'];
  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    const scale = (s.height ?? 7.6) / 7.6;
    _dummy.position.set(s.x, s.y, s.z);
    _dummy.rotation.set(0, s.leanYaw ?? i * 1.7, 0);
    _dummy.scale.set(scale * 0.95, scale, scale * 0.95);
    _dummy.updateMatrix();
    trunks.setMatrixAt(i, _dummy.matrix);
    crowns.setMatrixAt(i, _dummy.matrix);
    _color.set(greens[i % greens.length]);
    crowns.setColorAt(i, _color);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;

  g.add(trunks, crowns);
  return g;
}

/**
 * Instanced urban Rio shade trees (Amendoeira, blooming Ipê Amarelo, Ipê Roxo)
 * rendered in just 2 draw calls total with tinted multi-lobe canopies.
 */
export function buildShadeTrees(specs: readonly TreeSpec[], lib: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = 'shade-trees';
  if (specs.length === 0) return g;

  const trunkGeo = lib.trackGeo(new THREE.CylinderGeometry(0.18, 0.3, 2.7, 7));
  trunkGeo.translate(0, 1.35, 0);
  const trunkMat = lib.standard('#644831', 0.92, 0.0);

  const lobes: THREE.BufferGeometry[] = [];
  const offsets: [number, number, number, number][] = [
    [0, 3.65, 0, 1.85],
    [-1.05, 3.25, 0.6, 1.25],
    [1.0, 3.3, -0.55, 1.3],
    [0.2, 3.25, 1.05, 1.15],
  ];
  for (const [ox, oy, oz, r] of offsets) {
    const d = new THREE.DodecahedronGeometry(r, 0);
    d.scale(1.12, 0.72, 1.08);
    d.translate(ox, oy, oz);
    lobes.push(d);
  }
  const canopyGeo = lib.trackGeo(mergeGeometries(lobes, false)!);
  for (const l of lobes) l.dispose();
  const canopyMat = lib.standard('#ffffff', 0.88, 0.0, 'shade_canopy');
  canopyMat.flatShading = true;

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, specs.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, specs.length);
  trunks.castShadow = true;
  canopies.castShadow = true;

  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    const sc = s.scale ?? 1.0;
    _dummy.position.set(s.x, s.y, s.z);
    _dummy.rotation.set(0, i * 2.1, 0);
    _dummy.scale.setScalar(sc);
    _dummy.updateMatrix();
    trunks.setMatrixAt(i, _dummy.matrix);
    canopies.setMatrixAt(i, _dummy.matrix);

    if (s.kind === 'ipeAmarelo') _color.set(i % 2 === 0 ? '#c99316' : '#d6a422');
    else if (s.kind === 'ipeRoxo') _color.set(i % 2 === 0 ? '#7d2a5c' : '#8f366b');
    else _color.set(i % 2 === 0 ? '#244a22' : '#2d5729');
    canopies.setColorAt(i, _color);
  }
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;

  g.add(trunks, canopies);
  return g;
}

/** Instanced colorful beach umbrellas along Copabacana sand (2 draw calls total). */
export function buildBeachUmbrellas(specs: readonly UmbrellaSpec[], lib: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  if (specs.length === 0) return g;

  const poleGeo = lib.cylinder(0.03, 0.03, 2.05, 5);
  const capGeo = lib.cylinder(0.12, 1.32, 0.42, 8);
  const poles = new THREE.InstancedMesh(poleGeo, lib.standard('#dedad0', 0.5, 0.4), specs.length);
  const caps = new THREE.InstancedMesh(capGeo, lib.standard('#ffffff', 0.85, 0.0, 'umb_cap'), specs.length);
  caps.castShadow = true;

  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    const tilt = (i % 2 === 0 ? 1 : -1) * 0.14;
    _dummy.position.set(s.x, s.y + 0.95, s.z);
    _dummy.rotation.set(tilt, i * 0.9, 0.08);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    poles.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(s.x, s.y + 1.98, s.z + Math.sin(tilt) * 0.25);
    _dummy.updateMatrix();
    caps.setMatrixAt(i, _dummy.matrix);
    _color.set(s.color);
    caps.setColorAt(i, _color);
  }
  poles.instanceMatrix.needsUpdate = true;
  caps.instanceMatrix.needsUpdate = true;
  if (caps.instanceColor) caps.instanceColor.needsUpdate = true;
  g.add(poles, caps);
  return g;
}

function makeGraniteMonolith(
  radiusX: number,
  height: number,
  radiusZ: number,
  seed: number,
  lib: MaterialLibrary,
): THREE.Mesh {
  const rand = mulberry32(seed);
  const geo = lib.trackGeo(new THREE.IcosahedronGeometry(1, 3));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cRock = new THREE.Color('#6f6a64');
  const cStreak = new THREE.Color('#4a4744');
  const cMoss = new THREE.Color('#274824');
  const tmp = new THREE.Color();

  const p1 = rand() * 10;
  const p2 = rand() * 10;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Flatten underside and sculpt classic Rio steep rounded sugarloaf shoulder
    const ny = Math.max(-0.2, y);
    const heightT = Math.max(0, (ny + 0.2) / 1.2);
    const taper = 1.0 - Math.pow(heightT, 2.9) * 0.24;
    const ridge =
      Math.sin(x * 4.1 + p1) * Math.cos(z * 3.7 + p2) * 0.14 +
      Math.sin((x + z) * 7.3) * 0.055;
    const rScale = taper * (1 + ridge * (0.35 + heightT * 0.72));

    x *= radiusX * rScale;
    z *= radiusZ * rScale;
    y = Math.pow(heightT, 0.84) * height * (0.94 + Math.cos(x * 0.09) * 0.06);
    pos.setXYZ(i, x, y, z);

    // Vertex color: lush Atlantic forest green around the lower skirt, striated warm gneiss above
    if (heightT < 0.42 + ridge * 0.45) {
      tmp.copy(cMoss);
    } else if (Math.sin(Math.atan2(z, x) * 9 + heightT * 3) > 0.35) {
      tmp.copy(cStreak);
    } else {
      tmp.copy(cRock);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = lib.trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    }),
  );
  return new THREE.Mesh(geo, mat);
}

/**
 * Remodeled sculpted granite Rio skyline peaks replacing Phase 1's smooth gray
 * cone (`Morro do Pão de Queijo`, `Morro da Urca`, `Pico da Garapa`, `Pico do Sinal`).
 */
export function buildGranitePeaks(lib: MaterialLibrary): { group: THREE.Group; beacon: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  g.name = 'granite-peaks';

  const specs: [number, number, number, number, number, number, number][] = [
    [68, 8, -232, 36, 82, 32, 101],    // Morro do Pão de Queijo (iconic hero dome!)
    [138, 6, -218, 28, 52, 26, 202],   // Morro da Urca shoulder
    [-26, 10, -288, 38, 68, 32, 303],  // Pico da Garapa (framing Maracanã & Serra)
    [-258, 8, -244, 36, 56, 30, 404],  // Morro do Cais (west of Maracanã esplanade)
    [6, 12, -258, 40, 62, 34, 505],    // Pico do Sinal (with red tower beacon)
  ];

  for (const [x, y, z, rx, h, rz, seed] of specs) {
    const peak = makeGraniteMonolith(rx, h, rz, seed, lib);
    peak.position.set(x, y, z);
    g.add(peak);
  }

  // Tall radio antenna tower + blinking red aviation beacon atop Pico do Sinal
  const mast = new THREE.Mesh(lib.cylinder(0.28, 0.85, 16, 6), lib.standard('#c9342b', 0.6, 0.35));
  mast.position.set(6, 78, -258);
  const beaconMat = lib.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ff3b30',
      emissive: '#ff1f1f',
      emissiveIntensity: 1.6,
      roughness: 0.2,
    }),
  );
  const beacon = new THREE.Mesh(lib.sphere(0.85, 8, 6), beaconMat);
  beacon.position.set(6, 86.5, -258);
  g.add(mast, beacon);

  return { group: g, beacon: beaconMat };
}
