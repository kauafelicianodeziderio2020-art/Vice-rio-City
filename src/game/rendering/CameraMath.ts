import type { CameraMode } from '../core/types';
import { shortestAngleDelta } from '../physics/Movement';

export interface CameraProfile {
  distance: number;
  pitchDeg: number;
  targetHeight: number;
  shoulderOffset: number;
  fov: number;
  lookAheadScale: number;
  autoAlignRate: number;
}

/** Three iconic GTA-style distance presets cycled with the `C` key. Default [0] matches GTA V close follow. */
export const CAMERA_ZOOM_PRESETS: readonly number[] = [0.06, 0.34, 0.72];

export function normalizeAngle(angle: number): number {
  let a = angle % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Returns the camera yaw that sits directly behind an actor facing `facingYaw`
 * (matching Movement.ts where facingYaw = atan2(wishX, wishZ) and camera sits
 * at target + (sin(yaw), y, cos(yaw)) * dist).
 */
export function cameraYawBehind(facingYaw: number): number {
  return normalizeAngle(facingYaw + Math.PI);
}

export function cycleZoomPreset(currentZoom: number): number {
  for (let i = 0; i < CAMERA_ZOOM_PRESETS.length; i++) {
    if (CAMERA_ZOOM_PRESETS[i] > currentZoom + 0.06) {
      return CAMERA_ZOOM_PRESETS[i];
    }
  }
  return CAMERA_ZOOM_PRESETS[0];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Computes the target GTA V-style third-person framing parameters for
 * on-foot exploration, over-the-shoulder aiming, interiors, and driving.
 */
export function computeCameraProfile(
  mode: CameraMode,
  zoomNormalized: number,
  speed: number,
): CameraProfile {
  const z = clamp(zoomNormalized, 0, 1);

  if (mode === 'aiming') {
    return {
      distance: 3.15,
      pitchDeg: 7.2,
      targetHeight: 1.66,
      shoulderOffset: 0.78,
      fov: 46,
      lookAheadScale: 0.06,
      autoAlignRate: 0,
    };
  }

  if (mode === 'interior') {
    return {
      distance: lerp(3.4, 5.8, z),
      pitchDeg: lerp(15, 25, z),
      targetHeight: 1.56,
      shoulderOffset: 0.42,
      fov: 56,
      lookAheadScale: 0.1,
      autoAlignRate: 0.85,
    };
  }

  if (mode === 'driving') {
    const speedPull = clamp(speed * 0.14, 0, 3.4);
    const speedFov = clamp((speed - 6) * 0.45, 0, 9);
    return {
      distance: lerp(6.4, 15.2, z) + speedPull,
      pitchDeg: lerp(10.5, 22, z),
      targetHeight: lerp(1.75, 2.05, z),
      shoulderOffset: 0,
      fov: 57 + speedFov,
      lookAheadScale: 0.42,
      autoAlignRate: 3.8,
    };
  }

  // Default GTA V on-foot framing: close behind the protagonist with a slight
  // right-shoulder offset so the street, traffic, sidewalks & horizon dominate.
  const sprintFov = clamp((speed - 4.8) * 1.15, 0, 5.0);
  return {
    distance: lerp(4.1, 11.8, z),
    pitchDeg: lerp(8.0, 21.5, z),
    targetHeight: lerp(1.58, 1.92, z),
    shoulderOffset: lerp(0.58, 0.0, clamp(z * 1.45, 0, 1)),
    fov: 56 + sprintFov,
    lookAheadScale: 0.18,
    autoAlignRate: 1.65,
  };
}

export interface AutoAlignInput {
  currentYaw: number;
  actorFacingYaw: number;
  mode: CameraMode;
  moveX: number;
  moveZ: number;
  speed: number;
  manualCooldown: number;
  rate: number;
  dt: number;
}

/**
 * Gently guides camera yaw behind the actor's heading when steering or driving,
 * while deliberately resisting spin when walking straight backward toward the
 * camera (just like classic 3D GTA games).
 */
export function stepAutoAlignYaw(input: AutoAlignInput): number {
  if (input.mode === 'aiming' || input.manualCooldown > 0 || input.speed < 0.6) {
    return input.currentYaw;
  }

  const desiredYaw = cameraYawBehind(input.actorFacingYaw);
  const delta = shortestAngleDelta(input.currentYaw, desiredYaw);

  if (input.mode === 'onFoot' || input.mode === 'interior') {
    const walkingStraightBack = input.moveZ > 0.45 && Math.abs(input.moveX) < 0.25;
    if (walkingStraightBack || Math.abs(delta) > Math.PI * 0.82) {
      return input.currentYaw;
    }
    const steerWeight = Math.abs(input.moveX) > 0.1 ? 1.0 : 0.45;
    const blend = 1 - Math.exp(-input.rate * steerWeight * input.dt);
    return normalizeAngle(input.currentYaw + delta * blend);
  }

  // Driving mode snaps behind travel vector much more decisively.
  if (Math.abs(delta) > Math.PI * 0.88) {
    return input.currentYaw;
  }
  const blend = 1 - Math.exp(-input.rate * input.dt);
  return normalizeAngle(input.currentYaw + delta * blend);
}
