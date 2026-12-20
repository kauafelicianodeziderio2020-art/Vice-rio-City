import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialMission,
  onEnterDepotInterior,
  onPickupBriefcase,
  onTalkToMissionContact,
  stepMissionProximity,
} from './MissionSystem';

test('full mission progression from contact to R$ 1500 payout', () => {
  const m = createInitialMission();
  assert.equal(m.stage, 'find_contact');

  const talk1 = onTalkToMissionContact(m);
  assert.equal(talk1.advanced, true);
  assert.equal(m.stage, 'go_to_depot');

  assert.equal(onEnterDepotInterior(m), true);
  assert.equal(m.stage, 'grab_briefcase');

  assert.equal(onPickupBriefcase(m), true);
  assert.equal(m.stage, 'escape_police');
  assert.equal(m.briefcaseCollected, true);

  // Still wanted outside -> stay on escape_police
  assert.equal(stepMissionProximity(m, 0, 0, false, 2), false);
  assert.equal(m.stage, 'escape_police');

  // Escaped outside with 0 stars -> advance to return_to_contact
  assert.equal(stepMissionProximity(m, 0, 0, false, 0), true);
  assert.equal(m.stage, 'return_to_contact');

  const finish = onTalkToMissionContact(m);
  assert.equal(finish.advanced, true);
  assert.equal(finish.reward, 1500);
  assert.equal(m.stage, 'completed');
  assert.equal(m.missionsCompleted, 1);
});
