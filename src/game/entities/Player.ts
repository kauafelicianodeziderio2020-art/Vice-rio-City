import * as THREE from 'three';
import { buildWeaponRig, type WeaponRigBundle } from '../combat/WeaponBuilder';
import type { SoundEffects } from '../core/SoundEffects';
import type { MovementGait, SurfaceType, WeaponId } from '../core/types';
import { CollisionSystem, type CollisionResolution } from '../physics/CollisionSystem';
import {
  createMovementState,
  stepMovement,
  type MovementInput,
  type MovementState,
} from '../physics/Movement';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { getSurfaceType, groundHeightAt, PLAYER_SPAWN } from '../world/Terrain';
import { CharacterAnimator, type CombatPoseParams } from './CharacterAnimator';
import { buildCharacter, CHARACTER_PRESETS, type CharacterRig } from './CharacterBuilder';
import { assignProtagonistModel, type CanonicalAnimState } from './CharacterModelCatalog';
import type { CharacterModelLibrary, GlbCharacterController } from './CharacterModelLibrary';

interface DustParticle {
  active: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
}

const DUST_POOL_SIZE = 20;
const _dummy = new THREE.Object3D();

/**
 * Playable protagonist entity (Caio "Chinelão") integrating the modular
 * procedural character rig, pure movement kinematics, collision resolution,
 * distance-synced animation, and a zero-GC pooled footstep dust ring buffer.
 */
export class Player {
  public readonly rig: CharacterRig;
  public readonly weaponRig: WeaponRigBundle;
  public readonly animator: CharacterAnimator;
  public readonly movement: MovementState;
  public readonly dustMesh: THREE.InstancedMesh;
  public readonly radius = 0.44;

  public x: number = PLAYER_SPAWN.x;
  public y: number = groundHeightAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z);
  public z: number = PLAYER_SPAWN.z;
  public surface: SurfaceType = getSurfaceType(PLAYER_SPAWN.x, PLAYER_SPAWN.z);
  public distanceTraveled = 0;
  public health = 100;
  public maxHealth = 100;
  public cash = 250;
  public muzzleFlashTimer = 0;

  private readonly dustPool: DustParticle[] = [];
  private dustCursor = 0;
  private readonly muzzleOut = new THREE.Vector3();
  private readonly collisionOut: CollisionResolution = {
    x: 0,
    z: 0,
    collided: false,
    hitX: false,
    hitZ: false,
  };
  private readonly moveInput: MovementInput = {
    moveX: 0,
    moveZ: 0,
    sprint: false,
    hopPressed: false,
    cameraYaw: 0,
  };
  private glbCtrl: GlbCharacterController | null = null;
  private cancelGlb: (() => void) | null = null;
  private simElapsed = 0;

  constructor(lib: MaterialLibrary, scene: THREE.Scene) {
    this.rig = buildCharacter(CHARACTER_PRESETS.protagonist, lib);
    this.weaponRig = buildWeaponRig(lib);
    // Attach weapon cleanly to the protagonist's right hand end (pointing forward when arm raises)
    this.weaponRig.holder.position.set(0, -0.58, 0.05);
    this.weaponRig.holder.rotation.x = Math.PI / 2;
    this.rig.rightArmPivot.add(this.weaponRig.holder);
    this.animator = new CharacterAnimator(this.rig);
    this.movement = createMovementState(PLAYER_SPAWN.facingYaw);

    scene.add(this.rig.root);

    // Zero-GC instanced dust puff pool (1 draw call)
    const dustGeo = lib.trackGeo(new THREE.DodecahedronGeometry(0.14, 0));
    const dustMat = lib.standard('#f2e4c9', 0.95, 0.0);
    this.dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, DUST_POOL_SIZE);
    this.dustMesh.frustumCulled = false;
    this.dustMesh.castShadow = false;
    this.dustMesh.receiveShadow = false;
    for (let i = 0; i < DUST_POOL_SIZE; i++) {
      this.dustPool.push({
        active: false,
        age: 0,
        life: 0.4,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.dustMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.dustMesh.instanceMatrix.needsUpdate = true;
    scene.add(this.dustMesh);

    this.syncTransform();
  }

  public setModelLibrary(modelLib: CharacterModelLibrary): void {
    this.cancelGlb?.();
    const assignment = assignProtagonistModel();
    this.cancelGlb = modelLib.requestInstance(
      assignment,
      (ctrl) => {
        this.glbCtrl?.dispose();
        this.glbCtrl = ctrl;
        ctrl.setCastShadow(true);
        // Hide blocky procedural fallback now that the customized GLB protagonist is ready!
        this.rig.bodyPivot.visible = false;
        this.rig.root.add(ctrl.root);

        // Parent weapon directly to rig.root at accurate right-hand height so it never
        // drops to the ground when Mixamo rest bones have zero-origin offsets.
        this.rig.root.add(this.weaponRig.holder);
        this.weaponRig.holder.position.set(-0.31, 0.96, 0.16);
        this.weaponRig.holder.rotation.set(0.32, 0, 0);
        ctrl.setState('idle', 0, 'neutral', true);
      },
      true,
    );
  }

  public resetToSpawn(facingTitle = false): void {
    this.x = PLAYER_SPAWN.x;
    this.z = PLAYER_SPAWN.z;
    this.y = groundHeightAt(this.x, this.z);
    this.surface = getSurfaceType(this.x, this.z);
    this.movement.vx = 0;
    this.movement.vz = 0;
    this.movement.vy = 0;
    this.movement.hopOffset = 0;
    this.movement.grounded = true;
    this.movement.stamina = 100;
    this.movement.exhausted = false;
    this.movement.staminaDelayTimer = 0;
    this.movement.speed = 0;
    this.movement.gait = 'idle';
    this.movement.facingYaw = facingTitle ? 0.22 : PLAYER_SPAWN.facingYaw;
    this.distanceTraveled = 0;
    this.health = 100;
    this.muzzleFlashTimer = 0;
    this.weaponRig.setMuzzleFlash(false);
    this.rig.root.visible = true;
    this.animator.setVehiclePose(null, 0);
    this.syncTransform();
  }

  public setPosition(x: number, z: number, facingYaw = this.movement.facingYaw): void {
    this.x = x;
    this.z = z;
    this.y = groundHeightAt(x, z);
    this.surface = getSurfaceType(x, z);
    this.movement.vx = 0;
    this.movement.vz = 0;
    this.movement.vy = 0;
    this.movement.hopOffset = 0;
    this.movement.grounded = true;
    this.movement.facingYaw = facingYaw;
    this.syncTransform();
  }

  public setWeaponVisual(id: WeaponId): void {
    this.weaponRig.setActive(id);
  }

  public triggerMuzzleFlash(): void {
    this.muzzleFlashTimer = 0.06;
    this.weaponRig.setMuzzleFlash(true);
  }

  public getMuzzleWorldPos(): THREE.Vector3 {
    this.weaponRig.muzzleFlash.getWorldPosition(this.muzzleOut);
    if (this.muzzleOut.y < this.y + 0.5) {
      this.muzzleOut.set(
        this.x + Math.sin(this.movement.facingYaw) * 0.65,
        this.y + 1.32,
        this.z + Math.cos(this.movement.facingYaw) * 0.65,
      );
    }
    return this.muzzleOut;
  }

  public applyDamage(amount: number): void {
    this.health = Math.max(0, this.health - amount);
    this.animator.triggerSquash(1.14, 0.88);
  }

  public get gait(): MovementGait {
    return this.movement.gait;
  }

  public stepPhysics(
    dt: number,
    moveX: number,
    moveZ: number,
    sprint: boolean,
    hopPressed: boolean,
    cameraYaw: number,
    collisions: CollisionSystem,
    sound: SoundEffects,
  ): void {
    this.moveInput.moveX = moveX;
    this.moveInput.moveZ = moveZ;
    this.moveInput.sprint = sprint;
    this.moveInput.hopPressed = hopPressed;
    this.moveInput.cameraYaw = cameraYaw;

    stepMovement(this.movement, this.moveInput, dt);

    const prevX = this.x;
    const prevZ = this.z;
    const nextX = this.x + this.movement.vx * dt;
    const nextZ = this.z + this.movement.vz * dt;

    collisions.resolveCircle(nextX, nextZ, this.radius, this.collisionOut);
    this.x = this.collisionOut.x;
    this.z = this.collisionOut.z;

    if (this.collisionOut.hitX) this.movement.vx = 0;
    if (this.collisionOut.hitZ) this.movement.vz = 0;

    const moved = Math.hypot(this.x - prevX, this.z - prevZ);
    this.distanceTraveled += moved;
    if (moved < 0.001 && this.movement.grounded) {
      this.movement.speed = 0;
      this.movement.gait = 'idle';
    }

    this.y = groundHeightAt(this.x, this.z);
    this.surface = getSurfaceType(this.x, this.z);

    if (this.movement.didHop) {
      this.animator.triggerSquash(0.86, 1.18);
      this.spawnDustBurst(4, 1.1);
      sound.playHop();
    } else if (this.movement.didLand) {
      this.animator.triggerSquash(1.2, 0.8);
      this.spawnDustBurst(5, 1.25);
      sound.playFootstep(this.surface, true);
    }

    this.syncTransform();
  }

  public updateVisuals(
    dt: number,
    sound?: SoundEffects,
    allowFootstepSound = true,
    combat?: CombatPoseParams,
    inVehicle = false,
  ): void {
    this.simElapsed += dt;
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
      if (this.muzzleFlashTimer === 0) {
        this.weaponRig.setMuzzleFlash(false);
      }
    }
    this.animator.update(
      dt,
      this.movement.speed,
      this.movement.gait,
      this.movement.hopOffset,
      () => {
        if (allowFootstepSound && sound) {
          sound.playFootstep(this.surface, this.movement.gait === 'run');
        }
        if (this.movement.gait === 'run' || this.surface === 'sand') {
          this.spawnDustBurst(this.movement.gait === 'run' ? 2 : 1, 0.75);
        }
      },
      'none',
      0,
      combat,
    );

    if (this.glbCtrl) {
      this.glbCtrl.root.position.y = this.movement.hopOffset;
      let animState: CanonicalAnimState = 'idle';
      if (this.health <= 0) {
        animState = 'ko';
      } else if (inVehicle) {
        animState = 'drive';
      } else if (!this.movement.grounded) {
        animState = 'jump';
      } else if (combat?.reloading) {
        animState = 'interact';
      } else if (combat?.aiming && this.movement.speed < 0.4) {
        animState = 'aim';
      } else if (this.movement.gait === 'run') {
        animState = 'run';
      } else if (this.movement.gait === 'walk') {
        animState = 'walk';
      }
      const isAiming = Boolean(combat?.aiming && !inVehicle && this.health > 0);
      this.glbCtrl.setAimPose(isAiming);
      this.glbCtrl.setState(
        animState,
        this.movement.speed,
        combat?.aiming ? 'alert' : this.health <= 0 ? 'surprised' : 'neutral',
      );
      this.glbCtrl.update(dt, this.simElapsed);

      // Keep weapon rig firmly in the protagonist's right hand (hip carry vs shoulder aim)
      const hopY = this.movement.hopOffset;
      const targetX = isAiming ? -0.22 : -0.31;
      const targetY = (isAiming ? 1.32 : 0.96) + hopY;
      const targetZ = isAiming ? 0.5 : 0.16;
      const targetPitch = isAiming ? 0 : 0.32;
      const blend = Math.min(1, dt * 14);
      this.weaponRig.holder.visible = !inVehicle && this.health > 0;
      this.weaponRig.holder.position.x += (targetX - this.weaponRig.holder.position.x) * blend;
      this.weaponRig.holder.position.y += (targetY - this.weaponRig.holder.position.y) * blend;
      this.weaponRig.holder.position.z += (targetZ - this.weaponRig.holder.position.z) * blend;
      this.weaponRig.holder.rotation.x += (targetPitch - this.weaponRig.holder.rotation.x) * blend;
      this.weaponRig.holder.rotation.y = 0;
      this.weaponRig.holder.rotation.z = 0;
    }

    this.updateDust(dt);
  }

  private spawnDustBurst(count: number, scaleMult: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.dustPool[this.dustCursor];
      this.dustCursor = (this.dustCursor + 1) % DUST_POOL_SIZE;
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.4 + Math.random() * 1.1;
      p.active = true;
      p.age = 0;
      p.life = 0.28 + Math.random() * 0.2;
      p.x = this.x + Math.cos(angle) * 0.16;
      p.y = this.y + 0.1;
      p.z = this.z + Math.sin(angle) * 0.16;
      p.vx = Math.cos(angle) * spd;
      p.vy = 0.65 + Math.random() * 0.65;
      p.vz = Math.sin(angle) * spd;
      p.scale = (0.55 + Math.random() * 0.5) * scaleMult;
    }
  }

  private updateDust(dt: number): void {
    let dirty = false;
    for (let i = 0; i < DUST_POOL_SIZE; i++) {
      const p = this.dustPool[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.dustMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const t = p.age / p.life;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy *= 0.92;
      const s = p.scale * (1 - t);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(s);
      _dummy.rotation.set(t * 2, t * 3, 0);
      _dummy.updateMatrix();
      this.dustMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (dirty) {
      this.dustMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public syncTransform(): void {
    this.rig.root.position.set(this.x, this.y, this.z);
    this.rig.root.rotation.y = this.movement.facingYaw;
  }
}
