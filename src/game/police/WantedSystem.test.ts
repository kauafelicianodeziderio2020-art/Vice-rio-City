import assert from 'node:assert/strict';
import test from 'node:test';
import { addCrimeHeat, clearWanted, createWantedState, stepWanted } from './WantedSystem';

test('wanted heat escalates stars, evades when unseen, and cools to zero', () => {
  const w = createWantedState();
  assert.equal(w.stars, 0);
  addCrimeHeat(w, 'missionSteal');
  assert.ok(w.stars >= 2);
  stepWanted(w, 1.0, false);
  assert.equal(w.evading, true);
  for (let i = 0; i < 40; i++) stepWanted(w, 1.0, false);
  assert.equal(w.stars, 0);
  assert.equal(w.heat, 0);
  addCrimeHeat(w, 'attackPolice');
  assert.ok(w.stars >= 1);
  clearWanted(w);
  assert.equal(w.stars, 0);
});
