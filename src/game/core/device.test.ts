import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAnalogStickVector,
  detectMobileDevice,
  resolveEffectiveMobile,
} from './device.ts';

test('detectMobileDevice identifies phones, tablets, URL overrides, and keeps desktop false', () => {
  assert.equal(
    detectMobileDevice({
      hasCoarsePointer: false,
      maxTouchPoints: 0,
      innerWidth: 1440,
      innerHeight: 900,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    }),
    false,
  );

  // Narrow desktop browser without touch stays desktop
  assert.equal(
    detectMobileDevice({
      hasCoarsePointer: false,
      maxTouchPoints: 0,
      innerWidth: 420,
      innerHeight: 800,
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64)',
    }),
    false,
  );

  // Android phone with touch & coarse pointer
  assert.equal(
    detectMobileDevice({
      hasCoarsePointer: true,
      maxTouchPoints: 5,
      innerWidth: 390,
      innerHeight: 844,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)',
    }),
    true,
  );

  // URL overrides take priority
  assert.equal(
    detectMobileDevice({
      hasCoarsePointer: false,
      maxTouchPoints: 0,
      innerWidth: 1440,
      innerHeight: 900,
      userAgent: 'Mozilla/5.0',
      search: '?mobile=1',
    }),
    true,
  );
  assert.equal(
    detectMobileDevice({
      hasCoarsePointer: true,
      maxTouchPoints: 5,
      innerWidth: 390,
      innerHeight: 844,
      userAgent: 'iPhone',
      search: '?desktop=1',
    }),
    false,
  );
});

test('resolveEffectiveMobile respects explicit user preference over auto detection', () => {
  const desktopEnv = {
    hasCoarsePointer: false,
    maxTouchPoints: 0,
    innerWidth: 1440,
    innerHeight: 900,
    userAgent: 'Windows',
  };
  const phoneEnv = {
    hasCoarsePointer: true,
    maxTouchPoints: 5,
    innerWidth: 844,
    innerHeight: 390,
    userAgent: 'Android',
  };

  assert.equal(resolveEffectiveMobile('auto', desktopEnv), false);
  assert.equal(resolveEffectiveMobile('auto', phoneEnv), true);
  assert.equal(resolveEffectiveMobile('mobile', desktopEnv), true);
  assert.equal(resolveEffectiveMobile('desktop', phoneEnv), false);
});

test('computeAnalogStickVector applies deadzone, radial clamp, and smooth scaling', () => {
  const dead = computeAnalogStickVector(3, 2, 50, 0.14);
  assert.equal(dead.active, false);
  assert.equal(dead.x, 0);
  assert.equal(dead.z, 0);

  const clamped = computeAnalogStickVector(120, 0, 50, 0.14);
  assert.equal(clamped.active, true);
  assert.ok(Math.abs(clamped.x - 1) < 1e-6);
  assert.ok(Math.abs(clamped.z) < 1e-6);
  assert.ok(Math.abs(clamped.mag - 1) < 1e-6);

  const mid = computeAnalogStickVector(0, -28.5, 50, 0.14);
  assert.equal(mid.active, true);
  assert.ok(mid.z < -0.4 && mid.z > -0.6);
  assert.ok(Math.abs(mid.x) < 1e-6);
});
