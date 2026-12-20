import * as THREE from 'three';
import type { MovementGait } from '../core/types';
import { CharacterAnimator } from '../entities/CharacterAnimator';
import { buildCharacter, CHARACTER_PRESETS, type CharacterRig } from '../entities/CharacterBuilder';
import { assignPoliceModel, type CanonicalAnimState } from '../entities/CharacterModelCatalog';
import type { CharacterModelLibrary, GlbCharacterController } from '../entities/CharacterModelLibrary';
import { CollisionSystem, type CollisionResolution } from '../physics/CollisionSystem';
import { shortestAngleDelta } from '../physics/Movement';
import type { MaterialLibrary } from '../rendering/MaterialLibrary';
import { groundHeightAt } from '../world/Terrain';
import {
  canOfficerFire,
  computeTacticalSlot,
  evaluatePoliceState,
  maxOfficersForWanted,
  officerDamagePerHit,
  officerFireInterval,
  shouldOfficerDisembark,
  type PoliceOfficerState,
} from './PoliceDispatch';

export interface ActivePoliceOfficer {
  id: string;
  cruiserId: string;
  rig: CharacterRig;
  animator: CharacterAnimator;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  hp: number;
  maxHp: number;
  state: PoliceOfficerState;
  disembarkT: number;
  fireCooldown: number;
  underFireCooldown: number;
  koTimer: number;
  originX: number;
  originZ: number;
  side: -1 | 1;
  glb?: GlbCharacterController;
  cancelGlb?: () => void;
  stuckTimer: number;
  removed: boolean;
}

export interface PoliceOfficerCombatCandidate {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

export interface PoliceShotEvent {
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  hitPlayer: boolean;
  damage: number;
}

const _colOut: CollisionResolution = { x: 0, z: 0, collided: false, hitX: false, hitZ: false };

/**
 * Active Phase 6 Police Manager:
 * - Monitors approaching PMVR cruisers and physically disembarks uniformed officers
 * - Officers draw weapons, pursue, flank around the player, fire tracers with LOS checks
 * - Officers react to being hit/downed and withdraw cleanly when wanted level clears
 */
export class PoliceManager {
  public readonly group = new THREE.Group();
  private readonly lib: MaterialLibrary;
  private readonly modelLib?: CharacterModelLibrary;
  private readonly officers: ActivePoliceOfficer[] = [];
  private readonly disembarkedCruisers = new Set<string>();
  private spawnCounter = 0;
  private elapsed = 0;

  constructor(lib: MaterialLibrary, scene: THREE.Scene, modelLib?: CharacterModelLibrary) {
    this.lib = lib;
    this.modelLib = modelLib;
    this.group.name = 'active-police-officers';
    scene.add(this.group);
  }

  public getActiveCount(): number {
    let n = 0;
    for (let i = 0; i < this.officers.length; i++) {
      if (this.officers[i].state !== 'down') n++;
    }
    return n;
  }

  public getCombatCandidates(): PoliceOfficerCombatCandidate[] {
    const out: PoliceOfficerCombatCandidate[] = [];
    for (let i = 0; i < this.officers.length; i++) {
      const o = this.officers[i];
      if (o.state === 'down') continue;
      out.push({
        id: o.id,
        x: o.x,
        y: o.y,
        z: o.z,
        radius: 0.48,
        height: 1.82,
      });
    }
    return out;
  }

  public getMarkerPositions(): { x: number; z: number }[] {
    const out: { x: number; z: number }[] = [];
    for (let i = 0; i < this.officers.length; i++) {
      if (this.officers[i].state !== 'down') {
        out.push({ x: this.officers[i].x, z: this.officers[i].z });
      }
    }
    return out;
  }

  public hasLineOfSight(
    playerX: number,
    playerZ: number,
    collisions: CollisionSystem,
    range = 40,
  ): boolean {
    const rSq = range * range;
    for (let i = 0; i < this.officers.length; i++) {
      const o = this.officers[i];
      if (o.state === 'down' || o.state === 'return_cruiser') continue;
      const dx = playerX - o.x;
      const dz = playerZ - o.z;
      if (dx * dx + dz * dz > rSq) continue;
      if (!collisions.raycastSegment2D(o.x, o.z, playerX, playerZ).hit) return true;
    }
    return false;
  }

  public applyDamage(id: string, amount: number): { killed: boolean; x: number; z: number } {
    for (let i = 0; i < this.officers.length; i++) {
      const o = this.officers[i];
      if (o.id !== id || o.state === 'down') continue;
      o.hp = Math.max(0, o.hp - amount);
      o.underFireCooldown = 1.4;
      if (o.hp <= 0) {
        o.state = 'down';
        o.koTimer = 10;
        return { killed: true, x: o.x, z: o.z };
      }
      return { killed: false, x: o.x, z: o.z };
    }
    return { killed: false, x: 0, z: 0 };
  }

  private removeOfficerAt(index: number): void {
    const o = this.officers[index];
    if (!o) return;
    o.removed = true;
    o.cancelGlb?.();
    o.cancelGlb = undefined;
    o.glb?.dispose();
    o.glb = undefined;
    this.group.remove(o.rig.root);
    this.officers.splice(index, 1);
  }

  public clearAll(): void {
    for (let i = this.officers.length - 1; i >= 0; i--) {
      this.removeOfficerAt(i);
    }
    this.disembarkedCruisers.clear();
  }

  private spawnOfficerPairFromCruiser(
    cruiser: { id: string; x: number; y: number; z: number; yaw: number },
    countToSpawn: number,
  ): void {
    const rightX = Math.cos(cruiser.yaw);
    const rightZ = -Math.sin(cruiser.yaw);
    const baseCfg = CHARACTER_PRESETS.policial;

    for (let s = 0; s < countToSpawn; s++) {
      this.spawnCounter++;
      const side: -1 | 1 = s % 2 === 0 ? -1 : 1;
      const ox = cruiser.x + rightX * (1.75 * side);
      const oz = cruiser.z + rightZ * (1.75 * side);
      const skinPalette = ['#c68a5e', '#9c6340', '#d4a17a', '#6d452c'];
      const rig = buildCharacter(
        {
          ...baseCfg,
          id: `pmvr-unit-${this.spawnCounter}`,
          displayName: `PMVR Unidade ${this.spawnCounter}`,
          skinColor: skinPalette[this.spawnCounter % skinPalette.length],
          hairStyle: s === 0 ? 'short' : 'fade',
          accessories: ['cap', 'badge'],
        },
        this.lib,
      );
      // Small visible sidearm block attached to right hand for clear silhouette
      const gunMat = this.lib.standard('#1e2228', 0.45, 0.72);
      const gun = new THREE.Mesh(this.lib.box(0.08, 0.14, 0.34), gunMat);
      gun.position.set(0, -0.5, 0.18);
      rig.rightArmPivot.add(gun);

      const oy = Math.max(0.02, groundHeightAt(ox, oz));
      rig.root.position.set(ox, oy, oz);
      rig.root.rotation.y = cruiser.yaw;
      this.group.add(rig.root);

      const animator = new CharacterAnimator(rig, this.spawnCounter * 0.7);
      animator.setVehiclePose('exitVehicle', 0);

      const officer: ActivePoliceOfficer = {
        id: `officer-${this.spawnCounter}`,
        cruiserId: cruiser.id,
        rig,
        animator,
        x: ox,
        y: oy,
        z: oz,
        yaw: cruiser.yaw,
        speed: 0,
        hp: 90,
        maxHp: 90,
        state: 'disembarking',
        disembarkT: 0,
        fireCooldown: 0.75 + s * 0.35,
        underFireCooldown: 0,
        koTimer: 0,
        originX: ox,
        originZ: oz,
        side,
        stuckTimer: 0,
        removed: false,
      };

      if (this.modelLib) {
        const assignment = assignPoliceModel(this.spawnCounter - 1);
        officer.cancelGlb = this.modelLib.requestInstance(
          assignment,
          (ctrl) => {
            if (officer.removed) {
              ctrl.dispose();
              return;
            }
            officer.glb?.dispose();
            officer.glb = ctrl;
            rig.bodyPivot.visible = false;
            rig.root.add(ctrl.root);
            ctrl.setState('idle', 0, 'alert', true);
          },
          true,
        );
      }

      this.officers.push(officer);
    }
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    wantedStars: number,
    cruisers: readonly { id: string; x: number; y: number; z: number; yaw: number; speed: number }[],
    collisions: CollisionSystem,
    onOfficerShot?: (shot: PoliceShotEvent) => void,
    onCruiserDisembark?: (cruiserId: string) => void,
    onWantedCleared?: () => void,
  ): void {
    this.elapsed += dt;
    const cap = maxOfficersForWanted(wantedStars);

    // 1. Disembark officers from cruisers that slowed down near the target
    if (wantedStars > 0 && this.getActiveCount() < cap) {
      for (let i = 0; i < cruisers.length; i++) {
        if (this.getActiveCount() >= cap) break;
        const c = cruisers[i];
        const dist = Math.hypot(playerX - c.x, playerZ - c.z);
        const already = this.disembarkedCruisers.has(c.id);
        if (shouldOfficerDisembark(dist, c.speed, wantedStars, already)) {
          this.disembarkedCruisers.add(c.id);
          const room = Math.min(2, cap - this.getActiveCount());
          this.spawnOfficerPairFromCruiser(c, room);
          onCruiserDisembark?.(c.id);
        }
      }
      // Guarantee active ground response for wanted >= 2 even if player is off-road on foot
      if (wantedStars >= 2 && this.getActiveCount() === 0 && cruisers.length === 0) {
        const angle = (this.spawnCounter + 1) * 1.3;
        const sx = playerX + Math.sin(angle) * 28;
        const sz = playerZ + Math.cos(angle) * 28;
        this.spawnOfficerPairFromCruiser({ id: `foot-backup-${this.spawnCounter}`, x: sx, y: 0, z: sz, yaw: angle + Math.PI }, Math.min(2, cap));
      }
    }

    if (wantedStars === 0 && this.disembarkedCruisers.size > 0) {
      this.disembarkedCruisers.clear();
      onWantedCleared?.();
    }

    // 2. Step each active officer
    const aliveList = this.officers.filter((o) => o.state !== 'down');
    for (let i = this.officers.length - 1; i >= 0; i--) {
      const o = this.officers[i];

      if (o.state === 'down') {
        o.koTimer -= dt;
        if (o.glb) {
          o.glb.setState('ko', 0, 'surprised');
          o.glb.update(dt, this.elapsed);
        } else {
          o.animator.update(dt, 0, 'idle', 0, undefined, 'ko');
        }
        if (o.koTimer <= 0) {
          this.removeOfficerAt(i);
        }
        continue;
      }

      if (o.fireCooldown > 0) o.fireCooldown = Math.max(0, o.fireCooldown - dt);
      if (o.underFireCooldown > 0) o.underFireCooldown = Math.max(0, o.underFireCooldown - dt);

      const dx = playerX - o.x;
      const dz = playerZ - o.z;
      const dist = Math.hypot(dx, dz);
      const hasLos = dist <= 40 && !collisions.raycastSegment2D(o.x, o.z, playerX, playerZ).hit;

      if (o.state === 'disembarking') {
        o.disembarkT = Math.min(1, o.disembarkT + dt * 1.65);
        o.animator.setVehiclePose('exitVehicle', o.disembarkT);
        if (o.disembarkT >= 1) {
          o.animator.setVehiclePose(null, 0);
        }
      }

      o.state = evaluatePoliceState({
        current: o.state,
        disembarkT: o.disembarkT,
        hp: o.hp,
        wantedStars,
        distToPlayer: dist,
        hasLos,
        underFireCooldown: o.underFireCooldown,
      });

      let targetSpeed = 0;
      let moveX = o.x;
      let moveZ = o.z;
      let pose: 'none' | 'aiming' = 'none';

      if (o.state === 'return_cruiser') {
        const rx = o.originX - o.x;
        const rz = o.originZ - o.z;
        const rDist = Math.hypot(rx, rz);
        if (rDist < 2.2 || dist > 68) {
          this.removeOfficerAt(i);
          continue;
        }
        const yawTarget = Math.atan2(rx, rz);
        o.yaw += shortestAngleDelta(o.yaw, yawTarget) * Math.min(1, dt * 6);
        targetSpeed = 3.2;
        moveX += (rx / rDist) * targetSpeed * dt;
        moveZ += (rz / rDist) * targetSpeed * dt;
      } else if (o.state === 'pursue') {
        const idx = aliveList.indexOf(o);
        const slot = computeTacticalSlot(playerX, playerZ, idx >= 0 ? idx : i, aliveList.length, 12.2);
        const sx = slot.x - o.x;
        const sz = slot.z - o.z;
        const sDist = Math.hypot(sx, sz);
        const yawTarget = Math.atan2(dx, dz);
        o.yaw += shortestAngleDelta(o.yaw, yawTarget) * Math.min(1, dt * 8);
        if (sDist > 0.6) {
          targetSpeed = dist > 18 ? 4.9 : 3.6;
          // Actively sidestep around cover/corners when LOS is blocked
          const inv = 1 / Math.max(0.01, dist);
          const strafeW = hasLos ? 0 : 0.68;
          const dirX = sx / sDist + (-dz * inv) * o.side * strafeW;
          const dirZ = sz / sDist + (dx * inv) * o.side * strafeW;
          const dLen = Math.max(0.01, Math.hypot(dirX, dirZ));
          moveX += (dirX / dLen) * targetSpeed * dt;
          moveZ += (dirZ / dLen) * targetSpeed * dt;
        }
        if (hasLos && dist < 28) pose = 'aiming';
      } else if (o.state === 'flank') {
        const yawTarget = Math.atan2(dx, dz);
        o.yaw += shortestAngleDelta(o.yaw, yawTarget) * Math.min(1, dt * 10);
        const perpX = (-dz / Math.max(0.01, dist)) * o.side;
        const perpZ = (dx / Math.max(0.01, dist)) * o.side;
        // Slightly close distance if too far, otherwise strafe wide to outflank player
        const radBias = dist > 16 ? 0.3 : dist < 7 ? -0.35 : 0;
        const dirX = perpX + (dx / Math.max(0.01, dist)) * radBias;
        const dirZ = perpZ + (dz / Math.max(0.01, dist)) * radBias;
        const dLen = Math.max(0.01, Math.hypot(dirX, dirZ));
        targetSpeed = 3.7;
        moveX += (dirX / dLen) * targetSpeed * dt;
        moveZ += (dirZ / dLen) * targetSpeed * dt;
        pose = 'aiming';
      } else if (o.state === 'aim_fire') {
        const yawTarget = Math.atan2(dx, dz);
        o.yaw += shortestAngleDelta(o.yaw, yawTarget) * Math.min(1, dt * 11);
        targetSpeed = 0;
        pose = 'aiming';
      }

      if (targetSpeed > 0.1) {
        const prevX = o.x;
        const prevZ = o.z;
        collisions.resolveCircle(moveX, moveZ, 0.44, _colOut, 2);
        o.x = _colOut.x;
        o.z = _colOut.z;
        const moved = Math.hypot(o.x - prevX, o.z - prevZ);
        if (targetSpeed > 0.5 && moved < 0.015 * Math.max(0.25, dt * 60)) {
          o.stuckTimer += dt;
          if (o.stuckTimer > 0.65) {
            o.stuckTimer = 0;
            o.side = o.side === 1 ? -1 : 1;
            const inv = 1 / Math.max(0.01, dist);
            const nudgeX = o.x + (-dz * inv) * o.side * 1.1;
            const nudgeZ = o.z + (dx * inv) * o.side * 1.1;
            collisions.resolveCircle(nudgeX, nudgeZ, 0.44, _colOut, 2);
            o.x = _colOut.x;
            o.z = _colOut.z;
          }
        } else {
          o.stuckTimer = 0;
        }
      } else {
        o.stuckTimer = 0;
      }
      o.y = Math.max(0.02, groundHeightAt(o.x, o.z));
      o.speed += (targetSpeed - o.speed) * Math.min(1, dt * 10);

      o.rig.root.position.set(o.x, o.y, o.z);
      o.rig.root.rotation.y = o.yaw;

      // Clean out officers stranded way too far behind fast player vehicles
      if (dist > 95 && wantedStars > 0) {
        this.removeOfficerAt(i);
        continue;
      }

      if (o.glb) {
        const animState: CanonicalAnimState =
          pose === 'aiming'
            ? o.fireCooldown < 0.25 && hasLos
              ? 'combat'
              : 'threaten'
            : o.speed > 4.0
              ? 'run'
              : o.speed > 0.35
                ? 'walk'
                : 'idle';
        o.glb.setState(animState, o.speed, pose === 'aiming' ? 'angry' : 'alert');
        o.glb.setCastShadow(dist < 42);
        o.glb.update(dt, this.elapsed);
      } else {
        const gait: MovementGait = o.speed > 4.1 ? 'run' : o.speed > 0.35 ? 'walk' : 'idle';
        o.animator.update(dt, o.speed, gait, 0, undefined, pose);
      }

      // Fire shot at player when tactical conditions pass
      if (
        canOfficerFire({
          state: o.state,
          fireCooldown: o.fireCooldown,
          hasLos,
          distToPlayer: dist,
          wantedStars,
        })
      ) {
        o.fireCooldown = officerFireInterval(wantedStars) * (0.85 + Math.random() * 0.35);
        const accuracy = Math.min(0.68, 0.24 + wantedStars * 0.08 - dist * 0.008);
        const hitPlayer = Math.random() < accuracy;
        const spread = hitPlayer ? 0.15 : 1.4;
        onOfficerShot?.({
          fromX: o.x + Math.sin(o.yaw) * 0.4,
          fromY: o.y + 1.38,
          fromZ: o.z + Math.cos(o.yaw) * 0.4,
          toX: playerX + (Math.random() - 0.5) * spread,
          toY: playerY + 1.2 + (Math.random() - 0.5) * (spread * 0.5),
          toZ: playerZ + (Math.random() - 0.5) * spread,
          hitPlayer,
          damage: hitPlayer ? officerDamagePerHit(wantedStars) : 0,
        });
      }
    }
  }
}
