import * as THREE from 'three';
import type { VehicleArchetype } from '../core/types';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { mergeStaticMeshesByMaterial } from '../rendering/MeshMerge';
import {
  deformPositionsInPlace,
  restorePositionsInPlace,
  type LocalImpact,
} from './VehicleDamage';

export type { VehicleArchetype };

const SHARED_PLATES = ['VRC2A26', 'RIO4B26', 'COP9E11', 'PIX0S00'] as const;

export interface VehicleSpec {
  archetype: VehicleArchetype;
  primaryColor: string;
  secondaryColor?: string;
  hasLadder?: boolean;
  plateCode?: string;
}

export interface VehicleRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheelPivots: THREE.Object3D[];
  brakeMeshes: THREE.Mesh[];
  detailParts: THREE.Object3D[];
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
  halfWidth: number;
  halfLength: number;
  wheelRadius: number;
  archetype: VehicleArchetype;
  minimapColor: string;
  hornPitch: number;
  setBraking: (on: boolean) => void;
  setDetailVisible: (visible: boolean) => void;
  setSirenActive: (on: boolean, elapsed: number) => void;
  applyDent: (impact: LocalImpact, strength: number, seed?: number) => void;
  resetDamage: () => void;
}

const brakeMatCache = new WeakMap<
  MaterialLibrary,
  {
    off: THREE.MeshStandardMaterial;
    on: THREE.MeshStandardMaterial;
    head: THREE.MeshStandardMaterial;
    beam: THREE.MeshBasicMaterial;
    sirenOff: THREE.MeshStandardMaterial;
    sirenRedOn: THREE.MeshBasicMaterial;
    sirenBlueOn: THREE.MeshBasicMaterial;
  }
>();

const profileGeoCache = new WeakMap<MaterialLibrary, Map<string, THREE.BufferGeometry>>();

/**
 * Builds and caches a beveled side-profile extruded mesh aligned so
 * shape.x maps to +Z (forward), shape.y maps to +Y (up), and width is centered on X.
 */
function getProfileGeo(
  lib: MaterialLibrary,
  key: string,
  points: readonly [number, number][],
  width: number,
  bevel = 0.035,
): THREE.BufferGeometry {
  let map = profileGeoCache.get(lib);
  if (!map) {
    map = new Map();
    profileGeoCache.set(lib, map);
  }
  const existing = map.get(key);
  if (existing) return existing;

  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const innerDepth = Math.max(0.08, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: bevel > 0.002,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -innerDepth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  lib.trackGeo(geo);
  map.set(key, geo);
  return geo;
}

function getHeadlightBeamGeo(lib: MaterialLibrary): THREE.BufferGeometry {
  let map = profileGeoCache.get(lib);
  if (!map) {
    map = new Map();
    profileGeoCache.set(lib, map);
  }
  const key = 'headlight_beam_quad';
  const hit = map.get(key);
  if (hit) return hit;

  const shape = new THREE.Shape();
  shape.moveTo(-0.18, 0);
  shape.lineTo(0.18, 0);
  shape.lineTo(1.35, 7.6);
  shape.lineTo(-1.35, 7.6);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(Math.PI / 2);
  lib.trackGeo(geo);
  map.set(key, geo);
  return geo;
}

function getLightMats(lib: MaterialLibrary) {
  let hit = brakeMatCache.get(lib);
  if (!hit) {
    const head = lib.registerNightEmissive(
      lib.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#fff6d6',
          emissive: '#ffe7a6',
          emissiveIntensity: 0.45,
          roughness: 0.2,
          metalness: 0.2,
        }),
      ),
      0.42,
      2.35,
    );
    const beam = lib.registerNightOpacity(
      lib.trackMat(
        new THREE.MeshBasicMaterial({
          color: '#fff0bf',
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
      0,
      0.16,
    );
    hit = {
      off: lib.standard('#6e1518', 0.35, 0.15, 'brake_off'),
      on: lib.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#ff2b2b',
          emissive: '#ff1f1f',
          emissiveIntensity: 1.45,
          roughness: 0.25,
          metalness: 0.1,
        }),
      ),
      head,
      beam,
      sirenOff: lib.standard('#2d3138', 0.3, 0.2, 'siren_off'),
      sirenRedOn: lib.trackMat(new THREE.MeshBasicMaterial({ color: '#ff2b2b', toneMapped: false })),
      sirenBlueOn: lib.trackMat(new THREE.MeshBasicMaterial({ color: '#2b88ff', toneMapped: false })),
    };
    brakeMatCache.set(lib, hit);
  }
  return hit;
}

const DIMENSIONS: Record<
  VehicleArchetype,
  { w: number; len: number; wheelR: number; wheelBase: number; hornPitch: number }
> = {
  popular: { w: 1.72, len: 3.65, wheelR: 0.3, wheelBase: 1.12, hornPitch: 1.16 },
  taxi: { w: 1.82, len: 4.15, wheelR: 0.32, wheelBase: 1.28, hornPitch: 1.02 },
  sedan: { w: 1.86, len: 4.3, wheelR: 0.32, wheelBase: 1.32, hornPitch: 0.98 },
  van: { w: 1.88, len: 4.45, wheelR: 0.34, wheelBase: 1.35, hornPitch: 0.86 },
  pickup: { w: 1.9, len: 4.4, wheelR: 0.35, wheelBase: 1.36, hornPitch: 0.84 },
  sports: { w: 1.92, len: 4.25, wheelR: 0.31, wheelBase: 1.34, hornPitch: 1.24 },
  moto: { w: 0.72, len: 2.08, wheelR: 0.32, wheelBase: 0.74, hornPitch: 1.55 },
  police: { w: 1.88, len: 4.38, wheelR: 0.33, wheelBase: 1.34, hornPitch: 0.92 },
};

/**
 * Builds 8 stylized Brazilian-inspired procedural vehicle archetypes (+Z forward,
 * bottom pivot at y = 0): popular, taxi, sedan, van, pickup, sports, moto,
 * and PMVR police cruiser with flashing lightbar.
 */
export function buildVehicle(spec: VehicleSpec, lib: MaterialLibrary): VehicleRig {
  const dim = DIMENSIONS[spec.archetype];
  const root = new THREE.Group();
  root.name = `vehicle-${spec.archetype}`;

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  const detailGroup = new THREE.Group();
  detailGroup.userData.noMerge = true;
  bodyGroup.add(detailGroup);
  const brakeGroup = new THREE.Group();
  brakeGroup.userData.noMerge = true;
  bodyGroup.add(brakeGroup);
  const beamGroup = new THREE.Group();
  beamGroup.userData.noMerge = true;
  root.add(beamGroup);

  const detailParts: THREE.Object3D[] = [detailGroup];
  const brakeMeshes: THREE.Mesh[] = [];
  const wheelPivots: THREE.Object3D[] = [];

  const paintMat = lib.standard(spec.primaryColor, 0.28, 0.26);
  const secondaryMat = lib.standard(spec.secondaryColor ?? '#f2eadc', 0.32, 0.16);
  const trimMat = lib.standard('#202327', 0.72, 0.12);
  const chromeMat = lib.standard('#d2d7dd', 0.22, 0.82, 'veh_chrome');
  const glassMat = lib.standard('#1b2e3f', 0.12, 0.78);
  const tireMat = lib.standard('#1a1c1f', 0.9, 0.02);
  const hubMat = lib.standard('#c8cdd3', 0.3, 0.72);
  const taxiBlueMat = lib.standard('#154f9e', 0.36, 0.18);
  const crateMat = lib.standard('#9a6e42', 0.88, 0.02);
  const policeYellowMat = lib.standard('#f2b72b', 0.35, 0.16);
  const lights = getLightMats(lib);

  const add = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cast: boolean,
    isDetail = false,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    (isDetail && parent === bodyGroup ? detailGroup : parent).add(m);
    if (isDetail && parent !== bodyGroup) detailParts.push(m);
    return m;
  };

  // Contact shadow
  const shadow = lib.createContactShadow(1.0, 0.76);
  shadow.scale.set(dim.w * (spec.archetype === 'moto' ? 1.45 : 1.18), 1, dim.len * 1.12);
  shadow.position.y = 0.035;
  root.add(shadow);

  const w = dim.w;
  const len = dim.len;
  const hl = len * 0.5;
  const wheelR = dim.wheelR;
  const groundClear = wheelR * 0.68;
  const beamGeo = getHeadlightBeamGeo(lib);

  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;

  if (spec.archetype === 'moto') {
    // Stylized sculpted Brazilian street motorcycle (Zunidinho 250)
    const frameGeo = getProfileGeo(lib, 'moto_frame', [
      [-0.78, 0.46],
      [0.46, 0.42],
      [0.62, 0.78],
      [0.34, 0.88],
      [-0.12, 0.74],
      [-0.84, 0.78],
    ], 0.24, 0.02);
    add(bodyGroup, frameGeo, trimMat, true);
    const tankGeo = getProfileGeo(lib, 'moto_tank', [
      [-0.14, 0.74],
      [0.46, 0.78],
      [0.54, 0.94],
      [0.24, 1.02],
      [-0.08, 0.9],
    ], 0.36, 0.03);
    add(bodyGroup, tankGeo, paintMat, true);
    const fairingGeo = getProfileGeo(lib, 'moto_fairing', [
      [0.44, 0.74],
      [0.72, 0.82],
      [0.66, 1.02],
      [0.46, 0.98],
    ], 0.3, 0.02);
    add(bodyGroup, fairingGeo, paintMat, true);
    const fenderF = add(bodyGroup, lib.box(0.18, 0.06, 0.46), paintMat, false);
    fenderF.position.set(0, 0.62, 0.72);
    fenderF.rotation.x = 0.22;
    const seat = add(bodyGroup, lib.box(0.28, 0.11, 0.68), trimMat, false);
    seat.position.set(0, 0.79, -0.38);
    for (const sx of [-0.09, 0.09]) {
      const fork = add(bodyGroup, lib.cylinder(0.026, 0.026, 0.66, 6), chromeMat, false);
      fork.position.set(sx, 0.66, 0.63);
      fork.rotation.x = 0.34;
    }
    const bar = add(bodyGroup, lib.cylinder(0.022, 0.022, 0.74, 6), trimMat, false);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.04, 0.45);
    const exhaust = add(bodyGroup, lib.cylinder(0.042, 0.048, 0.72, 8), chromeMat, false, true);
    exhaust.rotation.x = Math.PI / 2 - 0.16;
    exhaust.position.set(0.18, 0.44, -0.44);
    const head = add(bodyGroup, lib.box(0.18, 0.14, 0.1), lights.head, false);
    head.position.set(0, 0.9, 0.72);
    const tail = new THREE.Mesh(lib.box(0.18, 0.09, 0.06), lights.off);
    tail.position.set(0, 0.82, -0.84);
    brakeGroup.add(tail);

    const beam = new THREE.Mesh(beamGeo, lights.beam);
    beam.position.set(0, 0.09, 0.72);
    beam.scale.set(0.75, 1, 0.85);
    beam.renderOrder = 3;
    beamGroup.add(beam);

    const tireGeo = lib.cylinder(wheelR, wheelR, 0.16, 12);
    const hubGeo = lib.cylinder(wheelR * 0.52, wheelR * 0.52, 0.18, 8);
    for (const wz of [dim.wheelBase, -dim.wheelBase]) {
      const pivot = new THREE.Group();
      pivot.position.set(0, wheelR, wz);
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      pivot.add(tire);
      const hub = new THREE.Mesh(hubGeo, hubMat);
      hub.rotation.z = Math.PI / 2;
      pivot.add(hub);
      detailParts.push(hub);
      root.add(pivot);
      wheelPivots.push(pivot);
    }
  } else {
    const gc = groundClear;
    if (spec.archetype === 'popular') {
      // Sculpted Brazilian compact hatchback (sloped nose & angled hatch)
      const lowerGeo = getProfileGeo(lib, 'pop_lower', [
        [-hl, gc],
        [hl, gc],
        [hl, gc + 0.34],
        [hl - 0.16, gc + 0.5],
        [0.86, gc + 0.58],
        [-hl + 0.08, gc + 0.6],
        [-hl, gc + 0.44],
      ], w, 0.035);
      add(bodyGroup, lowerGeo, paintMat, true);
      const cabGeo = getProfileGeo(lib, 'pop_cab', [
        [-hl + 0.12, gc + 0.56],
        [0.84, gc + 0.56],
        [0.36, gc + 1.14],
        [-hl + 0.42, gc + 1.14],
      ], w * 0.84, 0.03);
      add(bodyGroup, cabGeo, paintMat, true);
      const glassGeo = getProfileGeo(lib, 'pop_glass', [
        [-hl + 0.22, gc + 0.64],
        [0.74, gc + 0.64],
        [0.34, gc + 1.04],
        [-hl + 0.48, gc + 1.04],
      ], w * 0.875, 0.01);
      add(bodyGroup, glassGeo, glassMat, false);

      if (spec.hasLadder) {
        const rack = add(bodyGroup, lib.box(w * 0.72, 0.07, 0.9), trimMat, false, true);
        rack.position.set(0, gc + 1.18, -0.34);
        const ladder = add(bodyGroup, lib.box(0.56, 0.07, len * 0.82), chromeMat, true, true);
        ladder.position.set(0.12, gc + 1.26, -0.15);
      }
    } else if (spec.archetype === 'van') {
      // Classic rounded Brazilian van (Kombosa / Van Express)
      const lowerGeo = getProfileGeo(lib, 'van_lower', [
        [-hl, gc],
        [hl, gc],
        [hl, gc + 0.72],
        [-hl, gc + 0.76],
      ], w, 0.04);
      add(bodyGroup, lowerGeo, paintMat, true);
      const upperGeo = getProfileGeo(lib, 'van_upper', [
        [-hl + 0.02, gc + 0.74],
        [hl - 0.02, gc + 0.7],
        [hl - 0.26, gc + 1.54],
        [-hl + 0.14, gc + 1.58],
      ], w * 0.94, 0.04);
      add(bodyGroup, upperGeo, secondaryMat, true);
      const glassGeo = getProfileGeo(lib, 'van_glass', [
        [-hl + 0.14, gc + 0.88],
        [hl - 0.08, gc + 0.86],
        [hl - 0.26, gc + 1.38],
        [-hl + 0.22, gc + 1.4],
      ], w * 0.975, 0.01);
      add(bodyGroup, glassGeo, glassMat, false);
      const rack = add(bodyGroup, lib.box(w * 0.76, 0.08, len * 0.56), trimMat, false, true);
      rack.position.set(0, gc + 1.62, -0.22);
    } else if (spec.archetype === 'pickup') {
      // Sculpted work pickup with sloped hood & angled cab
      const lowerGeo = getProfileGeo(lib, 'pick_lower', [
        [-hl, gc],
        [hl, gc],
        [hl, gc + 0.44],
        [hl - 0.14, gc + 0.62],
        [1.06, gc + 0.68],
        [-hl, gc + 0.64],
      ], w, 0.035);
      add(bodyGroup, lowerGeo, paintMat, true);
      const cabGeo = getProfileGeo(lib, 'pick_cab', [
        [-0.48, gc + 0.62],
        [1.04, gc + 0.64],
        [0.64, gc + 1.28],
        [-0.42, gc + 1.28],
      ], w * 0.86, 0.03);
      add(bodyGroup, cabGeo, paintMat, true);
      const glassGeo = getProfileGeo(lib, 'pick_glass', [
        [-0.36, gc + 0.72],
        [0.94, gc + 0.72],
        [0.6, gc + 1.18],
        [-0.32, gc + 1.18],
      ], w * 0.895, 0.01);
      add(bodyGroup, glassGeo, glassMat, false);
      const bed = add(bodyGroup, lib.box(w * 0.82, 0.08, len * 0.4), trimMat, false, true);
      bed.position.set(0, gc + 0.63, -1.28);
      const crate = add(bodyGroup, lib.box(w * 0.58, 0.42, 0.95), crateMat, true, true);
      crate.position.set(0.08, gc + 0.85, -1.26);
      const rollbar = add(bodyGroup, lib.box(w * 0.84, 0.56, 0.1), trimMat, false, true);
      rollbar.position.set(0, gc + 0.9, -0.58);
    } else if (spec.archetype === 'sports') {
      // Sleek wedge coupe with aggressive low nose, fastback roofline & rear wing
      const lowerGeo = getProfileGeo(lib, 'spt_lower', [
        [-hl, gc],
        [hl, gc],
        [hl, gc + 0.24],
        [hl - 0.22, gc + 0.38],
        [0.82, gc + 0.48],
        [-hl + 0.12, gc + 0.54],
        [-hl, gc + 0.44],
      ], w, 0.035);
      add(bodyGroup, lowerGeo, paintMat, true);
      const cabGeo = getProfileGeo(lib, 'spt_cab', [
        [-1.38, gc + 0.48],
        [0.78, gc + 0.46],
        [0.14, gc + 0.94],
        [-0.68, gc + 0.94],
      ], w * 0.78, 0.03);
      add(bodyGroup, cabGeo, paintMat, true);
      const glassGeo = getProfileGeo(lib, 'spt_glass', [
        [-1.18, gc + 0.54],
        [0.64, gc + 0.52],
        [0.12, gc + 0.86],
        [-0.62, gc + 0.86],
      ], w * 0.82, 0.01);
      add(bodyGroup, glassGeo, glassMat, false);
      const stripe = add(bodyGroup, lib.box(0.32, 0.025, 1.15), secondaryMat, false);
      stripe.position.set(0, gc + 0.45, 1.38);
      stripe.rotation.x = 0.08;
      const wingL = add(bodyGroup, lib.box(0.08, 0.24, 0.2), trimMat, false, true);
      wingL.position.set(-w * 0.34, gc + 0.62, -len * 0.44);
      const wingR = add(bodyGroup, lib.box(0.08, 0.24, 0.2), trimMat, false, true);
      wingR.position.set(w * 0.34, gc + 0.62, -len * 0.44);
      const wing = add(bodyGroup, lib.box(w * 0.94, 0.07, 0.32), trimMat, true, true);
      wing.position.set(0, gc + 0.76, -len * 0.46);
    } else {
      // Sculpted three-box sedan, Rio yellow taxi, or PMVR police cruiser
      const keyPrefix = spec.archetype === 'taxi' ? 'tax' : spec.archetype === 'police' ? 'pol' : 'sed';
      const lowerGeo = getProfileGeo(lib, `${keyPrefix}_lower`, [
        [-hl, gc],
        [hl, gc],
        [hl, gc + 0.34],
        [hl - 0.16, gc + 0.5],
        [0.98, gc + 0.58],
        [-1.18, gc + 0.6],
        [-hl + 0.12, gc + 0.56],
        [-hl, gc + 0.42],
      ], w, 0.035);
      add(bodyGroup, lowerGeo, paintMat, true);
      const cabGeo = getProfileGeo(lib, `${keyPrefix}_cab`, [
        [-1.24, gc + 0.56],
        [0.96, gc + 0.56],
        [0.44, gc + 1.14],
        [-0.72, gc + 1.14],
      ], w * 0.84, 0.03);
      add(bodyGroup, cabGeo, spec.archetype === 'police' ? secondaryMat : paintMat, true);
      const glassGeo = getProfileGeo(lib, `${keyPrefix}_glass`, [
        [-1.08, gc + 0.64],
        [0.84, gc + 0.64],
        [0.4, gc + 1.04],
        [-0.66, gc + 1.04],
      ], w * 0.875, 0.01);
      add(bodyGroup, glassGeo, glassMat, false);

      if (spec.archetype === 'taxi') {
        const stripe = add(bodyGroup, lib.box(w * 1.015, 0.11, len * 0.88), taxiBlueMat, false);
        stripe.position.y = gc + 0.34;
        const sign = add(bodyGroup, lib.box(0.58, 0.18, 0.24), secondaryMat, false, true);
        sign.position.set(0, gc + 1.22, -0.1);
      } else if (spec.archetype === 'police') {
        const stripe = add(bodyGroup, lib.box(w * 1.02, 0.12, len * 0.9), policeYellowMat, false);
        stripe.position.y = gc + 0.36;
        const barBase = add(bodyGroup, lib.box(1.06, 0.09, 0.26), trimMat, false);
        barBase.position.set(0, gc + 1.17, -0.1);
        sirenRed = new THREE.Mesh(lib.box(0.42, 0.14, 0.22), lights.sirenOff);
        sirenRed.position.set(-0.28, gc + 1.26, -0.1);
        sirenRed.userData.noMerge = true;
        sirenBlue = new THREE.Mesh(lib.box(0.42, 0.14, 0.22), lights.sirenOff);
        sirenBlue.position.set(0.28, gc + 1.26, -0.1);
        sirenBlue.userData.noMerge = true;
        bodyGroup.add(sirenRed, sirenBlue);
      }
    }

    const frontBumper = add(bodyGroup, lib.box(w * 1.03, 0.16, 0.2), trimMat, false, true);
    frontBumper.position.set(0, gc + 0.08, hl + 0.04);
    const rearBumper = add(bodyGroup, lib.box(w * 1.03, 0.16, 0.2), trimMat, false, true);
    rearBumper.position.set(0, gc + 0.08, -hl - 0.04);

    // Chrome-framed grille & dual exhaust
    const grille = add(bodyGroup, lib.box(w * 0.46, 0.16, 0.06), trimMat, false, true);
    grille.position.set(0, gc + 0.28, hl + 0.02);
    const grilleBar = add(bodyGroup, lib.box(w * 0.42, 0.03, 0.07), chromeMat, false, true);
    grilleBar.position.set(0, gc + 0.28, hl + 0.03);
    const exhaust = add(bodyGroup, lib.cylinder(0.045, 0.045, 0.26, 6), chromeMat, false, true);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(w * 0.28, gc + 0.04, -hl - 0.1);

    // Sculpted wheel-arch trim flares
    const archGeo = lib.box(0.12, wheelR * 0.42, wheelR * 2.15);
    for (const [ax, az] of [
      [-w * 0.49, dim.wheelBase],
      [w * 0.49, dim.wheelBase],
      [-w * 0.49, -dim.wheelBase],
      [w * 0.49, -dim.wheelBase],
    ] as const) {
      const arch = add(bodyGroup, archGeo, trimMat, false, true);
      arch.position.set(ax, wheelR + wheelR * 0.84, az);
    }

    const headY = spec.archetype === 'sports' ? gc + 0.26 : gc + 0.34;
    const headGeo = lib.box(0.34, 0.13, 0.06);
    const headL = add(bodyGroup, headGeo, lights.head, false);
    headL.position.set(-w * 0.34, headY, hl + 0.02);
    const headR = add(bodyGroup, headGeo, lights.head, false);
    headR.position.set(w * 0.34, headY, hl + 0.02);

    // Subtle additive ground-projected headlight beams (auto-faded by MaterialLibrary.setNightFactor)
    const beamL = new THREE.Mesh(beamGeo, lights.beam);
    beamL.position.set(-w * 0.32, 0.085, hl + 0.05);
    beamL.renderOrder = 3;
    const beamR = new THREE.Mesh(beamGeo, lights.beam);
    beamR.position.set(w * 0.32, 0.085, hl + 0.05);
    beamR.renderOrder = 3;
    beamGroup.add(beamL, beamR);

    const tailGeo = lib.box(0.36, 0.13, 0.06);
    const tailL = new THREE.Mesh(tailGeo, lights.off);
    tailL.position.set(-w * 0.34, gc + 0.36, -hl - 0.01);
    const tailR = new THREE.Mesh(tailGeo, lights.off);
    tailR.position.set(w * 0.34, gc + 0.36, -hl - 0.01);
    brakeGroup.add(tailL, tailR);

    const mirrorGeo = lib.box(0.18, 0.1, 0.12);
    const mirL = add(bodyGroup, mirrorGeo, trimMat, false, true);
    mirL.position.set(-w * 0.54, gc + 0.66, spec.archetype === 'van' ? 1.55 : 0.42);
    const mirR = add(bodyGroup, mirrorGeo, trimMat, false, true);
    mirR.position.set(w * 0.54, gc + 0.66, spec.archetype === 'van' ? 1.55 : 0.42);

    const rawCode = spec.plateCode ?? 'VRC2A26';
    let codeHash = 0;
    for (let i = 0; i < rawCode.length; i++) codeHash = (codeHash * 31 + rawCode.charCodeAt(i)) | 0;
    const bucketPlate = SHARED_PLATES[Math.abs(codeHash) % SHARED_PLATES.length];
    const plateMat = lib.standard('#ffffff', 0.5, 0.1, `plate_${bucketPlate}`);
    if (!plateMat.map) {
      plateMat.map = lib.textures.createMercosulPlateMap(bucketPlate);
      plateMat.needsUpdate = true;
    }
    const plate = add(bodyGroup, lib.plane(0.46, 0.17), plateMat, false, true);
    plate.rotation.y = Math.PI;
    plate.position.set(0, gc + 0.24, -hl - 0.1);

    const tireGeo = lib.cylinder(wheelR, wheelR, 0.24, 10);
    const hubGeo = lib.cylinder(wheelR * 0.54, wheelR * 0.54, 0.26, 8);
    const wheelCoords: [number, number][] = [
      [-w * 0.46, dim.wheelBase],
      [w * 0.46, dim.wheelBase],
      [-w * 0.46, -dim.wheelBase],
      [w * 0.46, -dim.wheelBase],
    ];
    for (const [wx, wz] of wheelCoords) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, wheelR, wz);
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      pivot.add(tire);
      const hub = new THREE.Mesh(hubGeo, hubMat);
      hub.rotation.z = Math.PI / 2;
      pivot.add(hub);
      detailParts.push(hub);
      root.add(pivot);
      wheelPivots.push(pivot);
    }
  }

  mergeStaticMeshesByMaterial(bodyGroup, lib);
  mergeStaticMeshesByMaterial(detailGroup, lib);
  const mergedBrakes = mergeStaticMeshesByMaterial(brakeGroup, lib);
  for (const bm of mergedBrakes) brakeMeshes.push(bm);

  // Lazy per-vehicle damage deformation buffers (allocated only on first crash!)
  interface DeformableMesh {
    mesh: THREE.Mesh;
    restPositions: Float32Array;
    offsetX: number;
    offsetY: number;
    offsetZ: number;
  }
  let deformables: DeformableMesh[] | null = null;

  const ensureDeformables = (): DeformableMesh[] => {
    if (deformables) return deformables;
    deformables = [];
    const maxW = w * 0.52;
    bodyGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const geo = obj.geometry;
      const posAttr = geo.attributes.position as THREE.BufferAttribute | undefined;
      if (!posAttr) return;
      // Clone geometry exclusively for this damaged car so shared meshes stay pristine
      const cloned = geo.clone();
      lib.trackGeo(cloned);
      obj.geometry = cloned;
      const clonedPos = cloned.attributes.position as THREE.BufferAttribute;
      deformables!.push({
        mesh: obj,
        restPositions: new Float32Array(clonedPos.array as Float32Array),
        offsetX: obj.position.x,
        offsetY: obj.position.y,
        offsetZ: obj.position.z,
      });
    });
    // Also include upper trim/glass in detailGroup within body shell footprint
    detailGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const posAttr = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (!posAttr || Math.abs(obj.position.x) > maxW + 0.15) return;
      const cloned = obj.geometry.clone();
      lib.trackGeo(cloned);
      obj.geometry = cloned;
      const clonedPos = cloned.attributes.position as THREE.BufferAttribute;
      deformables!.push({
        mesh: obj,
        restPositions: new Float32Array(clonedPos.array as Float32Array),
        offsetX: obj.position.x,
        offsetY: obj.position.y,
        offsetZ: obj.position.z,
      });
    });
    return deformables;
  };

  let braking = false;
  let detailVis = true;

  return {
    root,
    bodyGroup,
    wheelPivots,
    brakeMeshes,
    detailParts,
    sirenRed,
    sirenBlue,
    halfWidth: w * 0.5,
    halfLength: len * 0.5,
    wheelRadius: wheelR,
    archetype: spec.archetype,
    minimapColor:
      spec.archetype === 'taxi'
        ? '#f5c332'
        : spec.archetype === 'police'
          ? '#3b82f6'
          : spec.archetype === 'sports'
            ? '#e8453c'
            : '#e6dfd2',
    hornPitch: dim.hornPitch,
    setBraking: (on: boolean) => {
      if (braking === on) return;
      braking = on;
      const mat = on ? lights.on : lights.off;
      for (let i = 0; i < brakeMeshes.length; i++) {
        brakeMeshes[i].material = mat;
      }
    },
    setDetailVisible: (visible: boolean) => {
      if (detailVis === visible) return;
      detailVis = visible;
      for (let i = 0; i < detailParts.length; i++) {
        detailParts[i].visible = visible;
      }
    },
    setSirenActive: (on: boolean, elapsed: number) => {
      if (!sirenRed || !sirenBlue) return;
      if (!on) {
        sirenRed.material = lights.sirenOff;
        sirenBlue.material = lights.sirenOff;
        return;
      }
      const phase = Math.floor(elapsed * 7) % 2 === 0;
      sirenRed.material = phase ? lights.sirenRedOn : lights.sirenOff;
      sirenBlue.material = phase ? lights.sirenOff : lights.sirenBlueOn;
    },
    applyDent: (impact: LocalImpact, strength: number, seed = 1) => {
      if (spec.archetype === 'moto') return; // Motorcycles don't dent sheet-metal panels
      const list = ensureDeformables();
      const radius = Math.max(1.25, Math.min(2.1, w * 0.88 + 0.35));
      const maxDepth = Math.min(0.42, w * 0.22);
      for (let i = 0; i < list.length; i++) {
        const d = list[i];
        const posAttr = d.mesh.geometry.attributes.position as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const touched = deformPositionsInPlace(
          d.restPositions,
          arr,
          impact,
          d.offsetX,
          d.offsetY,
          d.offsetZ,
          radius,
          maxDepth,
          strength,
          seed + i * 0.7,
        );
        if (touched > 0) {
          posAttr.needsUpdate = true;
          d.mesh.geometry.computeVertexNormals();
        }
      }
    },
    resetDamage: () => {
      if (!deformables) return;
      for (let i = 0; i < deformables.length; i++) {
        const d = deformables[i];
        const posAttr = d.mesh.geometry.attributes.position as THREE.BufferAttribute;
        restorePositionsInPlace(d.restPositions, posAttr.array as Float32Array);
        posAttr.needsUpdate = true;
        d.mesh.geometry.computeVertexNormals();
      }
    },
  };
}
