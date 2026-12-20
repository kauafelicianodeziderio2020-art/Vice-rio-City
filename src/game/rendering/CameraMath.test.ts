import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMERA_ZOOM_PRESETS,
  cameraYawBehind,
  computeCameraProfile,
  cycleZoomPreset,
  stepAutoAlignYaw,
} from './CameraMath';

test('cameraYawBehind aligns opposite to actor facing direction', () => {
  assert.ok(Math.abs(cameraYawBehind(Math.PI)) < 1e-6);
  assert.ok(Math.abs(Math.abs(cameraYawBehind(0)) - Math.PI) < 1e-6);
  assert.ok(Math.abs(cameraYawBehind(Math.PI / 2) + Math.PI / 2) < 1e-6);
});

test('cycleZoomPreset loops through the three GTA presets', () => {
  assert.deepEqual([...CAMERA_ZOOM_PRESETS], [0.06, 0.34, 0.72]);
  assert.equal(cycleZoomPreset(0.06), 0.34);
  assert.equal(cycleZoomPreset(0.34), 0.72);
  assert.equal(cycleZoomPreset(0.72), 0.06);
});

test('computeCameraProfile pulls back for driving and tightens over-shoulder for aiming', () => {
  const foot = computeCameraProfile('onFoot', 0.06, 0);
  const footSprint = computeCameraProfile('onFoot', 0.06, 7.5);
  const aim = computeCameraProfile('aiming', 0.06, 0);
  const driveSlow = computeCameraProfile('driving', 0.34, 0);
  const driveFast = computeCameraProfile('driving', 0.34, 18);

  assert.ok(footSprint.fov > foot.fov);
  assert.ok(aim.distance < foot.distance, 'aiming must zoom closer than exploration');
  assert.ok(aim.fov < foot.fov, 'aiming FOV must tighten');
  assert.ok(aim.shoulderOffset > foot.shoulderOffset, 'aiming must shift further to right shoulder');
  assert.ok(driveSlow.distance > foot.distance);
  assert.ok(driveFast.distance > driveSlow.distance);
  assert.ok(driveFast.fov > driveSlow.fov);
  assert.ok(driveFast.autoAlignRate > foot.autoAlignRate);
});

test('stepAutoAlignYaw steers during lateral movement and resists spinning backward or during cooldown', () => {
  const steered = stepAutoAlignYaw({
    currentYaw: 0,
    actorFacingYaw: Math.PI - 0.6,
    mode: 'onFoot',
    moveX: 1,
    moveZ: 0,
    speed: 4,
    manualCooldown: 0,
    rate: 1.55,
    dt: 0.2,
  });
  assert.ok(steered < 0, 'camera should rotate smoothly toward -0.6 behind actor');

  // Walking straight backward toward camera must not whip the camera around.
  const backward = stepAutoAlignYaw({
    currentYaw: 0,
    actorFacingYaw: 0.2,
    mode: 'onFoot',
    moveX: 0,
    moveZ: 1,
    speed: 3.5,
    manualCooldown: 0,
    rate: 1.55,
    dt: 0.2,
  });
  assert.equal(backward, 0);

  // Manual orbit cooldown freezes auto-align.
  const cooled = stepAutoAlignYaw({
    currentYaw: 0.4,
    actorFacingYaw: Math.PI - 1.0,
    mode: 'onFoot',
    moveX: 1,
    moveZ: 0,
    speed: 4,
    manualCooldown: 1.2,
    rate: 1.55,
    dt: 0.2,
  });
  assert.equal(cooled, 0.4);
});
