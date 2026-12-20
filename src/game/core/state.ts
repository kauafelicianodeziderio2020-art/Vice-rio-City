import type { GameState } from './types';

export type GameStateAction =
  | 'finishIntro'
  | 'replayIntro'
  | 'start'
  | 'pause'
  | 'resume'
  | 'togglePause'
  | 'returnTitle';

export function resolveInitialGameState(search: string): GameState {
  if (!search) return 'intro';
  const params = new URLSearchParams(search);
  if (params.get('autostart') === '1') return 'playing';
  if (params.get('skipintro') === '1') return 'title';
  return 'intro';
}

export function transitionGameState(current: GameState, action: GameStateAction): GameState {
  switch (action) {
    case 'finishIntro':
      return current === 'intro' ? 'title' : current;
    case 'replayIntro':
      return current === 'title' ? 'intro' : current;
    case 'start':
      return current === 'title' ? 'playing' : current;
    case 'pause':
      return current === 'playing' ? 'paused' : current;
    case 'resume':
      return current === 'paused' || current === 'map' ? 'playing' : current;
    case 'togglePause':
      if (current === 'playing') return 'paused';
      if (current === 'paused' || current === 'map') return 'playing';
      return current;
    case 'returnTitle':
      return current === 'paused' ||
        current === 'map' ||
        current === 'playing' ||
        current === 'intro'
        ? 'title'
        : current;
  }
}

export function formatZoomPercent(zoomNormalized: number): number {
  const clamped = Math.max(0, Math.min(1, zoomNormalized));
  // 0 = closest GTA over-the-shoulder (140%), 1 = farthest (60%)
  return Math.round(140 - clamped * 80);
}
