import type { MovementGait } from '../core/types';

export interface MovementConfig {
  walkSpeed: number;
  runSpeed: number;
  groundAccel: number;
  groundDecel: number;
  turnSpeed: number;
  staminaDrainRate: number;
  staminaRegenRate: number;
  staminaRegenDelay: number;
  staminaRecoverThreshold: number;
  hopVelocity: number;
  gravity: number;
  jumpBufferSeconds: number;
  coyoteSeconds: number;
}

export const DEFAULT_MOVEMENT_CONFIG: MovementConfig = {
  walkSpeed: 4.8,
  runSpeed: 8.6,
  groundAccel: 28,
  groundDecel: 32,
  turnSpeed: 13.5,
  staminaDrainRate: 26,
  staminaRegenRate: 20,
  staminaRegenDelay: 0.75,
  staminaRecoverThreshold: 22,
  hopVelocity: 5.6,
  gravity: 19.5,
  jumpBufferSeconds: 0.12,
  coyoteSeconds: 0.09,
};

export interface MovementState {
  vx: number;
  vz: number;
  vy: number;
  hopOffset: number;
  facingYaw: number;
  stamina: number;
  exhausted: boolean;
  staminaDelayTimer: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  gait: MovementGait;
  speed: number;
  didHop: boolean;
  didLand: boolean;
}

export function createMovementState(facingYaw = Math.PI): MovementState {
  return {
    vx: 0,
    vz: 0,
    vy: 0,
    hopOffset: 0,
    facingYaw,
    stamina: 100,
    exhausted: false,
    staminaDelayTimer: 0,
    grounded: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    gait: 'idle',
    speed: 0,
    didHop: false,
    didLand: false,
  };
}

export function shortestAngleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export interface MovementInput {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  hopPressed: boolean;
  cameraYaw: number;
}

/**
 * Pure kinematic locomotion step for on-foot characters.
 * Rotates input relative to `cameraYaw`, normalizes diagonals, manages sprint
 * stamina + exhaustion hysteresis, and integrates a snappy grounded hop.
 */
export function stepMovement(
  state: MovementState,
  input: MovementInput,
  dt: number,
  cfg: MovementConfig = DEFAULT_MOVEMENT_CONFIG,
): void {
  state.didHop = false;
  state.didLand = false;

  // Normalize raw input so diagonal speed equals cardinal speed.
  let ix = input.moveX;
  let iz = input.moveZ;
  const inputLenSq = ix * ix + iz * iz;
  const hasInput = inputLenSq > 1e-4;
  if (inputLenSq > 1) {
    const inv = 1 / Math.sqrt(inputLenSq);
    ix *= inv;
    iz *= inv;
  }

  // Rotate input by camera yaw (cameraYaw = 0 means -Z is "up/forward", +X is "right").
  const cos = Math.cos(input.cameraYaw);
  const sin = Math.sin(input.cameraYaw);
  const wishX = ix * cos + iz * sin;
  const wishZ = -ix * sin + iz * cos;

  // Sprint & stamina handling.
  const wantsSprint = input.sprint && hasInput && !state.exhausted && state.stamina > 0;
  if (wantsSprint) {
    state.stamina = Math.max(0, state.stamina - cfg.staminaDrainRate * dt);
    state.staminaDelayTimer = cfg.staminaRegenDelay;
    if (state.stamina <= 0.01) {
      state.stamina = 0;
      state.exhausted = true;
    }
  } else {
    if (state.staminaDelayTimer > 0) {
      state.staminaDelayTimer = Math.max(0, state.staminaDelayTimer - dt);
    } else if (state.stamina < 100) {
      state.stamina = Math.min(100, state.stamina + cfg.staminaRegenRate * dt);
    }
    if (state.exhausted && state.stamina >= cfg.staminaRecoverThreshold) {
      state.exhausted = false;
    }
  }

  const maxSpeed = wantsSprint ? cfg.runSpeed : cfg.walkSpeed;
  const targetVx = wishX * maxSpeed;
  const targetVz = wishZ * maxSpeed;

  const rate = hasInput ? cfg.groundAccel : cfg.groundDecel;
  const blend = 1 - Math.exp(-rate * dt);
  state.vx += (targetVx - state.vx) * blend;
  state.vz += (targetVz - state.vz) * blend;

  const speedSq = state.vx * state.vx + state.vz * state.vz;
  if (speedSq < 0.0025 && !hasInput) {
    state.vx = 0;
    state.vz = 0;
    state.speed = 0;
  } else {
    state.speed = Math.sqrt(speedSq);
  }

  // Smooth facing orientation toward movement direction.
  if (hasInput) {
    const targetYaw = Math.atan2(wishX, wishZ);
    const delta = shortestAngleDelta(state.facingYaw, targetYaw);
    const turnBlend = 1 - Math.exp(-cfg.turnSpeed * dt);
    state.facingYaw += delta * turnBlend;
  }

  // Buffered & coyote-timed hop.
  if (input.hopPressed) {
    state.jumpBufferTimer = cfg.jumpBufferSeconds;
  } else if (state.jumpBufferTimer > 0) {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  if (state.grounded) {
    state.coyoteTimer = cfg.coyoteSeconds;
  } else if (state.coyoteTimer > 0) {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.vy = cfg.hopVelocity;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    state.didHop = true;
  }

  if (!state.grounded) {
    state.vy -= cfg.gravity * dt;
    state.hopOffset += state.vy * dt;
    if (state.hopOffset <= 0) {
      state.hopOffset = 0;
      state.vy = 0;
      state.grounded = true;
      state.didLand = true;
    }
  }

  if (!state.grounded) {
    state.gait = 'air';
  } else if (state.speed < 0.25) {
    state.gait = 'idle';
  } else if (wantsSprint || state.speed > cfg.walkSpeed + 1.1) {
    state.gait = 'run';
  } else {
    state.gait = 'walk';
  }
}
