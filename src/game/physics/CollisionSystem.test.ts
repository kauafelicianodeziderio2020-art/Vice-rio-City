import test from 'node:test';
import assert from 'node:assert/strict';
import { CollisionSystem } from './CollisionSystem';

test('CollisionSystem pushes circle out of overlapping AABB face', () => {
  const sys = new CollisionSystem({ minX: -50, maxX: 50, minZ: -50, maxZ: 50 });
  sys.addCollider({ id: 'wall', minX: -2, maxX: 2, minZ: -2, maxZ: 2 });

  const res = sys.resolveCircle(2.2, 0.3, 0.5);
  assert.equal(res.collided, true);
  assert.equal(res.hitX, true);
  assert.ok(res.x >= 2.499, `expected x >= 2.5, got ${res.x}`);
  assert.equal(res.z, 0.3);
});

test('CollisionSystem pushes circle radially away from AABB corner', () => {
  const sys = new CollisionSystem({ minX: -50, maxX: 50, minZ: -50, maxZ: 50 });
  sys.addCollider({ id: 'box', minX: 0, maxX: 4, minZ: 0, maxZ: 4 });

  const res = sys.resolveCircle(-0.2, -0.2, 0.5);
  assert.equal(res.collided, true);
  const dist = Math.hypot(res.x, res.z);
  assert.ok(Math.abs(dist - 0.5) < 1e-5, `expected corner dist 0.5, got ${dist}`);
});

test('CollisionSystem ejects center trapped inside AABB along shallowest axis', () => {
  const sys = new CollisionSystem({ minX: -50, maxX: 50, minZ: -50, maxZ: 50 });
  sys.addCollider({ id: 'bldg', minX: -5, maxX: 5, minZ: -5, maxZ: 5 });

  const res = sys.resolveCircle(0, 4.6, 0.4);
  assert.equal(res.collided, true);
  assert.equal(res.hitZ, true);
  assert.ok(Math.abs(res.z - 5.4) < 1e-5);
});

test('CollisionSystem leaves clear positions untouched and clamps world bounds', () => {
  const sys = new CollisionSystem({ minX: -10, maxX: 10, minZ: -10, maxZ: 10 });
  sys.addCollider({ id: 'pillar', minX: 4, maxX: 5, minZ: 4, maxZ: 5 });

  const clear = sys.resolveCircle(0, 0, 0.5);
  assert.equal(clear.collided, false);
  assert.equal(clear.x, 0);
  assert.equal(clear.z, 0);

  const clamped = sys.resolveCircle(14, -12, 0.5);
  assert.equal(clamped.collided, true);
  assert.equal(clamped.x, 9.5);
  assert.equal(clamped.z, -9.5);
});
