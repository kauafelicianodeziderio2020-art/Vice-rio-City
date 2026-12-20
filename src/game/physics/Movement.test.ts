import test from 'node:test';
import assert from 'node:assert/strict';
import { createMovementState, DEFAULT_MOVEMENT_CONFIG, stepMovement } from './Movement';

test('stepMovement normalizes diagonal input to match cardinal walk speed', () => {
  const cardinal = createMovementState();
  const diagonal = createMovementState();

  for (let i = 0; i < 60; i++) {
    stepMovement(cardinal, { moveX: 1, moveZ: 0, sprint: false, hopPressed: false, cameraYaw: 0 }, 1 / 60);
    stepMovement(diagonal, { moveX: 1, moveZ: -1, sprint: false, hopPressed: false, cameraYaw: 0 }, 1 / 60);
  }

  assert.ok(Math.abs(cardinal.speed - DEFAULT_MOVEMENT_CONFIG.walkSpeed) < 0.05);
  assert.ok(Math.abs(diagonal.speed - DEFAULT_MOVEMENT_CONFIG.walkSpeed) < 0.05);
  assert.equal(cardinal.gait, 'walk');
});

test('stepMovement drains stamina when sprinting and enforces exhaustion recovery', () => {
  const state = createMovementState();
  state.stamina = 10;

  for (let i = 0; i < 60; i++) {
    stepMovement(state, { moveX: 0, moveZ: -1, sprint: true, hopPressed: false, cameraYaw: 0 }, 1 / 60);
  }

  assert.equal(state.exhausted, true);
  assert.ok(state.stamina < DEFAULT_MOVEMENT_CONFIG.staminaRecoverThreshold);

  // Stop holding sprint and let delay + regen run.
  for (let i = 0; i < 180; i++) {
    stepMovement(state, { moveX: 0, moveZ: 0, sprint: false, hopPressed: false, cameraYaw: 0 }, 1 / 60);
  }

  assert.equal(state.exhausted, false);
  assert.ok(state.stamina > 25);
});

test('stepMovement executes buffered hop and returns smoothly to ground', () => {
  const state = createMovementState();
  stepMovement(state, { moveX: 0, moveZ: 0, sprint: false, hopPressed: true, cameraYaw: 0 }, 1 / 60);
  assert.equal(state.didHop, true);
  assert.equal(state.grounded, false);
  assert.ok(state.hopOffset > 0);
  assert.equal(state.gait, 'air');

  let landed = false;
  for (let i = 0; i < 120; i++) {
    stepMovement(state, { moveX: 0, moveZ: 0, sprint: false, hopPressed: false, cameraYaw: 0 }, 1 / 60);
    if (state.didLand) landed = true;
  }
  assert.equal(landed, true);
  assert.equal(state.grounded, true);
  assert.equal(state.hopOffset, 0);
});
