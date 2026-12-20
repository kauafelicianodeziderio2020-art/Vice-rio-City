export type NpcPersonality = 'calmo' | 'medroso' | 'esquentado' | 'corajoso';
export type NpcRole = 'civilian' | 'capanga' | 'police' | 'contact';

export type NpcBehavior =
  | 'walk'
  | 'idle'
  | 'chat'
  | 'phone'
  | 'wait'
  | 'cross'
  | 'reactHorn'
  | 'reactPlayer'
  | 'talkToPlayer'
  | 'flee'
  | 'cower'
  | 'aiming'
  | 'ko';

export type NpcLodTier = 'near' | 'mid' | 'far';

export interface Waypoint2D {
  x: number;
  z: number;
}

export interface Point2D {
  x: number;
  z: number;
}

export interface NpcStateData {
  behavior: NpcBehavior;
  baseBehavior: 'walk' | 'chat' | 'wait' | 'vendor';
  personality: NpcPersonality;
  role: NpcRole;
  hp: number;
  maxHp: number;
  timer: number;
  waypointIndex: number;
  speed: number;
}

export const NPC_LOD_NEAR_DIST = 36;
export const NPC_LOD_MID_DIST = 86;

export function computeNpcLodTier(
  distSq: number,
  nearDist = NPC_LOD_NEAR_DIST,
  midDist = NPC_LOD_MID_DIST,
): NpcLodTier {
  if (distSq <= nearDist * nearDist) return 'near';
  if (distSq <= midDist * midDist) return 'mid';
  return 'far';
}

export function isCrosswalkBlockedByVehicle(
  probeX: number,
  probeZ: number,
  vehicles: readonly Point2D[],
  clearance = 4.6,
): boolean {
  const rSq = clearance * clearance;
  for (let i = 0; i < vehicles.length; i++) {
    const dx = vehicles[i].x - probeX;
    const dz = vehicles[i].z - probeZ;
    if (dx * dx + dz * dz < rSq) return true;
  }
  return false;
}

export function computeNpcSeparation(
  positions: readonly Point2D[],
  selfIndex: number,
  minDist: number,
  out: Point2D,
): void {
  out.x = 0;
  out.z = 0;
  const self = positions[selfIndex];
  if (!self) return;
  const minDistSq = minDist * minDist;

  for (let i = 0; i < positions.length; i++) {
    if (i === selfIndex) continue;
    const other = positions[i];
    const dx = self.x - other.x;
    const dz = self.z - other.z;
    const dSq = dx * dx + dz * dz;
    if (dSq > 1e-6 && dSq < minDistSq) {
      const d = Math.sqrt(dSq);
      const strength = (minDist - d) / minDist;
      out.x += (dx / d) * strength;
      out.z += (dz / d) * strength;
    }
  }
}

/** Picks personality-appropriate reaction to nearby gunfire or carjacking. */
export function reactionForThreat(
  personality: NpcPersonality,
  role: NpcRole,
  threatKind: 'gunshot' | 'carjack',
): NpcBehavior {
  if (role === 'contact') return 'cower';
  if (role === 'capanga' || role === 'police') return 'aiming';
  if (threatKind === 'carjack') {
    if (personality === 'esquentado' || personality === 'corajoso') return 'reactHorn';
    return 'flee';
  }
  if (personality === 'medroso') return 'cower';
  if (personality === 'corajoso') return 'reactPlayer';
  return 'flee';
}

export function stepNpcBehaviorTimer(
  state: NpcStateData,
  dt: number,
  roll: number,
): NpcBehavior {
  if (state.behavior === 'ko') return 'ko';

  state.timer -= dt;
  if (state.timer > 0) return state.behavior;

  if (state.baseBehavior === 'chat') {
    state.behavior = roll > 0.25 ? 'chat' : 'idle';
    state.timer = 4 + roll * 5;
    return state.behavior;
  }

  if (state.baseBehavior === 'wait') {
    state.behavior = roll > 0.35 ? 'wait' : 'phone';
    state.timer = 4 + roll * 6;
    return state.behavior;
  }

  if (state.baseBehavior === 'vendor') {
    state.behavior = roll > 0.4 ? 'chat' : 'idle';
    state.timer = 3.5 + roll * 4.5;
    return state.behavior;
  }

  if (state.behavior === 'walk' || state.behavior === 'cross') {
    if (roll < 0.18) {
      state.behavior = 'phone';
      state.timer = 3.2 + roll * 14;
    } else if (roll < 0.32) {
      state.behavior = 'idle';
      state.timer = 2.0 + roll * 8;
    } else {
      state.behavior = 'walk';
      state.timer = 5 + roll * 6;
    }
  } else {
    state.behavior = 'walk';
    state.timer = 6 + roll * 8;
  }

  return state.behavior;
}

/**
 * Pure priority rule for manual [E] interaction prompts (never auto-opened!).
 * Mission contacts and campaign objectives always outrank generic NPCs, shops, or props.
 */
export type PromptPriorityKind =
  | 'campaign_npc'
  | 'story_npc'
  | 'mission_contact'
  | 'campaign_objective'
  | 'mission_objective'
  | 'pickup'
  | 'interior_enter'
  | 'interior_exit'
  | 'door'
  | 'garage'
  | 'repair'
  | 'shop'
  | 'property'
  | 'race'
  | 'courier'
  | 'activity'
  | 'vehicle'
  | 'npc'
  | 'landmark'
  | 'prop';

const PROMPT_PRIORITY_WEIGHT: Record<PromptPriorityKind, number> = {
  mission_objective: 112,
  campaign_objective: 110,
  campaign_npc: 105,
  story_npc: 102,
  mission_contact: 100,
  pickup: 92,
  interior_enter: 84,
  interior_exit: 84,
  door: 80,
  garage: 76,
  repair: 74,
  shop: 72,
  property: 70,
  race: 66,
  courier: 66,
  activity: 65,
  vehicle: 60,
  npc: 55,
  landmark: 45,
  prop: 40,
};

export function selectHighestPriorityPrompt<T extends { kind: string; distance?: number }>(
  candidates: readonly (T | null | undefined)[],
): T | null {
  let best: T | null = null;
  let bestScore = -1;
  let bestDist = Infinity;
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (!c) continue;
    const score = PROMPT_PRIORITY_WEIGHT[c.kind as PromptPriorityKind] ?? 10;
    const dist = typeof c.distance === 'number' && Number.isFinite(c.distance) ? c.distance : Infinity;
    if (score > bestScore || (score === bestScore && dist < bestDist)) {
      bestScore = score;
      bestDist = dist;
      best = c;
    }
  }
  return best;
}

/** Determines whether a civilian NPC within line of sight can call 190 on a witnessed crime. */
export function shouldWitnessCallPolice(
  role: NpcRole,
  behavior: NpcBehavior,
  personality: NpcPersonality,
  distToCrime: number,
  threatKind: 'gunshot' | 'carjack',
): boolean {
  if (role !== 'civilian' || behavior === 'ko') return false;
  const maxDist = threatKind === 'gunshot' ? 36 : 22;
  if (distToCrime > maxDist) return false;
  // Calm & fearful civilians are much more likely to phone PMVR 190
  if (personality === 'calmo' || personality === 'medroso') return true;
  return threatKind === 'gunshot' && distToCrime < 24;
}

