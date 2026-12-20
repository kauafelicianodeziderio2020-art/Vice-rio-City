export type ControlModePreference = 'auto' | 'desktop' | 'mobile';

export interface DeviceEnvSnapshot {
  hasCoarsePointer: boolean;
  maxTouchPoints: number;
  innerWidth: number;
  innerHeight: number;
  userAgent: string;
  search?: string;
}

export interface AnalogStickResult {
  x: number;
  z: number;
  mag: number;
  active: boolean;
}

const CONTROL_MODE_STORAGE_KEY = 'vice_rio_control_mode_v1';
const MOBILE_UA_RE = /android|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile/i;

/**
 * Pure heuristic detecting whether the current runtime is a phone/tablet touch device.
 * Desktop narrow windows WITHOUT touch/coarse pointer remain 'desktop'.
 */
export function detectMobileDevice(env: DeviceEnvSnapshot): boolean {
  if (env.search) {
    const params = new URLSearchParams(env.search);
    if (params.get('mobile') === '1') return true;
    if (params.get('desktop') === '1') return false;
  }

  if (MOBILE_UA_RE.test(env.userAgent)) {
    return true;
  }

  const shortestSide = Math.min(env.innerWidth, env.innerHeight);
  if (env.hasCoarsePointer && env.maxTouchPoints > 0) {
    return true;
  }

  if (env.maxTouchPoints > 0 && shortestSide <= 560) {
    return true;
  }

  if (env.hasCoarsePointer && env.innerWidth <= 920) {
    return true;
  }

  return false;
}

export function resolveEffectiveMobile(
  preference: ControlModePreference,
  env: DeviceEnvSnapshot,
): boolean {
  if (preference === 'mobile') return true;
  if (preference === 'desktop') return false;
  return detectMobileDevice(env);
}

export function readDeviceEnvSnapshot(): DeviceEnvSnapshot {
  if (typeof window === 'undefined') {
    return {
      hasCoarsePointer: false,
      maxTouchPoints: 0,
      innerWidth: 1280,
      innerHeight: 720,
      userAgent: '',
      search: '',
    };
  }
  const hasCoarsePointer =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(any-pointer: coarse)').matches
      : false;
  return {
    hasCoarsePointer,
    maxTouchPoints: typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent || '' : '',
    search: window.location.search,
  };
}

export function loadControlModePreference(): ControlModePreference {
  if (typeof window === 'undefined') return 'auto';
  const params = new URLSearchParams(window.location.search);
  if (params.get('mobile') === '1') return 'mobile';
  if (params.get('desktop') === '1') return 'desktop';
  try {
    const raw = window.localStorage.getItem(CONTROL_MODE_STORAGE_KEY);
    if (raw === 'mobile' || raw === 'desktop' || raw === 'auto') return raw;
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

export function saveControlModePreference(pref: ControlModePreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONTROL_MODE_STORAGE_KEY, pref);
  } catch {
    // ignore storage errors
  }
}

/**
 * Computes normalized analog stick axes with radial clamping and smooth deadzone ramp.
 */
export function computeAnalogStickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.14,
): AnalogStickResult {
  const radius = Math.max(1, maxRadius);
  const rawDist = Math.hypot(dx, dy);
  const rawMag = Math.min(1, rawDist / radius);
  if (rawMag <= deadzone || rawDist < 1e-4) {
    return { x: 0, z: 0, mag: 0, active: false };
  }
  const scaledMag = (rawMag - deadzone) / (1 - deadzone);
  const nx = dx / rawDist;
  const nz = dy / rawDist;
  return {
    x: nx * scaledMag,
    z: nz * scaledMag,
    mag: scaledMag,
    active: true,
  };
}
