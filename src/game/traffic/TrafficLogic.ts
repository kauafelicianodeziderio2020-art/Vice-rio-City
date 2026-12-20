import { HORIZONTAL_ROADS, VERTICAL_ROADS } from '../world/CityLayout';

export type CardinalDir = 'E' | 'W' | 'N' | 'S';
export type RoadAxisDir = 'EW' | 'NS';
export type TrafficLightState = 'green' | 'yellow' | 'red';

export const SIGNAL_CYCLE_SECONDS = 24;

/**
 * Pure 24-second two-phase traffic signal timing:
 * - 0..9s: EW green, NS red
 * - 9..11s: EW yellow, NS red
 * - 11..12s: all red clearance
 * - 12..21s: NS green, EW red
 * - 21..23s: NS yellow, EW red
 * - 23..24s: all red clearance
 */
export function getIntersectionSignal(
  elapsed: number,
  phaseOffset: number,
  axis: RoadAxisDir,
): TrafficLightState {
  const t = (((elapsed + phaseOffset) % SIGNAL_CYCLE_SECONDS) + SIGNAL_CYCLE_SECONDS) % SIGNAL_CYCLE_SECONDS;
  if (axis === 'EW') {
    if (t < 9) return 'green';
    if (t < 11) return 'yellow';
    return 'red';
  }
  if (t >= 12 && t < 21) return 'green';
  if (t >= 21 && t < 23) return 'yellow';
  return 'red';
}

export function dirAxis(dir: CardinalDir): RoadAxisDir {
  return dir === 'E' || dir === 'W' ? 'EW' : 'NS';
}

export function oppositeDir(dir: CardinalDir): CardinalDir {
  switch (dir) {
    case 'E':
      return 'W';
    case 'W':
      return 'E';
    case 'N':
      return 'S';
    case 'S':
      return 'N';
  }
}

export function dirToVector(dir: CardinalDir): { x: number; z: number } {
  switch (dir) {
    case 'E':
      return { x: 1, z: 0 };
    case 'W':
      return { x: -1, z: 0 };
    case 'N':
      return { x: 0, z: -1 };
    case 'S':
      return { x: 0, z: 1 };
  }
}

/** Matches Movement.ts yaw convention where +Z is 0 and atan2(dx, dz) points forward. */
export function dirToYaw(dir: CardinalDir): number {
  switch (dir) {
    case 'S':
      return 0;
    case 'E':
      return Math.PI / 2;
    case 'N':
      return Math.PI;
    case 'W':
      return -Math.PI / 2;
  }
}

/**
 * Returns the Brazilian right-hand-drive lane centerline coordinate for a given
 * travel direction: Z for E/W roads, X for N/S roads.
 */
export function laneCoordForDirection(
  dir: CardinalDir,
  hIndex: number,
  vIndex: number,
): number {
  const h = HORIZONTAL_ROADS[hIndex];
  const v = VERTICAL_ROADS[vIndex];
  switch (dir) {
    case 'E':
      return h.coord + h.laneOffset;
    case 'W':
      return h.coord - h.laneOffset;
    case 'S':
      return v.coord - v.laneOffset;
    case 'N':
      return v.coord + v.laneOffset;
  }
}

/** Returns valid outgoing grid directions from (hIndex, vIndex), avoiding U-turns when possible. */
export function validOutgoingDirs(
  hIndex: number,
  vIndex: number,
  currentDir: CardinalDir,
): CardinalDir[] {
  const maxH = HORIZONTAL_ROADS.length - 1;
  const maxV = VERTICAL_ROADS.length - 1;
  const opp = oppositeDir(currentDir);
  const dirs: CardinalDir[] = [];

  if (vIndex < maxV && 'E' !== opp) dirs.push('E');
  if (vIndex > 0 && 'W' !== opp) dirs.push('W');
  if (hIndex < maxH && 'N' !== opp) dirs.push('N');
  if (hIndex > 0 && 'S' !== opp) dirs.push('S');

  if (dirs.length === 0) {
    dirs.push(opp);
  }
  return dirs;
}

/** Chooses the next direction at an intersection, gently preferring straight flow. */
export function chooseNextDirection(
  hIndex: number,
  vIndex: number,
  currentDir: CardinalDir,
  roll: number,
): CardinalDir {
  const choices = validOutgoingDirs(hIndex, vIndex, currentDir);
  if (choices.length === 1) return choices[0];
  const clamped = Math.max(0, Math.min(0.9999, roll));

  if (choices.includes(currentDir)) {
    if (clamped < 0.56) return currentDir;
    const turns = choices.filter((d) => d !== currentDir);
    const tRoll = (clamped - 0.56) / 0.44;
    return turns[Math.floor(tRoll * turns.length)];
  }

  return choices[Math.floor(clamped * choices.length)];
}

export function nextIntersectionIndex(
  hIndex: number,
  vIndex: number,
  dir: CardinalDir,
): { hIndex: number; vIndex: number } {
  switch (dir) {
    case 'E':
      return { hIndex, vIndex: Math.min(VERTICAL_ROADS.length - 1, vIndex + 1) };
    case 'W':
      return { hIndex, vIndex: Math.max(0, vIndex - 1) };
    case 'N':
      return { hIndex: Math.min(HORIZONTAL_ROADS.length - 1, hIndex + 1), vIndex };
    case 'S':
      return { hIndex: Math.max(0, hIndex - 1), vIndex };
  }
}

export function intersectionIndex(hIndex: number, vIndex: number): number {
  return hIndex * VERTICAL_ROADS.length + vIndex;
}

/**
 * Computes desired cruising/braking speed (m/s) given distance to the upcoming
 * stop line, traffic signal state, nearest lead vehicle bumper gap, and nearest
 * pedestrian/player obstacle gap ahead.
 */
export function computeVehicleTargetSpeed(
  cruiseSpeed: number,
  distToStopLine: number,
  lightState: TrafficLightState,
  gapToLeadVehicle: number,
  gapToObstacle: number,
): number {
  let target = cruiseSpeed;

  // Traffic signal stop line (commit if already past/inside intersection box)
  if ((lightState === 'red' || lightState === 'yellow') && distToStopLine > 0.4 && distToStopLine < 16) {
    if (lightState === 'yellow' && distToStopLine < 3.2) {
      // Clear intersection safely rather than slamming brakes inside crosswalk
    } else if (distToStopLine <= 1.2) {
      return 0;
    } else {
      const ratio = Math.max(0, (distToStopLine - 1.2) / 14.8);
      target = Math.min(target, cruiseSpeed * Math.sqrt(ratio));
    }
  }

  // Headway behind lead vehicle
  if (gapToLeadVehicle < 14) {
    if (gapToLeadVehicle <= 2.4) return 0;
    const ratio = (gapToLeadVehicle - 2.4) / 11.6;
    target = Math.min(target, cruiseSpeed * ratio);
  }

  // Player / pedestrian safety stop
  if (gapToObstacle < 10) {
    if (gapToObstacle <= 2.2) return 0;
    const ratio = (gapToObstacle - 2.2) / 7.8;
    target = Math.min(target, cruiseSpeed * ratio);
  }

  return Math.max(0, target);
}
