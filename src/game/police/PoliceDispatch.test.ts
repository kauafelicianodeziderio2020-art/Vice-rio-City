import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canOfficerFire,
  computeTacticalSlot,
  evaluatePoliceState,
  isWitnessCallEligible,
  maxOfficersForWanted,
  officerDamagePerHit,
  officerFireInterval,
  shouldOfficerDisembark,
} from './PoliceDispatch';

test('maxOfficersForWanted scales smoothly from 0 to 8', () => {
  assert.equal(maxOfficersForWanted(0), 0);
  assert.equal(maxOfficersForWanted(1), 2);
  assert.equal(maxOfficersForWanted(2), 3);
  assert.equal(maxOfficersForWanted(3), 4);
  assert.equal(maxOfficersForWanted(4), 6);
  assert.equal(maxOfficersForWanted(5), 8);
  assert.equal(maxOfficersForWanted(9), 8);
});

test('shouldOfficerDisembark triggers only when cruiser slows near wanted target', () => {
  assert.equal(shouldOfficerDisembark(18, 6, 2, false), true);
  assert.equal(shouldOfficerDisembark(40, 4, 2, false), false);
  assert.equal(shouldOfficerDisembark(18, 18, 2, false), false);
  assert.equal(shouldOfficerDisembark(18, 4, 0, false), false);
  assert.equal(shouldOfficerDisembark(18, 4, 2, true), false);
});

test('computeTacticalSlot separates officers in an arc around player', () => {
  const a = computeTacticalSlot(10, 20, 0, 4, 12);
  const b = computeTacticalSlot(10, 20, 2, 4, 12);
  const distBetween = Math.hypot(a.x - b.x, a.z - b.z);
  assert.ok(distBetween > 20, `expected opposite slots >20m apart, got ${distBetween}`);
});

test('evaluatePoliceState handles disembarking, firing, flanking, returning and KO', () => {
  assert.equal(
    evaluatePoliceState({
      current: 'disembarking',
      disembarkT: 0.4,
      hp: 100,
      wantedStars: 2,
      distToPlayer: 12,
      hasLos: true,
      underFireCooldown: 0,
    }),
    'disembarking',
  );
  assert.equal(
    evaluatePoliceState({
      current: 'pursue',
      disembarkT: 1,
      hp: 100,
      wantedStars: 2,
      distToPlayer: 16,
      hasLos: true,
      underFireCooldown: 0,
    }),
    'aim_fire',
  );
  assert.equal(
    evaluatePoliceState({
      current: 'aim_fire',
      disembarkT: 1,
      hp: 100,
      wantedStars: 3,
      distToPlayer: 14,
      hasLos: true,
      underFireCooldown: 1.0,
    }),
    'flank',
  );
  assert.equal(
    evaluatePoliceState({
      current: 'aim_fire',
      disembarkT: 1,
      hp: 100,
      wantedStars: 0,
      distToPlayer: 14,
      hasLos: true,
      underFireCooldown: 0,
    }),
    'return_cruiser',
  );
  assert.equal(
    evaluatePoliceState({
      current: 'pursue',
      disembarkT: 1,
      hp: 0,
      wantedStars: 3,
      distToPlayer: 14,
      hasLos: true,
      underFireCooldown: 0,
    }),
    'down',
  );
});

test('canOfficerFire enforces LOS, cooldown, state and wanted level', () => {
  assert.equal(canOfficerFire({ state: 'aim_fire', fireCooldown: 0, hasLos: true, distToPlayer: 18, wantedStars: 2 }), true);
  assert.equal(canOfficerFire({ state: 'aim_fire', fireCooldown: 0.3, hasLos: true, distToPlayer: 18, wantedStars: 2 }), false);
  assert.equal(canOfficerFire({ state: 'aim_fire', fireCooldown: 0, hasLos: false, distToPlayer: 18, wantedStars: 2 }), false);
  assert.equal(canOfficerFire({ state: 'pursue', fireCooldown: 0, hasLos: true, distToPlayer: 18, wantedStars: 2 }), false);
  assert.equal(canOfficerFire({ state: 'aim_fire', fireCooldown: 0, hasLos: true, distToPlayer: 18, wantedStars: 0 }), false);
  assert.ok(officerFireInterval(5) < officerFireInterval(1));
  assert.ok(officerDamagePerHit(5) > officerDamagePerHit(1));
});

test('isWitnessCallEligible respects cooldown and sight range', () => {
  assert.equal(isWitnessCallEligible('gunshot', 30, 0, 12, 8), true);
  assert.equal(isWitnessCallEligible('gunshot', 30, 10, 12, 8), false);
  assert.equal(isWitnessCallEligible('carjack', 35, 0, 20, 8), false);
  assert.equal(isWitnessCallEligible('carjack', 15, 0, 20, 8), true);
});
