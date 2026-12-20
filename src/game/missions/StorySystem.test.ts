import test from 'node:test';
import assert from 'node:assert/strict';
import { RIO_HALF_ISLAND_POIS } from '../world/RioGeography';
import {
  advanceAfterChapter1,
  createInitialStoryState,
  getStoryMarker,
  onTalkToStoryCharacter,
  stepStoryProximity,
  toStoryHudSnapshot,
} from './StorySystem';

test('3-chapter Vice Rio story advances from Bia -> Maracanã -> Valdir -> Cristo', () => {
  const story = createInitialStoryState();
  assert.equal(story.chapter, 1);
  advanceAfterChapter1(story);
  assert.equal(story.chapter, 2);
  assert.ok(getStoryMarker(story));
  assert.equal(toStoryHudSnapshot(story)?.id, 'cap-2-reuniao');

  const talkBia1 = onTalkToStoryCharacter(story, 'bia');
  assert.equal(talkBia1.advanced, true);
  assert.equal(story.ch2Stage, 'get_spreadsheet');

  const maracanaEv = stepStoryProximity(
    story,
    RIO_HALF_ISLAND_POIS.maracana.x,
    RIO_HALF_ISLAND_POIS.maracana.z + 48,
  );
  assert.equal(maracanaEv.event, 'spreadsheet');
  assert.equal(story.ch2Stage, 'return_bia');

  const talkBia2 = onTalkToStoryCharacter(story, 'bia');
  assert.equal(talkBia2.rewardCash, 2200);
  assert.equal(story.chapter, 3);

  const talkValdir = onTalkToStoryCharacter(story, 'valdir');
  assert.equal(talkValdir.advanced, true);
  assert.equal(story.ch3Stage, 'drive_cristo');

  const cristoEv = stepStoryProximity(
    story,
    RIO_HALF_ISLAND_POIS.cristo.x,
    RIO_HALF_ISLAND_POIS.cristo.z + 18,
  );
  assert.equal(cristoEv.event, 'cristo_done');
  assert.equal(cristoEv.rewardCash, 3500);
  assert.equal(story.chapter, 4);
  assert.equal(getStoryMarker(story), null);
});
