import test from 'node:test';
import assert from 'node:assert/strict';
import { ChunkManager, worldToChunk } from './ChunkManager';

test('worldToChunk handles positive and negative coordinates cleanly', () => {
  assert.deepEqual(worldToChunk(0, 0, 48), { cx: 0, cz: 0, key: '0,0' });
  assert.deepEqual(worldToChunk(47.9, 10, 48), { cx: 0, cz: 0, key: '0,0' });
  assert.deepEqual(worldToChunk(48, 0, 48), { cx: 1, cz: 0, key: '1,0' });
  assert.deepEqual(worldToChunk(-0.1, -48.1, 48), { cx: -1, cz: -2, key: '-1,-2' });
});

test('ChunkManager loads 3x3 ring and emits load/unload deltas on crossing', () => {
  const mgr = new ChunkManager(48, 1);
  const first = mgr.update(10, 10);
  assert.ok(first);
  assert.equal(first.loaded.length, 9);
  assert.equal(first.unloaded.length, 0);
  assert.equal(mgr.getActiveCount(), 9);

  // Moving within same chunk returns null (no churn).
  assert.equal(mgr.update(20, 30), null);

  // Moving east by one chunk shifts 3 chunks out and 3 in.
  const shifted = mgr.update(60, 10);
  assert.ok(shifted);
  assert.equal(shifted.loaded.length, 3);
  assert.equal(shifted.unloaded.length, 3);
  assert.equal(mgr.getActiveCount(), 9);
  assert.equal(mgr.hasChunk(2, 0), true);
  assert.equal(mgr.hasChunk(-1, 0), false);
});

test('ChunkManager toggles registered target visibility on movement and radius change', () => {
  const mgr = new ChunkManager(48, 1);
  const nearGroup = { visible: false };
  const midGroup = { visible: false };
  const farGroup = { visible: false };

  mgr.registerTarget(10, 10, nearGroup); // chunk (0, 0)
  mgr.registerTarget(110, 10, midGroup); // chunk (2, 0)
  mgr.registerTarget(-200, -100, farGroup); // chunk (-5, -3)

  mgr.update(10, 10);
  assert.equal(nearGroup.visible, true);
  assert.equal(midGroup.visible, false);
  assert.equal(farGroup.visible, false);
  assert.equal(mgr.getVisibleGroupCount(), 1);

  // Expanding radius to 2 brings chunk (2, 0) into view.
  mgr.setActiveRadius(2);
  assert.equal(mgr.getActiveCount(), 25);
  assert.equal(midGroup.visible, true);
  assert.equal(farGroup.visible, false);
  assert.equal(mgr.getVisibleGroupCount(), 2);

  // Shrinking back to 1 hides midGroup again.
  mgr.setActiveRadius(1);
  assert.equal(midGroup.visible, false);
  assert.equal(mgr.getVisibleGroupCount(), 1);

  // Moving to chunk (2, 0) reveals midGroup and hides nearGroup.
  mgr.update(110, 10);
  assert.equal(nearGroup.visible, false);
  assert.equal(midGroup.visible, true);
  assert.equal(mgr.getVisibleGroupCount(), 1);
});
