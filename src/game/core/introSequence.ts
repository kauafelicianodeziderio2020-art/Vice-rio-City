export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface IntroShotSpec {
  id: string;
  duration: number;
  kicker: string;
  caption: string;
  showTitle: boolean;
  startPos: Vec3Tuple;
  endPos: Vec3Tuple;
  startTarget: Vec3Tuple;
  endTarget: Vec3Tuple;
  fov: number;
}

export interface IntroSample {
  finished: boolean;
  shotIndex: number;
  shot: IntroShotSpec;
  localT: number;
  progress: number;
  fadeOpacity: number;
  pos: Vec3Tuple;
  target: Vec3Tuple;
  fov: number;
}

/**
 * Four-shot real-time 3D opening sequence for City Stories: Vice Rio City.
 * Runs directly on the live city scene (zero external video assets) with
 * moving traffic, pedestrians, surf, and traffic lights.
 */
export const INTRO_SHOTS: readonly IntroShotSpec[] = [
  {
    id: 'orla-copabacana',
    duration: 3.6,
    kicker: 'Praia de Copabacana',
    caption: 'Sol das quatro, calçadão movimentado e um trânsito com opinião própria.',
    showTitle: false,
    startPos: { x: 26, y: 6.8, z: 22 },
    endPos: { x: -12, y: 7.4, z: 19 },
    startTarget: { x: 2, y: 3.8, z: -16 },
    endTarget: { x: -24, y: 4.5, z: -18 },
    fov: 50,
  },
  {
    id: 'centro-e-porto',
    duration: 3.8,
    kicker: 'Centro & Porto',
    caption: 'Seis regiões conectadas para explorar — da orla aos galpões, do comércio popular à praça.',
    showTitle: false,
    startPos: { x: -82, y: 15.5, z: -34 },
    endPos: { x: 18, y: 13.0, z: -38 },
    startTarget: { x: -28, y: 5.5, z: -64 },
    endTarget: { x: 34, y: 7.0, z: -66 },
    fov: 52,
  },
  {
    id: 'morro-mirante',
    duration: 3.6,
    kicker: 'Morro do Wi-Fi Fraco',
    caption: 'Ruas vivas, moradores com rotina e situações improváveis em cada esquina.',
    showTitle: false,
    startPos: { x: -8, y: 14.5, z: -116 },
    endPos: { x: 10, y: 13.2, z: -108 },
    startTarget: { x: 4, y: 4.5, z: -22 },
    endTarget: { x: 20, y: 3.5, z: 10 },
    fov: 54,
  },
  {
    id: 'caio-title-reveal',
    duration: 4.4,
    kicker: 'Mundo aberto',
    caption: 'Explore livremente a paródia carioca de City Stories: Vice Rio City.',
    showTitle: true,
    startPos: { x: 4.6, y: 2.35, z: 10.6 },
    endPos: { x: -14.5, y: 6.2, z: 17.0 },
    startTarget: { x: 0.4, y: 1.45, z: 4.5 },
    endTarget: { x: 15.5, y: 5.2, z: -18.5 },
    fov: 48,
  },
];

export const INTRO_TOTAL_DURATION = INTRO_SHOTS.reduce((sum, s) => sum + s.duration, 0);

function easeInOutSine(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function sampleIntroSequence(elapsed: number): IntroSample {
  const clamped = Math.max(0, elapsed);
  const progress = Math.min(1, clamped / INTRO_TOTAL_DURATION);
  const finished = clamped >= INTRO_TOTAL_DURATION;

  let accum = 0;
  let shotIndex = INTRO_SHOTS.length - 1;
  let localElapsed = INTRO_SHOTS[shotIndex].duration;

  for (let i = 0; i < INTRO_SHOTS.length; i++) {
    const dur = INTRO_SHOTS[i].duration;
    if (clamped < accum + dur) {
      shotIndex = i;
      localElapsed = clamped - accum;
      break;
    }
    accum += dur;
  }

  const shot = INTRO_SHOTS[shotIndex];
  const localT = Math.max(0, Math.min(1, localElapsed / shot.duration));
  const eased = easeInOutSine(localT);

  // Smooth warm-basalt dissolve at the start/end of each cut (no fade-out on final frame -> seamless into title)
  const fadeDur = 0.42;
  let fadeOpacity = 0;
  if (localElapsed < fadeDur) {
    fadeOpacity = Math.max(fadeOpacity, 1 - localElapsed / fadeDur);
  }
  const isLast = shotIndex === INTRO_SHOTS.length - 1;
  if (!isLast && shot.duration - localElapsed < fadeDur) {
    fadeOpacity = Math.max(fadeOpacity, 1 - (shot.duration - localElapsed) / fadeDur);
  }

  return {
    finished,
    shotIndex,
    shot,
    localT,
    progress,
    fadeOpacity: Math.max(0, Math.min(1, fadeOpacity)),
    pos: {
      x: lerp(shot.startPos.x, shot.endPos.x, eased),
      y: lerp(shot.startPos.y, shot.endPos.y, eased),
      z: lerp(shot.startPos.z, shot.endPos.z, eased),
    },
    target: {
      x: lerp(shot.startTarget.x, shot.endTarget.x, eased),
      y: lerp(shot.startTarget.y, shot.endTarget.y, eased),
      z: lerp(shot.startTarget.z, shot.endTarget.z, eased),
    },
    fov: shot.fov,
  };
}
