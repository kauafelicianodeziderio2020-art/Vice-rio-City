import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNpcLodTier,
  computeNpcSeparation,
  isCrosswalkBlockedByVehicle,
  selectHighestPriorityPrompt,
  shouldWitnessCallPolice,
  stepNpcBehaviorTimer,
  type NpcStateData,
} from './NpcLogic';

test('computeNpcLodTier classifies near, mid, and far distances', () => {
  assert.equal(computeNpcLodTier(10 * 10), 'near');
  assert.equal(computeNpcLodTier(36 * 36), 'near');
  assert.equal(computeNpcLodTier(50 * 50), 'mid');
  assert.equal(computeNpcLodTier(82 * 82), 'mid');
  assert.equal(computeNpcLodTier(90 * 90), 'far');
});

test('isCrosswalkBlockedByVehicle detects approaching vehicles within clearance', () => {
  const vehicles = [
    { x: 10, z: -4 },
    { x: -30, z: -45 },
  ];
  assert.equal(isCrosswalkBlockedByVehicle(12, -4, vehicles), true);
  assert.equal(isCrosswalkBlockedByVehicle(20, -4, vehicles), false);
});

test('computeNpcSeparation pushes overlapping peers apart and ignores distant peers', () => {
  const out = { x: 0, z: 0 };
  computeNpcSeparation(
    [
      { x: 0, z: 0 },
      { x: 0.4, z: 0 },
      { x: 10, z: 10 },
    ],
    0,
    1.0,
    out,
  );
  assert.ok(out.x < 0, 'should push away from peer on +X');
  assert.equal(out.z, 0);

  computeNpcSeparation(
    [
      { x: 0, z: 0 },
      { x: 5, z: 5 },
    ],
    0,
    1.0,
    out,
  );
  assert.equal(out.x, 0);
  assert.equal(out.z, 0);
});

test('stepNpcBehaviorTimer reverts temporary reactions back to baseline routine', () => {
  const walker: NpcStateData = {
    behavior: 'reactHorn',
    baseBehavior: 'walk',
    personality: 'calmo',
    role: 'civilian',
    hp: 70,
    maxHp: 70,
    timer: 0.5,
    waypointIndex: 0,
    speed: 1.4,
  };
  assert.equal(stepNpcBehaviorTimer(walker, 0.2, 0.5), 'reactHorn');
  assert.equal(stepNpcBehaviorTimer(walker, 0.5, 0.5), 'walk');
  assert.ok(walker.timer > 0);
});

test('selectHighestPriorityPrompt ranks mission and story contacts above vehicles, shops, and civilians', () => {
  const picked = selectHighestPriorityPrompt([
    { id: 'lm', kind: 'landmark' },
    { id: 'civ', kind: 'npc' },
    { id: 'car', kind: 'vehicle' },
    { id: 'toninho', kind: 'mission_contact' },
    { id: 'shop', kind: 'shop' },
  ]);
  assert.equal(picked?.id, 'toninho');
  assert.equal(selectHighestPriorityPrompt([null, undefined]), null);
});

test('shouldWitnessCallPolice filters by role, state, personality, and crime range', () => {
  assert.equal(shouldWitnessCallPolice('civilian', 'walk', 'calmo', 18, 'gunshot'), true);
  assert.equal(shouldWitnessCallPolice('civilian', 'ko', 'calmo', 10, 'gunshot'), false);
  assert.equal(shouldWitnessCallPolice('contact', 'wait', 'calmo', 8, 'gunshot'), false);
  assert.equal(shouldWitnessCallPolice('civilian', 'walk', 'esquentado', 18, 'carjack'), false);
  assert.equal(shouldWitnessCallPolice('civilian', 'walk', 'medroso', 18, 'carjack'), true);
  assert.equal(shouldWitnessCallPolice('civilian', 'walk', 'calmo', 50, 'gunshot'), false);
});
