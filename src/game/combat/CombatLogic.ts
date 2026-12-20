import type { WeaponHudSnapshot, WeaponId } from '../core/types';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  role: string;
  damage: number;
  range: number;
  fireInterval: number;
  reloadTime: number;
  magSize: number;
  startReserve: number;
  pellets: number;
  spreadRad: number;
  automatic: boolean;
  recoilKick: number;
  heatPerShot: number;
}

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  unarmed: {
    id: 'unarmed',
    name: 'Mãos Livres',
    role: 'Explorar & Interagir',
    damage: 18,
    range: 2.2,
    fireInterval: 0.45,
    reloadTime: 0,
    magSize: 0,
    startReserve: 0,
    pellets: 1,
    spreadRad: 0,
    automatic: false,
    recoilKick: 0.1,
    heatPerShot: 0,
  },
  pistol: {
    id: 'pistol',
    name: 'Pistola Caneta 9',
    role: 'Precisa · Semi-auto',
    damage: 34,
    range: 34,
    fireInterval: 0.28,
    reloadTime: 1.05,
    magSize: 12,
    startReserve: 60,
    pellets: 1,
    spreadRad: 0.025,
    automatic: false,
    recoilKick: 0.25,
    heatPerShot: 14,
  },
  smg: {
    id: 'smg',
    name: 'Sub Rajadinha 38',
    role: 'Rajada rápida · Média dist.',
    damage: 20,
    range: 28,
    fireInterval: 0.095,
    reloadTime: 1.35,
    magSize: 28,
    startReserve: 140,
    pellets: 1,
    spreadRad: 0.065,
    automatic: true,
    recoilKick: 0.16,
    heatPerShot: 9,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Escopeta Tira-Teima 12',
    role: 'Curta dist. · Alto impacto',
    damage: 22,
    range: 19,
    fireInterval: 0.72,
    reloadTime: 1.55,
    magSize: 6,
    startReserve: 30,
    pellets: 5,
    spreadRad: 0.13,
    automatic: false,
    recoilKick: 0.55,
    heatPerShot: 24,
  },
};

export const WEAPON_ORDER: readonly WeaponId[] = ['unarmed', 'pistol', 'smg', 'shotgun'];

export interface WeaponInventorySlot {
  ammoInMag: number;
  reserveAmmo: number;
}

export interface CombatState {
  activeWeapon: WeaponId;
  slots: Record<WeaponId, WeaponInventorySlot>;
  aiming: boolean;
  fireCooldown: number;
  reloading: boolean;
  reloadTimer: number;
  drawTimer: number;
  recoilAmount: number;
  lockedTargetId: string | null;
}

export function createCombatState(): CombatState {
  return {
    activeWeapon: 'unarmed',
    slots: {
      unarmed: { ammoInMag: 0, reserveAmmo: 0 },
      pistol: { ammoInMag: WEAPON_SPECS.pistol.magSize, reserveAmmo: WEAPON_SPECS.pistol.startReserve },
      smg: { ammoInMag: WEAPON_SPECS.smg.magSize, reserveAmmo: WEAPON_SPECS.smg.startReserve },
      shotgun: { ammoInMag: WEAPON_SPECS.shotgun.magSize, reserveAmmo: WEAPON_SPECS.shotgun.startReserve },
    },
    aiming: false,
    fireCooldown: 0,
    reloading: false,
    reloadTimer: 0,
    drawTimer: 0,
    recoilAmount: 0,
    lockedTargetId: null,
  };
}

export function selectWeapon(state: CombatState, id: WeaponId): boolean {
  if (state.activeWeapon === id) return false;
  state.activeWeapon = id;
  state.reloading = false;
  state.reloadTimer = 0;
  state.drawTimer = id === 'unarmed' ? 0.15 : 0.28;
  // Equipping or switching weapons NEVER forces aiming on — aiming requires explicit input!
  state.aiming = false;
  state.lockedTargetId = null;
  return true;
}

export function startReload(state: CombatState): boolean {
  const spec = WEAPON_SPECS[state.activeWeapon];
  if (spec.id === 'unarmed' || state.reloading) return false;
  const slot = state.slots[spec.id];
  if (slot.ammoInMag >= spec.magSize || slot.reserveAmmo <= 0) return false;
  state.reloading = true;
  state.reloadTimer = spec.reloadTime;
  return true;
}

export function stepCombatTimers(state: CombatState, dt: number): { reloadFinished: boolean } {
  let reloadFinished = false;
  if (state.fireCooldown > 0) state.fireCooldown = Math.max(0, state.fireCooldown - dt);
  if (state.drawTimer > 0) state.drawTimer = Math.max(0, state.drawTimer - dt);
  if (state.recoilAmount > 0) state.recoilAmount = Math.max(0, state.recoilAmount - dt * 3.8);

  if (state.reloading) {
    state.reloadTimer -= dt;
    if (state.reloadTimer <= 0) {
      const spec = WEAPON_SPECS[state.activeWeapon];
      const slot = state.slots[spec.id];
      const need = spec.magSize - slot.ammoInMag;
      const load = Math.min(need, slot.reserveAmmo);
      slot.ammoInMag += load;
      slot.reserveAmmo -= load;
      state.reloading = false;
      state.reloadTimer = 0;
      reloadFinished = true;
    }
  }
  return { reloadFinished };
}

export function tryConsumeShot(state: CombatState): boolean {
  const spec = WEAPON_SPECS[state.activeWeapon];
  if (spec.id === 'unarmed') return false;
  if (state.reloading || state.fireCooldown > 0 || state.drawTimer > 0.08) return false;
  const slot = state.slots[spec.id];
  if (slot.ammoInMag <= 0) {
    startReload(state);
    return false;
  }
  slot.ammoInMag--;
  state.fireCooldown = spec.fireInterval;
  state.recoilAmount = Math.min(1, state.recoilAmount + spec.recoilKick);
  return true;
}

export function toWeaponHudSnapshot(state: CombatState): WeaponHudSnapshot {
  const spec = WEAPON_SPECS[state.activeWeapon];
  const slot = state.slots[spec.id];
  const reloadProgress =
    state.reloading && spec.reloadTime > 0
      ? Math.max(0, Math.min(1, 1 - state.reloadTimer / spec.reloadTime))
      : 0;
  return {
    id: spec.id,
    name: spec.name,
    role: spec.role,
    ammoInMag: slot.ammoInMag,
    magSize: spec.magSize,
    reserveAmmo: slot.reserveAmmo,
    reloading: state.reloading,
    reloadProgress,
    aiming: state.aiming,
    hasLockOn: Boolean(state.lockedTargetId),
  };
}

export interface TargetCandidate {
  id: string;
  x: number;
  y: number;
  z: number;
  priority: number; // higher for hostile capangas / police
}

/**
 * Pure GTA-style lock-on target selector honoring range, forward camera cone,
 * and an external line-of-sight predicate so lock-on never penetrates walls.
 */
export function selectLockOnTarget(
  originX: number,
  originZ: number,
  lookDirX: number,
  lookDirZ: number,
  range: number,
  candidates: readonly TargetCandidate[],
  hasLineOfSight: (x1: number, z1: number, x2: number, z2: number) => boolean,
  currentId: string | null = null,
  cycleNext = false,
): TargetCandidate | null {
  const scored: { cand: TargetCandidate; score: number }[] = [];
  const maxSq = range * range;
  const minDot = 0.25; // generous GTA cone (~75° half-angle)

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const dx = c.x - originX;
    const dz = c.z - originZ;
    const dSq = dx * dx + dz * dz;
    if (dSq > maxSq || dSq < 0.64) continue;
    const d = Math.sqrt(dSq);
    const dot = (dx / d) * lookDirX + (dz / d) * lookDirZ;
    if (dot < minDot) continue;
    if (!hasLineOfSight(originX, originZ, c.x, c.z)) continue;
    const score = dot * 2.2 - (d / range) * 1.15 + c.priority * 0.95;
    scored.push({ cand: c, score });
  }

  if (scored.length === 0) return null;
  scored.sort((a, b) => b.score - a.score);

  if (cycleNext && currentId) {
    const idx = scored.findIndex((s) => s.cand.id === currentId);
    if (idx >= 0) {
      return scored[(idx + 1) % scored.length].cand;
    }
  } else if (currentId) {
    const keep = scored.find((s) => s.cand.id === currentId);
    if (keep) return keep.cand;
  }

  return scored[0].cand;
}
