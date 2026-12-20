export type PoliceOfficerState =
  | 'disembarking'
  | 'pursue'
  | 'flank'
  | 'aim_fire'
  | 'return_cruiser'
  | 'down';

export interface PoliceOccurrence {
  id: string;
  kind: 'gunshot' | 'carjack' | 'assault' | 'high_speed';
  x: number;
  z: number;
  timestamp: number;
  reportedByWitness: boolean;
}

/** Scales maximum simultaneously deployed PMVR on-foot officers by wanted level (0..5). */
export function maxOfficersForWanted(wantedStars: number): number {
  const s = Math.max(0, Math.min(5, Math.floor(wantedStars)));
  if (s === 0) return 0;
  if (s === 1) return 2;
  if (s === 2) return 3;
  if (s === 3) return 4;
  if (s === 4) return 6;
  return 8;
}

/** Determines whether an arriving patrol cruiser should park and disembark uniformed officers. */
export function shouldOfficerDisembark(
  cruiserDistToTarget: number,
  cruiserSpeed: number,
  wantedStars: number,
  alreadyDisembarked: boolean,
): boolean {
  if (alreadyDisembarked || wantedStars <= 0) return false;
  return cruiserDistToTarget <= 26 && Math.abs(cruiserSpeed) <= 13.5;
}

/** Spreads police officers into a coordinated surrounding arc around the player position. */
export function computeTacticalSlot(
  targetX: number,
  targetZ: number,
  officerIndex: number,
  totalOfficers: number,
  desiredRadius = 11.5,
): { x: number; z: number } {
  const count = Math.max(1, totalOfficers);
  const baseAngle = ((officerIndex % count) / count) * Math.PI * 2 + 0.35;
  const ringOffset = Math.floor(officerIndex / count) * 3.0;
  const r = desiredRadius + ringOffset;
  return {
    x: targetX + Math.sin(baseAngle) * r,
    z: targetZ + Math.cos(baseAngle) * r,
  };
}

/** Pure tactical state transition for an active PMVR officer on foot. */
export function evaluatePoliceState(params: {
  current: PoliceOfficerState;
  disembarkT: number;
  hp: number;
  wantedStars: number;
  distToPlayer: number;
  hasLos: boolean;
  underFireCooldown: number;
}): PoliceOfficerState {
  if (params.hp <= 0) return 'down';
  if (params.wantedStars <= 0) return 'return_cruiser';
  if (params.current === 'disembarking' && params.disembarkT < 1) {
    return 'disembarking';
  }
  if (params.underFireCooldown > 0 && params.distToPlayer < 26) {
    return 'flank';
  }
  if (params.hasLos && params.distToPlayer <= 34 && params.distToPlayer >= 4.5) {
    return 'aim_fire';
  }
  if (params.distToPlayer < 4.5 && params.hasLos) {
    return 'flank';
  }
  return 'pursue';
}

export function canOfficerFire(params: {
  state: PoliceOfficerState;
  fireCooldown: number;
  hasLos: boolean;
  distToPlayer: number;
  wantedStars: number;
}): boolean {
  if (params.wantedStars <= 0) return false;
  if (params.state !== 'aim_fire' && params.state !== 'flank') return false;
  if (params.fireCooldown > 0 || !params.hasLos) return false;
  const maxRange = 28 + Math.min(5, params.wantedStars) * 3.2;
  return params.distToPlayer >= 2.2 && params.distToPlayer <= maxRange;
}

export function officerFireInterval(wantedStars: number): number {
  const s = Math.max(1, Math.min(5, wantedStars));
  return Math.max(0.65, 1.55 - s * 0.17);
}

export function officerDamagePerHit(wantedStars: number): number {
  const s = Math.max(1, Math.min(5, wantedStars));
  return 4 + s * 1.6;
}

/** Witness 190 call eligibility check — prevents spam and ensures crime was actually witnessed. */
export function isWitnessCallEligible(
  crimeKind: PoliceOccurrence['kind'],
  witnessDist: number,
  lastCallTime: number,
  now: number,
  minCooldownSec = 8,
): boolean {
  if (now - lastCallTime < minCooldownSec) return false;
  const maxDist = crimeKind === 'gunshot' ? 38 : crimeKind === 'assault' ? 28 : 22;
  return witnessDist <= maxDist;
}
