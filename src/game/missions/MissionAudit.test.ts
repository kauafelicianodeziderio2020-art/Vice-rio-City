import test from 'node:test';
import assert from 'node:assert/strict';
import { selectHighestPriorityPrompt } from '../npcs/NpcLogic';
import { WORLD_POIS } from '../world/CityLayout';
import { MEGA_WORLD_BOUNDS } from '../world/MegaWorldLayout';
import { SECOND_CITY_POIS } from '../world/SecondCityLayout';
import { CAMPAIGN_CAST, CAMPAIGN_MISSIONS, resolveContactIdFromPrompt, type CampaignContactId } from './CampaignData';
import { createInitialMission } from './MissionSystem';
import { STORY_CHARACTERS } from './StorySystem';

function dist2D(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

test('interior doors stay clearly separated from every story and campaign contact', () => {
  const doors = [
    { name: 'depotDoor', ...WORLD_POIS.depotDoor },
    { name: 'barDoor', ...WORLD_POIS.barDoor },
    { name: 'cafeDoor', ...SECOND_CITY_POIS.cafeDoor },
  ];

  // Regression guard for the Phase 6/7 blocker where Seu Valdir stood directly on the Depósito door ring
  const valdirToDepot = dist2D(
    STORY_CHARACTERS.valdir.x,
    STORY_CHARACTERS.valdir.z,
    WORLD_POIS.depotDoor.x,
    WORLD_POIS.depotDoor.z,
  );
  assert.ok(valdirToDepot >= 5.5, `Seu Valdir must stand >= 5.5m from depotDoor, got ${valdirToDepot.toFixed(2)}m`);

  const biaToCafe = dist2D(
    STORY_CHARACTERS.bia.x,
    STORY_CHARACTERS.bia.z,
    SECOND_CITY_POIS.cafeDoor.x,
    SECOND_CITY_POIS.cafeDoor.z,
  );
  assert.ok(biaToCafe >= 5.5, `Dra. Bia must stand >= 5.5m from cafeDoor, got ${biaToCafe.toFixed(2)}m`);

  const toninhoToBar = dist2D(
    WORLD_POIS.missionContact.x,
    WORLD_POIS.missionContact.z,
    WORLD_POIS.barDoor.x,
    WORLD_POIS.barDoor.z,
  );
  assert.ok(toninhoToBar >= 5.0, `Toninho must stand >= 5.0m from barDoor, got ${toninhoToBar.toFixed(2)}m`);

  for (const door of doors) {
    for (const member of Object.values(CAMPAIGN_CAST)) {
      const d = dist2D(door.x, door.z, member.x, member.z);
      assert.ok(d >= 4.5, `${member.id} (${member.x},${member.z}) is too close to ${door.name} (${d.toFixed(2)}m)`);
    }
  }
});

test('interior doors are pushed off building facades with generous interaction radii', () => {
  assert.ok(WORLD_POIS.depotDoor.radius >= 3.2);
  assert.ok(WORLD_POIS.barDoor.radius >= 3.0);
  assert.ok(SECOND_CITY_POIS.cafeDoor.radius >= 3.0);
  assert.ok(WORLD_POIS.depotDoor.z > -15.5, 'depotDoor must clear depot north wall so ring is never clipped');
});

test('mission_objective outranks story_npc, interior_enter, vehicle, and npc, and ties break by distance', () => {
  const picked = selectHighestPriorityPrompt([
    { id: 'story-valdir', kind: 'story_npc', distance: 0.4 },
    { id: 'door-depot', kind: 'mission_objective', distance: 2.2 },
    { id: 'veh-1', kind: 'vehicle', distance: 1.0 },
    { id: 'civ-1', kind: 'npc', distance: 0.2 },
  ]);
  assert.equal(picked?.id, 'door-depot');

  const inactiveNpcVsDoor = selectHighestPriorityPrompt([
    { id: 'story-valdir', kind: 'npc', distance: 0.5 },
    { id: 'door-depot', kind: 'interior_enter', distance: 2.5 },
  ]);
  assert.equal(inactiveNpcVsDoor?.id, 'door-depot');

  const tiedNpcs = selectHighestPriorityPrompt([
    { id: 'far-npc', kind: 'npc', distance: 2.9 },
    { id: 'near-npc', kind: 'npc', distance: 0.8 },
  ]);
  assert.equal(tiedNpcs?.id, 'near-npc');
});

test('M1–M32 campaign data has unique IDs, valid contacts, reachable coordinates, and aligned M1/M2 metadata', () => {
  const seen = new Set<number>();
  for (const m of CAMPAIGN_MISSIONS) {
    assert.equal(seen.has(m.id), false, `duplicate mission id ${m.id}`);
    seen.add(m.id);
    assert.ok(m.title.trim().length > 0);
    assert.ok(m.objectiveTalk.trim().length > 0);
    assert.ok(m.objectiveGo.trim().length > 0);
    assert.ok(m.targetRadius >= 5, `M${m.id} targetRadius too small: ${m.targetRadius}`);
    assert.ok(m.rewardCash > 0, `M${m.id} rewardCash must be positive`);
    const contact = CAMPAIGN_CAST[m.contactId];
    assert.ok(contact, `M${m.id} missing contact ${m.contactId}`);
    assert.ok(contact.x >= MEGA_WORLD_BOUNDS.minX && contact.x <= MEGA_WORLD_BOUNDS.maxX);
    assert.ok(contact.z >= MEGA_WORLD_BOUNDS.minZ && contact.z <= MEGA_WORLD_BOUNDS.maxZ);
    assert.ok(m.targetX >= MEGA_WORLD_BOUNDS.minX && m.targetX <= MEGA_WORLD_BOUNDS.maxX);
    assert.ok(m.targetZ >= MEGA_WORLD_BOUNDS.minZ && m.targetZ <= MEGA_WORLD_BOUNDS.maxZ);
  }

  const m1 = CAMPAIGN_MISSIONS[0];
  const m1Legacy = createInitialMission();
  assert.equal(m1.title, m1Legacy.title);
  assert.equal(m1.rewardCash, m1Legacy.rewardCash);
  assert.equal(CAMPAIGN_MISSIONS[1].title, 'Reunião que Virou B.O.');

  const promptMap: Record<string, CampaignContactId> = {
    'toninho-do-pix': 'toninho',
    'story-bia': 'bia',
    'story-valdir': 'valdir',
    'inspetor-braga': 'braga',
    'roberto-valenca': 'valenca',
    'kiko-turbinado': 'kiko',
    'seu-joao': 'joao',
    'marisa-bonde': 'marisa',
  };
  for (const [promptId, expected] of Object.entries(promptMap)) {
    assert.equal(resolveContactIdFromPrompt(promptId), expected);
  }
  assert.equal(new Set(Object.values(promptMap)).size, Object.keys(CAMPAIGN_CAST).length);
});
