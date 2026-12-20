import test from 'node:test';
import assert from 'node:assert/strict';
import { formatZoomPercent, resolveInitialGameState, transitionGameState } from './state';

test('resolveInitialGameState defaults to intro and supports skipintro/autostart', () => {
  assert.equal(resolveInitialGameState(''), 'intro');
  assert.equal(resolveInitialGameState('?foo=bar'), 'intro');
  assert.equal(resolveInitialGameState('?autostart=0'), 'intro');
  assert.equal(resolveInitialGameState('?skipintro=1'), 'title');
  assert.equal(resolveInitialGameState('?autostart=1'), 'playing');
  assert.equal(resolveInitialGameState('?skipintro=1&autostart=1'), 'playing');
});

test('transitionGameState follows valid Phase 2 lifecycle transitions', () => {
  assert.equal(transitionGameState('intro', 'finishIntro'), 'title');
  assert.equal(transitionGameState('intro', 'returnTitle'), 'title');
  assert.equal(transitionGameState('intro', 'start'), 'intro');
  assert.equal(transitionGameState('intro', 'pause'), 'intro');

  assert.equal(transitionGameState('title', 'replayIntro'), 'intro');
  assert.equal(transitionGameState('title', 'start'), 'playing');
  assert.equal(transitionGameState('title', 'pause'), 'title');
  assert.equal(transitionGameState('title', 'togglePause'), 'title');

  assert.equal(transitionGameState('playing', 'pause'), 'paused');
  assert.equal(transitionGameState('playing', 'togglePause'), 'paused');
  assert.equal(transitionGameState('playing', 'start'), 'playing');
  assert.equal(transitionGameState('playing', 'replayIntro'), 'playing');

  assert.equal(transitionGameState('paused', 'resume'), 'playing');
  assert.equal(transitionGameState('paused', 'togglePause'), 'playing');
  assert.equal(transitionGameState('paused', 'returnTitle'), 'title');

  assert.equal(transitionGameState('map', 'resume'), 'playing');
  assert.equal(transitionGameState('map', 'togglePause'), 'playing');
  assert.equal(transitionGameState('map', 'returnTitle'), 'title');
});

test('formatZoomPercent clamps and scales inversely with distance (140%..60%)', () => {
  assert.equal(formatZoomPercent(0), 140);
  assert.equal(formatZoomPercent(1), 60);
  assert.equal(formatZoomPercent(-5), 140);
  assert.equal(formatZoomPercent(5), 60);
  assert.ok(formatZoomPercent(0.2) > formatZoomPercent(0.8));
});
