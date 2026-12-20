import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getActiveCheckpoint,
  PHASE4_ACTIVITIES,
  RANDOM_CITY_EVENTS,
  startActivity,
  stepActivity,
  toRaceHudSnapshot,
} from './ActivitiesSystem';

test('Corrida da Ponte advances through all 6 checkpoints and awards R$ 800', () => {
  const state = startActivity('corrida-ponte');
  const def = PHASE4_ACTIVITIES['corrida-ponte'];
  assert.equal(def.checkpoints.length, 6);
  assert.equal(RANDOM_CITY_EVENTS.length >= 5, true);

  let lastResult = stepActivity(state, 0.5, 0, 0);
  assert.equal(lastResult.status, 'active');
  assert.equal(lastResult.checkpointAdvanced, false);

  for (let i = 0; i < def.checkpoints.length; i++) {
    const cp = getActiveCheckpoint(state);
    assert.ok(cp);
    lastResult = stepActivity(state, 1.0, cp.x, cp.z);
    assert.equal(lastResult.checkpointAdvanced, true);
  }
  assert.equal(lastResult.status, 'completed');
  assert.equal(lastResult.rewardCash, 800);
});

test('Entrega Expresso do Pix fails when time limit expires and builds clean HUD snapshot', () => {
  const state = startActivity('entrega-pix');
  const hud = toRaceHudSnapshot(state);
  assert.ok(hud);
  assert.equal(hud.checkpoint, 1);
  assert.equal(hud.totalCheckpoints, 4);
  assert.equal(hud.rewardCash, 650);

  const expired = stepActivity(state, 99, 0, 0);
  assert.equal(expired.status, 'failed');
  assert.equal(expired.rewardCash, 0);
});
