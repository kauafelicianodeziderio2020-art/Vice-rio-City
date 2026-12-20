import type { WantedHudSnapshot } from '../core/types';

export type CrimeEvent =
  | 'gunshot'
  | 'carjack'
  | 'hitNpc'
  | 'attackPolice'
  | 'missionSteal';

const CRIME_HEAT: Record<CrimeEvent, number> = {
  gunshot: 24,
  carjack: 46,
  hitNpc: 38,
  attackPolice: 68,
  missionSteal: 115,
};

export interface WantedState {
  heat: number; // 0..500
  stars: number; // 0..5
  evading: boolean;
  evadeTimer: number; // seconds without LOS before heat cools down
}

export function createWantedState(): WantedState {
  return {
    heat: 0,
    stars: 0,
    evading: false,
    evadeTimer: 0,
  };
}

export function computeStarsFromHeat(heat: number): number {
  if (heat >= 420) return 5;
  if (heat >= 310) return 4;
  if (heat >= 210) return 3;
  if (heat >= 105) return 2;
  if (heat >= 36) return 1;
  return 0;
}

export function addCrimeHeat(state: WantedState, event: CrimeEvent, multiplier = 1): number {
  const prevStars = state.stars;
  state.heat = Math.min(500, state.heat + CRIME_HEAT[event] * multiplier);
  state.stars = computeStarsFromHeat(state.heat);
  state.evading = false;
  state.evadeTimer = 14 + state.stars * 3.5;
  return state.stars - prevStars;
}

export function setWantedStars(state: WantedState, stars: number): void {
  const clamped = Math.max(0, Math.min(5, Math.floor(stars)));
  const thresholds = [0, 55, 130, 230, 330, 440];
  state.heat = thresholds[clamped];
  state.stars = clamped;
  state.evading = false;
  state.evadeTimer = clamped > 0 ? 14 + clamped * 3.5 : 0;
}

export function clearWanted(state: WantedState): void {
  state.heat = 0;
  state.stars = 0;
  state.evading = false;
  state.evadeTimer = 0;
}

export function stepWanted(
  state: WantedState,
  dt: number,
  seenByPolice: boolean,
): { starsChanged: boolean } {
  if (state.stars === 0 && state.heat <= 0) return { starsChanged: false };

  const prev = state.stars;
  if (seenByPolice) {
    state.evading = false;
    state.evadeTimer = 12 + state.stars * 3.5;
  } else {
    state.evading = true;
    state.evadeTimer = Math.max(0, state.evadeTimer - dt);
    if (state.evadeTimer <= 0) {
      const decayRate = 24;
      state.heat = Math.max(0, state.heat - decayRate * dt);
      state.stars = computeStarsFromHeat(state.heat);
      if (state.stars === 0) {
        state.heat = 0;
        state.evading = false;
      }
    }
  }
  return { starsChanged: prev !== state.stars };
}

export function toWantedHudSnapshot(state: WantedState): WantedHudSnapshot {
  return {
    stars: state.stars,
    evading: state.evading,
    heat: Math.round(state.heat),
  };
}
