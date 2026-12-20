import type { VehicleArchetype } from '../core/types';

export interface VehicleHandlingSpec {
  name: string;
  maxSpeed: number; // m/s (~22 m/s = 79 km/h)
  reverseSpeed: number;
  accel: number;
  brakeDecel: number;
  drag: number;
  turnRate: number; // rad/s at optimal speed
  grip: number;
}

export const VEHICLE_HANDLING: Record<VehicleArchetype, VehicleHandlingSpec> = {
  popular: {
    name: 'Compacto Carioca',
    maxSpeed: 21,
    reverseSpeed: 7.5,
    accel: 11.5,
    brakeDecel: 20,
    drag: 2.2,
    turnRate: 2.35,
    grip: 7.5,
  },
  taxi: {
    name: 'Táxi Amarelinho',
    maxSpeed: 23,
    reverseSpeed: 8.0,
    accel: 12.8,
    brakeDecel: 21,
    drag: 2.1,
    turnRate: 2.25,
    grip: 7.8,
  },
  sedan: {
    name: 'Sedã Atlântida',
    maxSpeed: 24,
    reverseSpeed: 8.2,
    accel: 13.0,
    brakeDecel: 22,
    drag: 2.0,
    turnRate: 2.15,
    grip: 8.2,
  },
  van: {
    name: 'Kombi do Bairro',
    maxSpeed: 17.5,
    reverseSpeed: 6.5,
    accel: 8.5,
    brakeDecel: 16,
    drag: 2.5,
    turnRate: 1.85,
    grip: 6.4,
  },
  pickup: {
    name: 'Picape Cais',
    maxSpeed: 20.5,
    reverseSpeed: 7.2,
    accel: 10.5,
    brakeDecel: 18,
    drag: 2.3,
    turnRate: 1.98,
    grip: 7.0,
  },
  sports: {
    name: 'Bólido Carioca GT',
    maxSpeed: 31,
    reverseSpeed: 9.5,
    accel: 19.5,
    brakeDecel: 26,
    drag: 1.9,
    turnRate: 2.55,
    grip: 8.6,
  },
  moto: {
    name: 'Zunidinho 250',
    maxSpeed: 27.5,
    reverseSpeed: 5.0,
    accel: 18.0,
    brakeDecel: 23,
    drag: 2.1,
    turnRate: 3.1,
    grip: 9.0,
  },
  police: {
    name: 'Viatura PMVR',
    maxSpeed: 26.5,
    reverseSpeed: 8.5,
    accel: 16.0,
    brakeDecel: 24,
    drag: 2.0,
    turnRate: 2.4,
    grip: 8.4,
  },
};

export interface DrivingInput {
  throttle: number; // +1 forward, -1 brake/reverse
  steer: number; // +1 right (D), -1 left (A)
  handbrake: boolean;
}

export interface DrivingState {
  x: number;
  z: number;
  yaw: number; // +Z = 0, atan2(dx, dz)
  speed: number; // signed forward speed (m/s)
  steerAngle: number;
  braking: boolean;
  /** Optional lateral slip velocity (m/s along vehicle local right axis) for realistic drift feel. */
  latSpeed?: number;
  /** Optional angular yaw velocity (rad/s) for smooth weight transfer and crash spin torque. */
  yawRate?: number;
}

/**
 * Returns tire-to-ground friction multiplier for each world surface type.
 */
export function surfaceGripMultiplier(surface?: string): number {
  switch (surface) {
    case 'sand':
      return 0.56;
    case 'dirt':
    case 'grass':
      return 0.72;
    case 'cobble':
    case 'sidewalk':
      return 0.88;
    default:
      return 1.0;
  }
}

/**
 * Realistic arcade-sim vehicle physics featuring longitudinal traction,
 * lateral tire slip / drift momentum, surface-dependent grip, handbrake
 * oversteer kick, and damped yaw inertia.
 */
export function stepDrivingPhysics(
  state: DrivingState,
  input: DrivingInput,
  archetype: VehicleArchetype,
  dt: number,
  surfaceGrip = 1.0,
): void {
  const spec = VEHICLE_HANDLING[archetype];
  const fwd = input.throttle;
  const grip = Math.max(0.45, Math.min(1.15, surfaceGrip));
  const accelEff = spec.accel * (0.72 + 0.28 * grip);
  const brakeEff = spec.brakeDecel * (0.65 + 0.35 * grip);
  const maxSpeedEff = spec.maxSpeed * (0.78 + 0.22 * grip);

  let lat = state.latSpeed ?? 0;
  let yawRate = state.yawRate ?? 0;

  if (fwd > 0.05) {
    if (state.speed < -0.5) {
      state.speed += brakeEff * dt;
      state.braking = true;
    } else {
      // Smooth torque curve tapers acceleration slightly as speed approaches top speed
      const speedRatio = Math.max(0, state.speed / maxSpeedEff);
      const torqueScale = Math.max(0.28, 1 - speedRatio * 0.52);
      state.speed = Math.min(maxSpeedEff, state.speed + accelEff * fwd * torqueScale * dt);
      state.braking = false;
    }
  } else if (fwd < -0.05) {
    if (state.speed > 0.5) {
      state.speed -= brakeEff * dt;
      state.braking = true;
    } else {
      state.speed = Math.max(-spec.reverseSpeed, state.speed + accelEff * 0.65 * fwd * dt);
      state.braking = false;
    }
  } else {
    state.braking = false;
    const rollingDrag = spec.drag * (1 + (1 - grip) * 0.55) * (1 + Math.abs(state.speed) * 0.08);
    if (Math.abs(state.speed) <= rollingDrag * dt) state.speed = 0;
    else state.speed -= Math.sign(state.speed) * rollingDrag * dt;
  }

  if (input.handbrake) {
    state.braking = true;
    const hbDecel = brakeEff * (0.88 + 0.16 * grip);
    if (Math.abs(state.speed) <= hbDecel * dt) state.speed = 0;
    else state.speed -= Math.sign(state.speed) * hbDecel * dt;
  }

  const targetSteer = -input.steer; // right turn subtracts yaw in right-hand atan2(dx, dz)
  const steerSpeed = input.handbrake ? 13 : 9.5;
  state.steerAngle += (targetSteer - state.steerAngle) * Math.min(1, dt * steerSpeed);

  // Target yaw angular velocity depends on forward speed, steering angle, and handbrake drift
  const speedAbs = Math.abs(state.speed);
  let targetYawRate = 0;
  if (speedAbs > 0.2) {
    const speedFactor = Math.min(1, speedAbs / 4.2);
    const highSpeedDamp = 1 - Math.min(0.42, speedAbs / (spec.maxSpeed * 1.7));
    const dirSign = state.speed >= 0 ? 1 : -1;
    const driftBoost = input.handbrake ? 1.56 : 1.0;
    targetYawRate = state.steerAngle * spec.turnRate * speedFactor * highSpeedDamp * dirSign * driftBoost;
  }

  // Smooth rotational inertia & weight transfer (slower recovery while drifting / on sand)
  const yawResponse = input.handbrake ? 5.2 : 8.5 * grip;
  yawRate += (targetYawRate - yawRate) * Math.min(1, dt * yawResponse);
  state.yaw += yawRate * dt;

  // Transfer part of cornering momentum into lateral tire slip (drift!)
  const prevFwd = state.speed;
  const centrifugal = -prevFwd * yawRate * (input.handbrake ? 0.58 : 0.24);
  lat += centrifugal * dt * (1.28 - 0.35 * grip);

  // Tire lateral friction damps sideways sliding back toward aligned travel
  const latGrip = spec.grip * grip * (input.handbrake ? 0.28 : 1.0);
  lat *= Math.exp(-latGrip * dt);
  if (Math.abs(lat) < 0.02) lat = 0;

  // Slight scrub loss during hard sideways slides
  if (Math.abs(lat) > 1.2) {
    state.speed *= Math.max(0.88, 1 - Math.abs(lat) * 0.018 * dt);
  }

  // Integrate world velocity from forward + lateral basis vectors
  const sinY = Math.sin(state.yaw);
  const cosY = Math.cos(state.yaw);
  state.x += (sinY * state.speed + cosY * lat) * dt;
  state.z += (cosY * state.speed - sinY * lat) * dt;

  state.latSpeed = lat;
  state.yawRate = yawRate;
}

export function speedToKmh(speedMetersPerSec: number): number {
  return Math.round(Math.abs(speedMetersPerSec) * 3.6);
}

export interface StoredVehicleEntry {
  id: string;
  name: string;
  archetype: VehicleArchetype;
  color: string;
  plate: string;
}

export const MAX_GARAGE_SLOTS = 4;

export function addVehicleToGarage(
  garage: StoredVehicleEntry[],
  entry: StoredVehicleEntry,
  maxSlots: number = MAX_GARAGE_SLOTS,
): { ok: boolean; replaced: boolean } {
  const existingIdx = garage.findIndex((g) => g.id === entry.id);
  if (existingIdx >= 0) {
    garage[existingIdx] = entry;
    return { ok: true, replaced: true };
  }
  if (garage.length >= maxSlots) {
    return { ok: false, replaced: false };
  }
  garage.push(entry);
  return { ok: true, replaced: false };
}
