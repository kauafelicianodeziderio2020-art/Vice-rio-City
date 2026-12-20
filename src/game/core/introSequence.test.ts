import test from 'node:test';
import assert from 'node:assert/strict';
import { INTRO_SHOTS, INTRO_TOTAL_DURATION, sampleIntroSequence } from './introSequence';

test('introSequence defines 4 timed shots lasting over 10 seconds', () => {
  assert.equal(INTRO_SHOTS.length, 4);
  assert.ok(INTRO_TOTAL_DURATION > 10);
});

test('sampleIntroSequence progresses monotonically, reveals title on final shot, and finishes cleanly', () => {
  let prevProgress = -1;
  for (let t = 0; t <= INTRO_TOTAL_DURATION + 0.5; t += 0.5) {
    const s = sampleIntroSequence(t);
    assert.ok(s.progress >= prevProgress);
    prevProgress = s.progress;
    assert.ok(Number.isFinite(s.pos.x) && Number.isFinite(s.pos.y) && Number.isFinite(s.pos.z));
    assert.ok(
      Number.isFinite(s.target.x) && Number.isFinite(s.target.y) && Number.isFinite(s.target.z),
    );
  }

  const start = sampleIntroSequence(0);
  assert.equal(start.shotIndex, 0);
  assert.equal(start.fadeOpacity, 1);
  assert.equal(start.finished, false);
  assert.equal(start.shot.showTitle, false);

  const midFirst = sampleIntroSequence(1.8);
  assert.equal(midFirst.fadeOpacity, 0);

  const end = sampleIntroSequence(INTRO_TOTAL_DURATION);
  assert.equal(end.finished, true);
  assert.equal(end.progress, 1);
  assert.equal(end.shotIndex, INTRO_SHOTS.length - 1);
  assert.equal(end.shot.showTitle, true);
  assert.equal(end.fadeOpacity, 0, 'final frame stays unfaded into title screen');
});
