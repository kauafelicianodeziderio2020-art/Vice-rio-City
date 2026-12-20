import test from 'node:test';
import assert from 'node:assert/strict';
import { MEGA_WORLD_BOUNDS } from '../world/MegaWorldLayout';
import { CAMPAIGN_ACTS, CAMPAIGN_CAST, CAMPAIGN_MISSIONS } from './CampaignData';
import {
  applyCampaignChoice,
  createInitialCampaignState,
  getCampaignMarker,
  getCampaignSummary,
  getCurrentCampaignMission,
  onTalkToCampaignContact,
  stepCampaignProximity,
  syncCampaignWithLegacy,
  toCampaignHudSnapshot,
} from './CampaignSystem';

test('campaign contains 5 acts, 32 consecutive missions, 4 choices, and coordinates inside MEGA_WORLD_BOUNDS', () => {
  assert.equal(CAMPAIGN_ACTS.length, 5);
  assert.equal(CAMPAIGN_MISSIONS.length, 32);

  let choiceCount = 0;
  for (let i = 0; i < 32; i++) {
    const m = CAMPAIGN_MISSIONS[i];
    assert.equal(m.id, i + 1);
    assert.ok(m.act >= 1 && m.act <= 5);
    assert.ok(CAMPAIGN_CAST[m.contactId], `valid contact for M${m.id}`);
    assert.ok(m.targetX >= MEGA_WORLD_BOUNDS.minX && m.targetX <= MEGA_WORLD_BOUNDS.maxX, `M${m.id} X in bounds`);
    assert.ok(m.targetZ >= MEGA_WORLD_BOUNDS.minZ && m.targetZ <= MEGA_WORLD_BOUNDS.maxZ, `M${m.id} Z in bounds`);
    if (m.choice) {
      choiceCount++;
      assert.equal(m.choice.options.length, 2);
    }
  }
  assert.equal(choiceCount, 4);
});

test('syncCampaignWithLegacy aligns M1-M3 without hijacking HUD before M4', () => {
  const state = createInitialCampaignState();
  assert.equal(getCampaignMarker(state), null);
  assert.equal(toCampaignHudSnapshot(state), null);

  syncCampaignWithLegacy(state, 2);
  assert.deepEqual(state.completedIds, [1, 2]);
  assert.equal(state.currentMissionId, 3);
  assert.equal(toCampaignHudSnapshot(state), null);

  syncCampaignWithLegacy(state, 3);
  assert.deepEqual(state.completedIds, [1, 2, 3]);
  assert.equal(state.currentMissionId, 4);
  assert.ok(getCampaignMarker(state));
  assert.ok(toCampaignHudSnapshot(state)?.title.includes('M4/32'));
});

test('full campaign progression from M4 through M32 reaches Vice Rio Livre ending', () => {
  const state = createInitialCampaignState();
  syncCampaignWithLegacy(state, 3);

  while (state.stage !== 'completed') {
    const m = getCurrentCampaignMission(state);
    assert.ok(m);
    const talk = onTalkToCampaignContact(state, m.contactId);
    assert.equal(talk.handled, true);
    assert.equal(talk.advanced, true);
    assert.equal(state.stage, 'go_target');

    const prox = stepCampaignProximity(state, m.targetX, m.targetZ);
    if (m.choice) {
      assert.equal(prox.event, 'choice_ready');
      assert.ok(prox.choiceModal);
      const picked = m.choice.options[0];
      const res = applyCampaignChoice(state, m.id, picked.id);
      assert.equal(res.applied, true);
      assert.ok(res.rewardCash >= m.rewardCash);
    } else {
      assert.equal(prox.event, 'completed');
      assert.equal(prox.rewardCash, m.rewardCash);
    }
  }

  assert.equal(state.completedIds.length, 32);
  assert.equal(state.endingId, 'vice-rio-livre');
  const summary = getCampaignSummary(state);
  assert.equal(summary.completedCount, 32);
  assert.equal(summary.choicesMade.length, 4);
  assert.ok(summary.endingTitle?.includes('Vice Rio Livre'));
});

test('M32 second option unlocks O Novo Dono da Ponte ending with higher bonus cash', () => {
  const state = createInitialCampaignState();
  syncCampaignWithLegacy(state, 3);
  state.currentMissionId = 32;
  state.stage = 'await_choice';
  const res = applyCampaignChoice(state, 32, 'final-novo-dono');
  assert.equal(res.applied, true);
  assert.equal(res.endingId, 'novo-dono-ponte');
  assert.equal(state.endingId, 'novo-dono-ponte');
  assert.equal(state.stage, 'completed');
  assert.equal(res.rewardCash, 75000);
});
