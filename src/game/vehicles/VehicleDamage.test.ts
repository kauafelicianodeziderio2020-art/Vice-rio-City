import assert from 'node:assert/strict';
import test from 'node:test';
import { computeLocalImpact, deformPositionsInPlace, restorePositionsInPlace } from './VehicleDamage';

test('computeLocalImpact converts world hits into vehicle-local coordinates and inward normal', () => {
  // Car facing +Z (yaw 0), hit directly on front bumper
  const front = computeLocalImpact(10, 20, 0, 10, 23, 0.95, 2.2);
  assert.ok(front.z > 2.1, 'front hit should clamp near +halfLength');
  assert.ok(front.normalZ < -0.9, 'front dent normal should point inward (-Z)');

  // Car facing +X (yaw PI/2), hit on its front (+X world)
  const rotated = computeLocalImpact(0, 0, Math.PI / 2, 3, 0, 0.95, 2.2);
  assert.ok(rotated.z > 2.1, 'rotated car front hit maps to local +Z');
  assert.ok(rotated.normalZ < -0.9);
});

test('deformPositionsInPlace dents only vertices near the impact, clamps maxDepth, and restores cleanly', () => {
  // 3 vertices: front corner (near impact), rear corner (far), low sill (protected)
  const rest = new Float32Array([
    0.0, 0.7, 2.1,
    0.0, 0.7, -2.1,
    0.0, 0.1, 2.1,
  ]);
  const cur = new Float32Array(rest);
  const impact = { x: 0, y: 0.7, z: 2.1, normalX: 0, normalY: 0, normalZ: -1 };

  const touched = deformPositionsInPlace(rest, cur, impact, 0, 0, 0, 1.35, 0.35, 0.9, 2);
  assert.equal(touched, 1);
  assert.ok(cur[2] < rest[2] - 0.15, 'front vertex should crush inward');
  assert.equal(cur[5], rest[5], 'rear vertex far from impact must stay untouched');
  assert.equal(cur[8], rest[8], 'lower wheel-sill vertex must stay untouched');

  // Repeated heavy hits must never exceed maxDepth
  for (let i = 0; i < 8; i++) {
    deformPositionsInPlace(rest, cur, impact, 0, 0, 0, 1.35, 0.35, 1.0, i);
  }
  const disp = Math.hypot(cur[0] - rest[0], cur[1] - rest[1], cur[2] - rest[2]);
  assert.ok(disp <= 0.3501, `total vertex displacement ${disp} must respect maxDepth`);

  restorePositionsInPlace(rest, cur);
  assert.deepEqual(cur, rest);
});
