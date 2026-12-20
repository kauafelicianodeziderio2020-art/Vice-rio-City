import * as THREE from 'three';
import type { MovementGait } from '../core/types';
import type { CharacterRig } from './CharacterBuilder';

export type VehiclePoseState = 'enterVehicle' | 'exitVehicle' | null;
export type NpcPoseOverride =
  | 'none'
  | 'chat'
  | 'phone'
  | 'wait'
  | 'reactHorn'
  | 'reactPlayer'
  | 'flee'
  | 'cower'
  | 'aiming'
  | 'ko';

export interface CombatPoseParams {
  aiming: boolean;
  armed: boolean;
  reloading: boolean;
  recoil: number;
}

/**
 * Procedural animator syncing walk/run cycles to actual distance traveled so
 * feet never skate, plus damped squash-and-stretch on hop takeoff/landing,
 * expressive NPC behavior poses, and Phase 3 vehicle entry/exit hooks.
 */
export class CharacterAnimator {
  private readonly rig: CharacterRig;
  private stridePhase = 0;
  private idleTime: number;
  private lastStepSign = 1;
  private squashY = 1;
  private squashXZ = 1;
  private vehiclePose: VehiclePoseState = null;
  private vehiclePoseT = 0;

  constructor(rig: CharacterRig, phaseOffset = 0) {
    this.rig = rig;
    this.idleTime = phaseOffset;
  }

  public triggerSquash(scaleXZ: number, scaleY: number): void {
    this.squashXZ = scaleXZ;
    this.squashY = scaleY;
  }

  /** Prepared animation hook for Phase 3 vehicle entry/exit transitions. */
  public setVehiclePose(pose: VehiclePoseState, progress: number): void {
    this.vehiclePose = pose;
    this.vehiclePoseT = THREE.MathUtils.clamp(progress, 0, 1);
  }

  public update(
    dt: number,
    speed: number,
    gait: MovementGait,
    hopOffset: number,
    onFootstep?: () => void,
    poseOverride: NpcPoseOverride = 'none',
    headLookYaw = 0,
    combat?: CombatPoseParams,
  ): void {
    const {
      bodyPivot,
      torsoPivot,
      headPivot,
      leftArmPivot,
      rightArmPivot,
      leftLegPivot,
      rightLegPivot,
      contactShadow,
      phoneMesh,
      baseHipY,
      config,
    } = this.rig;

    this.idleTime += dt;
    const hScale = config.proportions.heightScale;

    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);
    this.squashXZ = THREE.MathUtils.damp(this.squashXZ, 1, 14, dt);
    bodyPivot.scale.set(hScale * this.squashXZ, hScale * this.squashY, hScale * this.squashXZ);

    const shadowShrink = THREE.MathUtils.clamp(1 - hopOffset * 0.28, 0.52, 1);
    contactShadow.scale.setScalar(0.92 * shadowShrink);

    if (phoneMesh) {
      phoneMesh.visible = poseOverride === 'phone' && !this.vehiclePose;
    }

    if (poseOverride === 'ko') {
      torsoPivot.rotation.x = THREE.MathUtils.damp(torsoPivot.rotation.x, -Math.PI * 0.46, 10, dt);
      bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, 0.24, 10, dt);
      leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, -0.4, 8, dt);
      rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, 0.5, 8, dt);
      leftLegPivot.rotation.x = THREE.MathUtils.damp(leftLegPivot.rotation.x, 0.15, 8, dt);
      rightLegPivot.rotation.x = THREE.MathUtils.damp(rightLegPivot.rotation.x, -0.2, 8, dt);
      return;
    }

    if (this.vehiclePose) {
      const t = this.vehiclePose === 'enterVehicle' ? this.vehiclePoseT : 1 - this.vehiclePoseT;
      bodyPivot.position.y = baseHipY - t * 0.26;
      torsoPivot.rotation.x = t * 0.42;
      torsoPivot.rotation.y = t * 0.35;
      leftLegPivot.rotation.x = -t * 0.65;
      rightLegPivot.rotation.x = t * 0.25;
      leftArmPivot.rotation.x = -t * 0.85;
      rightArmPivot.rotation.x = -t * 0.55;
      return;
    }

    let targetLegL = 0;
    let targetLegR = 0;
    let targetArmL = 0;
    let targetArmR = 0;
    let targetArmRollL = 0.08;
    let targetArmRollR = 0.08;
    let targetTorsoPitch = 0;
    let targetTorsoYaw = 0;
    let targetHeadYaw = headLookYaw;
    let targetHeadPitch = 0;
    let bobY = 0;

    if (gait === 'air') {
      targetLegL = 0.42;
      targetLegR = -0.34;
      targetArmL = -0.58;
      targetArmR = 0.44;
      targetArmRollL = 0.26;
      targetArmRollR = 0.26;
      targetTorsoPitch = 0.14;
      bobY = 0.04;
    } else if (gait === 'walk' || gait === 'run') {
      const isRun = gait === 'run';
      const strideFreq = isRun ? 1.55 : 1.72;
      this.stridePhase += speed * dt * strideFreq;

      const sinP = Math.sin(this.stridePhase);
      const stepSign = sinP >= 0 ? 1 : -1;
      if (stepSign !== this.lastStepSign && onFootstep) {
        onFootstep();
      }
      this.lastStepSign = stepSign;

      const swingAmp = isRun ? 0.92 : 0.6;
      const armAmp = isRun ? 0.96 : 0.52;
      targetLegL = sinP * swingAmp;
      targetLegR = -sinP * swingAmp;
      targetArmL = -sinP * armAmp;
      targetArmR = sinP * armAmp;
      targetArmRollL = isRun ? 0.18 : 0.1;
      targetArmRollR = isRun ? 0.18 : 0.1;
      targetTorsoPitch = isRun ? 0.2 : 0.06;
      targetTorsoYaw = -sinP * (isRun ? 0.13 : 0.07);
      targetHeadYaw = headLookYaw - targetTorsoYaw * 0.55;
      bobY = Math.abs(Math.cos(this.stridePhase)) * (isRun ? 0.09 : 0.05);
    } else {
      const breath = Math.sin(this.idleTime * 2.2);
      bobY = breath * 0.016;
      targetArmL = Math.sin(this.idleTime * 1.4) * 0.04;
      targetArmR = -Math.sin(this.idleTime * 1.4) * 0.04;
      targetArmRollL = 0.1 + breath * 0.02;
      targetArmRollR = 0.1 + breath * 0.02;
      if (headLookYaw === 0) {
        targetHeadYaw = Math.sin(this.idleTime * 0.72) * 0.16;
      }
    }

    // Expressive NPC pose overlays
    if (poseOverride === 'phone') {
      targetArmR = -1.08 + Math.sin(this.idleTime * 3.1) * 0.04;
      targetArmRollR = -0.18;
      targetHeadPitch = 0.36;
      targetHeadYaw = 0.08;
    } else if (poseOverride === 'chat') {
      const g = Math.sin(this.idleTime * 4.2);
      targetArmR = -0.58 + g * 0.28;
      targetArmL = -0.32 - g * 0.18;
      targetArmRollR = 0.22;
      targetArmRollL = 0.18;
      targetTorsoYaw = Math.sin(this.idleTime * 1.7) * 0.1;
      targetHeadPitch = Math.sin(this.idleTime * 2.9) * 0.08;
    } else if (poseOverride === 'wait') {
      targetArmL = -0.18;
      targetArmR = -0.18;
      targetHeadYaw = Math.sin(this.idleTime * 0.95) * 0.42;
    } else if (poseOverride === 'reactHorn') {
      targetArmL = -0.78;
      targetArmR = -0.92;
      targetArmRollL = 0.46;
      targetArmRollR = 0.46;
      targetTorsoPitch = -0.08;
      bobY += Math.abs(Math.sin(this.idleTime * 11)) * 0.06;
    } else if (poseOverride === 'reactPlayer') {
      targetArmR = -0.95 + Math.sin(this.idleTime * 6.5) * 0.18;
      targetArmRollR = 0.28;
      targetHeadPitch = -0.04;
    } else if (poseOverride === 'flee') {
      const flail = Math.sin(this.idleTime * 14) * 0.35;
      targetArmL = -1.55 + flail;
      targetArmR = -1.55 - flail;
      targetArmRollL = 0.42;
      targetArmRollR = 0.42;
      targetTorsoPitch = 0.26;
    } else if (poseOverride === 'cower') {
      targetArmL = -1.85;
      targetArmR = -1.85;
      targetArmRollL = -0.25;
      targetArmRollR = -0.25;
      targetTorsoPitch = 0.55;
      bobY = -0.22;
    } else if (poseOverride === 'aiming') {
      targetArmR = -1.48;
      targetArmL = -0.92;
      targetArmRollR = 0.04;
      targetArmRollL = -0.28;
    }

    // Player / actor weapon pose overrides
    if (combat && combat.armed) {
      if (combat.reloading) {
        const w = Math.sin(this.idleTime * 11) * 0.18;
        targetArmR = -0.95 + w;
        targetArmL = -1.08 - w;
        targetArmRollR = -0.18;
        targetArmRollL = -0.35;
      } else if (combat.aiming || combat.recoil > 0.05) {
        const kick = combat.recoil * 0.28;
        targetArmR = -1.52 - kick;
        targetArmL = -0.98 - kick * 0.4;
        targetArmRollR = 0.03;
        targetArmRollL = -0.25;
        targetTorsoPitch = -kick * 0.16;
      } else {
        // Relaxed low-carry when equipped WITHOUT aiming (does NOT look stuck aiming)
        targetArmR = Math.min(-0.04, targetArmR * 0.55 - 0.08);
        targetArmRollR = 0.09;
      }
    }

    const rate = gait === 'air' ? 12 : 14;
    leftLegPivot.rotation.x = THREE.MathUtils.damp(leftLegPivot.rotation.x, targetLegL, rate, dt);
    rightLegPivot.rotation.x = THREE.MathUtils.damp(rightLegPivot.rotation.x, targetLegR, rate, dt);
    leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, targetArmL, rate, dt);
    rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, targetArmR, rate, dt);
    leftArmPivot.rotation.z = THREE.MathUtils.damp(leftArmPivot.rotation.z, -targetArmRollL, rate, dt);
    rightArmPivot.rotation.z = THREE.MathUtils.damp(rightArmPivot.rotation.z, targetArmRollR, rate, dt);
    torsoPivot.rotation.x = THREE.MathUtils.damp(torsoPivot.rotation.x, targetTorsoPitch, rate, dt);
    torsoPivot.rotation.y = THREE.MathUtils.damp(torsoPivot.rotation.y, targetTorsoYaw, rate, dt);
    headPivot.rotation.y = THREE.MathUtils.damp(headPivot.rotation.y, targetHeadYaw, 7, dt);
    headPivot.rotation.x = THREE.MathUtils.damp(headPivot.rotation.x, targetHeadPitch, 8, dt);

    const targetHipY = baseHipY + bobY + hopOffset - (1 - this.squashY) * 0.25;
    bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, targetHipY, 22, dt);
  }
}
