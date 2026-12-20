import test from 'node:test';
import assert from 'node:assert/strict';
import { MEGA_WORLD_BOUNDS } from '../world/MegaWorldLayout';
import {
  COLLECTIBLE_CASH_REWARD,
  COLLECTIBLE_COMPLETION_CASH,
  COLLECTIBLE_COMPLETION_REP,
  COLLECTIBLE_REP_REWARD,
  CollectiblesSystem,
  GOLDEN_BOLETOS,
} from './CollectiblesSystem';

test('GOLDEN_BOLETOS defines 20 unique spots inside MEGA_WORLD_BOUNDS and clear of fort/brewery colliders', () => {
  assert.equal(GOLDEN_BOLETOS.length, 20);
  const ids = new Set<string>();
  for (const spot of GOLDEN_BOLETOS) {
    assert.equal(ids.has(spot.id), false, `duplicate collectible id ${spot.id}`);
    ids.add(spot.id);
    assert.ok(spot.x >= MEGA_WORLD_BOUNDS.minX && spot.x <= MEGA_WORLD_BOUNDS.maxX, `${spot.id} X out of bounds`);
    assert.ok(spot.z >= MEGA_WORLD_BOUNDS.minZ && spot.z <= MEGA_WORLD_BOUNDS.maxZ, `${spot.id} Z out of bounds`);
    // Guard against overlapping forte-boleto-base (-748..-724, 101..123) or cervejaria (1000.8..1024.6, -243.8..-228.4)
    const inForte = spot.x >= -748 && spot.x <= -724 && spot.z >= 101 && spot.z <= 123;
    const inCervejaria = spot.x >= 1000.8 && spot.x <= 1024.6 && spot.z >= -243.8 && spot.z <= -228.4;
    assert.equal(inForte, false, `${spot.id} overlaps forte-boleto-base collider`);
    assert.equal(inCervejaria, false, `${spot.id} overlaps cervejaria collider`);
  }
});

test('CollectiblesSystem tracks pickups, prevents duplicates, awards 20/20 completion bonus, and hydrates/resets safely', () => {
  const sys = new CollectiblesSystem();
  assert.equal(sys.getFoundCount(), 0);
  assert.equal(sys.getTotalCount(), 20);
  assert.equal(sys.tryCollectAt(9999, 9999), null);

  for (let i = 0; i < 19; i += 1) {
    const spot = GOLDEN_BOLETOS[i];
    const res = sys.tryCollectAt(spot.x + 0.5, spot.z - 0.5);
    assert.ok(res !== null, `expected pickup for ${spot.id}`);
    assert.equal(res.cashReward, COLLECTIBLE_CASH_REWARD);
    assert.equal(res.repReward, COLLECTIBLE_REP_REWARD);
    assert.equal(res.completedAll, false);
    assert.equal(sys.tryCollectAt(spot.x, spot.z), null, 'duplicate pickup must be ignored');
  }

  const last = GOLDEN_BOLETOS[19];
  const finalRes = sys.tryCollectAt(last.x, last.z);
  assert.ok(finalRes !== null);
  assert.equal(finalRes.completedAll, true);
  assert.equal(finalRes.foundCount, 20);
  assert.equal(finalRes.cashReward, COLLECTIBLE_CASH_REWARD + COLLECTIBLE_COMPLETION_CASH);
  assert.equal(finalRes.repReward, COLLECTIBLE_REP_REWARD + COLLECTIBLE_COMPLETION_REP);
  assert.equal(sys.getRemainingSpots().length, 0);

  sys.hydrate([GOLDEN_BOLETOS[0].id, GOLDEN_BOLETOS[0].id, 'invalid-boleto-id']);
  assert.equal(sys.getFoundCount(), 1);
  assert.equal(sys.has(GOLDEN_BOLETOS[0].id), true);

  sys.reset();
  assert.equal(sys.getFoundCount(), 0);
  assert.equal(sys.getRemainingSpots().length, 20);
});
