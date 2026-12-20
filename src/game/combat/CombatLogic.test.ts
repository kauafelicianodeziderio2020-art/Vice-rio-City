import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createCombatState,
  selectLockOnTarget,
  selectWeapon,
  startReload,
  stepCombatTimers,
  tryConsumeShot,
  WEAPON_SPECS,
} from './CombatLogic';

test('selectWeapon equips firearm and resets reload state', () => {
  const s = createCombatState();
  assert.equal(s.activeWeapon, 'unarmed');
  assert.equal(selectWeapon(s, 'pistol'), true);
  assert.equal(s.activeWeapon, 'pistol');
  stepCombatTimers(s, 0.4);
  assert.equal(tryConsumeShot(s), true);
  assert.equal(s.slots.pistol.ammoInMag, WEAPON_SPECS.pistol.magSize - 1);
  assert.equal(startReload(s), true);
  assert.equal(s.reloading, true);
  stepCombatTimers(s, WEAPON_SPECS.pistol.reloadTime + 0.05);
  assert.equal(s.reloading, false);
  assert.equal(s.slots.pistol.ammoInMag, WEAPON_SPECS.pistol.magSize);
});

test('selectLockOnTarget respects line of sight and cycles targets', () => {
  const targets = [
    { id: 'a', x: 0, y: 1.2, z: -8, priority: 1 },
    { id: 'b', x: 2, y: 1.2, z: -10, priority: 1 },
    { id: 'wall-blocked', x: 0, y: 1.2, z: -6, priority: 5 },
  ];
  const los = (_x1: number, _z1: number, _x2: number, z2: number) => z2 !== -6;
  const first = selectLockOnTarget(0, 0, 0, -1, 25, targets, los, null, false);
  assert.equal(first?.id, 'a');
  const second = selectLockOnTarget(0, 0, 0, -1, 25, targets, los, first?.id ?? null, true);
  assert.equal(second?.id, 'b');
});

test('selectWeapon decouples equipped weapon from aiming and clears lock-on', () => {
  const s = createCombatState();
  selectWeapon(s, 'pistol');
  assert.equal(s.aiming, false);
  assert.equal(s.lockedTargetId, null);

  s.aiming = true;
  s.lockedTargetId = 'npc-1';
  selectWeapon(s, 'smg');
  assert.equal(s.aiming, false);
  assert.equal(s.lockedTargetId, null);

  selectWeapon(s, 'unarmed');
  assert.equal(s.aiming, false);
  assert.equal(s.lockedTargetId, null);
});
