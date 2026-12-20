import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addReputation,
  createProgressionState,
  getRankForReputation,
  isActivityUnlocked,
  REPUTATION_RANKS,
} from './ProgressionSystem';

test('reputation ranks progress across 5 tiers and unlock activities', () => {
  assert.equal(REPUTATION_RANKS.length, 5);
  const prog = createProgressionState();
  assert.equal(getRankForReputation(prog.reputation).current.level, 1);
  assert.equal(isActivityUnlocked('corrida-ponte', 0), true);
  assert.equal(isActivityUnlocked('desafio-orla', 0), false);
  assert.equal(isActivityUnlocked('frete-porto', 0), false);
  assert.equal(isActivityUnlocked('subida-cristo', 0), false);

  const r2 = addReputation(prog, 130);
  assert.equal(r2.rankedUp, true);
  assert.equal(r2.newRank.level, 2);
  assert.equal(isActivityUnlocked('desafio-orla', prog.reputation), true);

  addReputation(prog, 200); // 330
  assert.equal(isActivityUnlocked('frete-porto', prog.reputation), true);

  addReputation(prog, 250); // 580
  assert.equal(isActivityUnlocked('subida-cristo', prog.reputation), true);

  addReputation(prog, 400); // 980
  const maxRank = getRankForReputation(prog.reputation);
  assert.equal(maxRank.current.level, 5);
  assert.equal(maxRank.next, null);
  assert.equal(maxRank.progress, 1);
});
