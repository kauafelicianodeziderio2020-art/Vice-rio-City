import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addVehicleToGarage,
  MAX_GARAGE_SLOTS,
  speedToKmh,
  stepDrivingPhysics,
  surfaceGripMultiplier,
  type DrivingState,
  type StoredVehicleEntry,
} from './DrivingLogic';

test('stepDrivingPhysics accelerates, turns, and converts km/h accurately', () => {
  const s: DrivingState = { x: 0, z: 0, yaw: 0, speed: 0, steerAngle: 0, braking: false };
  for (let i = 0; i < 60; i++) {
    stepDrivingPhysics(s, { throttle: 1, steer: 0, handbrake: false }, 'sports', 1 / 60);
  }
  assert.ok(s.speed > 12, 'sports car should accelerate briskly');
  assert.ok(s.z > 5, 'vehicle should move forward along +Z');
  assert.equal(speedToKmh(10), 36);
});

test('handbrake turn creates lateral drift slip and sand reduces grip versus asphalt', () => {
  const drift: DrivingState = { x: 0, z: 0, yaw: 0, speed: 20, steerAngle: 0, braking: false };
  for (let i = 0; i < 18; i++) {
    stepDrivingPhysics(drift, { throttle: 0.4, steer: 1, handbrake: true }, 'sports', 1 / 60, surfaceGripMultiplier('asphalt'));
  }
  assert.ok(Math.abs(drift.latSpeed ?? 0) > 0.4, 'handbrake turn should generate lateral slip');

  const asphalt: DrivingState = { x: 0, z: 0, yaw: 0, speed: 0, steerAngle: 0, braking: false };
  const sand: DrivingState = { x: 0, z: 0, yaw: 0, speed: 0, steerAngle: 0, braking: false };
  for (let i = 0; i < 90; i++) {
    stepDrivingPhysics(asphalt, { throttle: 1, steer: 0, handbrake: false }, 'sedan', 1 / 60, surfaceGripMultiplier('asphalt'));
    stepDrivingPhysics(sand, { throttle: 1, steer: 0, handbrake: false }, 'sedan', 1 / 60, surfaceGripMultiplier('sand'));
  }
  assert.ok(asphalt.speed > sand.speed + 1.5, 'asphalt should grip and accelerate better than sand');
});

test('addVehicleToGarage enforces 4-slot cap and deduplicates by id', () => {
  const garage: StoredVehicleEntry[] = [];
  for (let i = 0; i < MAX_GARAGE_SLOTS; i++) {
    const r = addVehicleToGarage(garage, {
      id: `v-${i}`,
      name: `Carro ${i}`,
      archetype: 'popular',
      color: '#fff',
      plate: `TST000${i}`,
    });
    assert.equal(r.ok, true);
  }
  const extra = addVehicleToGarage(garage, {
    id: 'v-99',
    name: 'Extra',
    archetype: 'sports',
    color: '#f00',
    plate: 'EXT9999',
  });
  assert.equal(extra.ok, false);
  const dup = addVehicleToGarage(garage, {
    id: 'v-1',
    name: 'Carro 1 Atualizado',
    archetype: 'sedan',
    color: '#00f',
    plate: 'TST0001',
  });
  assert.equal(dup.ok, true);
  assert.equal(dup.replaced, true);
});
