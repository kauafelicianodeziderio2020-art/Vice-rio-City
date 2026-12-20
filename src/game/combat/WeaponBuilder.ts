import * as THREE from 'three';
import type { WeaponId } from '../core/types';
import { MaterialLibrary } from '../rendering/MaterialLibrary';

export interface WeaponRigBundle {
  holder: THREE.Group;
  models: Record<Exclude<WeaponId, 'unarmed'>, THREE.Group>;
  muzzleFlash: THREE.Mesh;
  setActive: (id: WeaponId) => void;
  setMuzzleFlash: (on: boolean) => void;
}

/**
 * Builds composite 3D fictional weapons attached cleanly to a character's
 * right hand anchor (grip at origin, barrel pointing forward +Z).
 */
export function buildWeaponRig(lib: MaterialLibrary): WeaponRigBundle {
  const holder = new THREE.Group();
  holder.name = 'weapon-holder';

  const steel = lib.standard('#252a30', 0.34, 0.72);
  const darkGrip = lib.standard('#1b1917', 0.82, 0.08);
  const chrome = lib.standard('#bfc6cc', 0.24, 0.84);
  const wood = lib.standard('#7d4b2b', 0.72, 0.04);

  // --- Pistola "Caneta 9" ---
  const pistol = new THREE.Group();
  const pGrip = new THREE.Mesh(lib.box(0.055, 0.14, 0.07), darkGrip);
  pGrip.position.set(0, -0.05, -0.02);
  pGrip.rotation.x = 0.2;
  const pSlide = new THREE.Mesh(lib.box(0.06, 0.07, 0.25), steel);
  pSlide.position.set(0, 0.03, 0.06);
  const pBarrel = new THREE.Mesh(lib.cylinder(0.014, 0.014, 0.08, 6), chrome);
  pBarrel.rotation.x = Math.PI / 2;
  pBarrel.position.set(0, 0.032, 0.2);
  pistol.add(pGrip, pSlide, pBarrel);

  // --- Sub "Rajadinha 38" ---
  const smg = new THREE.Group();
  const sBody = new THREE.Mesh(lib.box(0.075, 0.11, 0.36), steel);
  sBody.position.set(0, 0.03, 0.08);
  const sMag = new THREE.Mesh(lib.box(0.045, 0.22, 0.065), darkGrip);
  sMag.position.set(0, -0.1, 0.16);
  const sGrip = new THREE.Mesh(lib.box(0.055, 0.14, 0.065), darkGrip);
  sGrip.position.set(0, -0.06, -0.04);
  sGrip.rotation.x = 0.2;
  const sBarrel = new THREE.Mesh(lib.cylinder(0.018, 0.018, 0.22, 6), chrome);
  sBarrel.rotation.x = Math.PI / 2;
  sBarrel.position.set(0, 0.038, 0.33);
  smg.add(sBody, sMag, sGrip, sBarrel);

  // --- Escopeta "Tira-Teima 12" ---
  const shotgun = new THREE.Group();
  const gStock = new THREE.Mesh(lib.box(0.068, 0.12, 0.28), wood);
  gStock.position.set(0, -0.02, -0.16);
  gStock.rotation.x = 0.12;
  const gReceiver = new THREE.Mesh(lib.box(0.08, 0.1, 0.22), steel);
  gReceiver.position.set(0, 0.03, 0.04);
  const gBarrel = new THREE.Mesh(lib.cylinder(0.024, 0.024, 0.56, 8), steel);
  gBarrel.rotation.x = Math.PI / 2;
  gBarrel.position.set(0, 0.05, 0.4);
  const gPump = new THREE.Mesh(lib.box(0.075, 0.07, 0.19), wood);
  gPump.position.set(0, 0.005, 0.34);
  shotgun.add(gStock, gReceiver, gBarrel, gPump);

  pistol.visible = false;
  smg.visible = false;
  shotgun.visible = false;

  const flashMat = lib.trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ffe066',
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    }),
  );
  const muzzleFlash = new THREE.Mesh(lib.trackGeo(new THREE.OctahedronGeometry(0.11, 0)), flashMat);
  muzzleFlash.visible = false;

  holder.add(pistol, smg, shotgun, muzzleFlash);

  const models = { pistol, smg, shotgun };
  let current: WeaponId = 'unarmed';

  return {
    holder,
    models,
    muzzleFlash,
    setActive: (id: WeaponId) => {
      current = id;
      pistol.visible = id === 'pistol';
      smg.visible = id === 'smg';
      shotgun.visible = id === 'shotgun';
      if (id === 'pistol') muzzleFlash.position.set(0, 0.035, 0.3);
      else if (id === 'smg') muzzleFlash.position.set(0, 0.04, 0.48);
      else if (id === 'shotgun') muzzleFlash.position.set(0, 0.05, 0.72);
      if (id === 'unarmed') muzzleFlash.visible = false;
    },
    setMuzzleFlash: (on: boolean) => {
      muzzleFlash.visible = on && current !== 'unarmed';
      if (on) {
        muzzleFlash.rotation.z = Math.random() * Math.PI;
        const s = current === 'shotgun' ? 1.75 : current === 'smg' ? 1.05 : 1.25;
        muzzleFlash.scale.set(s, s, s * 1.4);
      }
    },
  };
}

interface TracerSlot {
  active: boolean;
  age: number;
  life: number;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
}

const TRACER_POOL = 20;
const _tDummy = new THREE.Object3D();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/** Zero-GC instanced bullet tracer pool (1 draw call total). */
export class TracerPool {
  public readonly mesh: THREE.InstancedMesh;
  private readonly slots: TracerSlot[] = [];
  private cursor = 0;

  constructor(lib: MaterialLibrary, scene: THREE.Scene) {
    const geo = lib.trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 1, 4));
    const mat = lib.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#ffe388',
        transparent: true,
        opacity: 0.9,
        toneMapped: false,
      }),
    );
    this.mesh = new THREE.InstancedMesh(geo, mat, TRACER_POOL);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < TRACER_POOL; i++) {
      this.slots.push({ active: false, age: 0, life: 0.09, ax: 0, ay: -50, az: 0, bx: 0, by: -50, bz: 0 });
      _tDummy.position.set(0, -50, 0);
      _tDummy.scale.setScalar(0);
      _tDummy.updateMatrix();
      this.mesh.setMatrixAt(i, _tDummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    scene.add(this.mesh);
  }

  public spawn(ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
    const s = this.slots[this.cursor];
    this.cursor = (this.cursor + 1) % TRACER_POOL;
    s.active = true;
    s.age = 0;
    s.life = 0.09;
    s.ax = ax;
    s.ay = ay;
    s.az = az;
    s.bx = bx;
    s.by = by;
    s.bz = bz;
  }

  public update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < TRACER_POOL; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      dirty = true;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        _tDummy.position.set(0, -50, 0);
        _tDummy.scale.setScalar(0);
        _tDummy.updateMatrix();
        this.mesh.setMatrixAt(i, _tDummy.matrix);
        continue;
      }
      _vA.set(s.ax, s.ay, s.az);
      _vB.set(s.bx, s.by, s.bz);
      _vMid.addVectors(_vA, _vB).multiplyScalar(0.5);
      _vDir.subVectors(_vB, _vA);
      const len = Math.max(0.2, _vDir.length());
      _vDir.divideScalar(len);
      _tDummy.position.copy(_vMid);
      _tDummy.quaternion.setFromUnitVectors(_up, _vDir);
      const fade = 1 - s.age / s.life;
      _tDummy.scale.set(fade * 1.1, len, fade * 1.1);
      _tDummy.updateMatrix();
      this.mesh.setMatrixAt(i, _tDummy.matrix);
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** 3D spinning lock-on reticle ring positioned over the active combat target. */
export function buildTargetIndicator(lib: MaterialLibrary, scene: THREE.Scene): {
  group: THREE.Group;
  update: (target: { x: number; y: number; z: number } | null, elapsed: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'target-indicator';
  group.visible = false;

  const mat = lib.trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ff4733',
      side: THREE.DoubleSide,
      depthTest: false,
      transparent: true,
      opacity: 0.92,
      toneMapped: false,
    }),
  );
  const ring = new THREE.Mesh(lib.trackGeo(new THREE.RingGeometry(0.42, 0.52, 4)), mat);
  ring.rotation.x = 0;
  ring.renderOrder = 999;
  const dot = new THREE.Mesh(lib.trackGeo(new THREE.CircleGeometry(0.08, 8)), mat);
  dot.renderOrder = 999;
  group.add(ring, dot);
  scene.add(group);

  return {
    group,
    update: (target, elapsed) => {
      if (!target) {
        group.visible = false;
        return;
      }
      group.visible = true;
      group.position.set(target.x, target.y + 1.25, target.z);
      ring.rotation.z = elapsed * 2.4;
      const pulse = 0.94 + Math.sin(elapsed * 10) * 0.12;
      group.scale.setScalar(pulse);
    },
  };
}
