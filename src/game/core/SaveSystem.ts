import type { EconomyTransaction } from '../economy/EconomySystem';
import type { CampaignState } from '../missions/CampaignSystem';
import type { StoryState } from '../missions/StorySystem';
import type { StoredVehicleEntry } from '../vehicles/DrivingLogic';
import type { TimeOfDayPreset, WeaponId } from './types';

export const SAVE_STORAGE_KEY = 'vice_rio_save_v7';
const LEGACY_V6_STORAGE_KEY = 'vice_rio_save_v6';
const LEGACY_V5_STORAGE_KEY = 'vice_rio_save_v5';
export const SAVE_SCHEMA_VERSION = 7;

export interface GameSaveData {
  version: number;
  savedAt: number;
  cash: number;
  totalEarned: number;
  totalSpent: number;
  transactions: EconomyTransaction[];
  reputation: number;
  activitiesCompleted: number;
  ownedProperties: string[];
  garageEntries: StoredVehicleEntry[];
  story: StoryState;
  campaign?: CampaignState;
  visitedDistricts: string[];
  timeOfDay: TimeOfDayPreset;
  autoCycleTime?: boolean;
  musicEnabled?: boolean;
  collectibles?: string[];
  mouseSensitivity: number;
  maxHealth: number;
  safePos: { x: number; z: number; yaw: number };
  ammoReserve: Record<Exclude<WeaponId, 'unarmed'>, number>;
}

export function saveGameToStorage(data: GameSaveData): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const payload: GameSaveData = {
      ...data,
      version: SAVE_SCHEMA_VERSION,
      savedAt: Date.now(),
    };
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

function parseValidSave(raw: string | null, expectedVersion: number): Partial<GameSaveData> | null {
  if (!raw) return null;
  const parsed = JSON.parse(raw) as Partial<GameSaveData>;
  if (
    parsed &&
    typeof parsed === 'object' &&
    parsed.version === expectedVersion &&
    typeof parsed.cash === 'number' &&
    Number.isFinite(parsed.cash)
  ) {
    return parsed;
  }
  return null;
}

export function loadGameFromStorage(): GameSaveData | null {
  if (typeof window === 'undefined') return null;
  try {
    const current = parseValidSave(window.localStorage.getItem(SAVE_STORAGE_KEY), SAVE_SCHEMA_VERSION);
    if (current) {
      return current as GameSaveData;
    }

    // Seamless migration from Phase 6 (v6) or Phase 5 (v5) -> v7
    const legacy =
      parseValidSave(window.localStorage.getItem(LEGACY_V6_STORAGE_KEY), 6) ??
      parseValidSave(window.localStorage.getItem(LEGACY_V5_STORAGE_KEY), 5);
    if (!legacy) return null;

    const migrated: GameSaveData = {
      ...(legacy as GameSaveData),
      version: SAVE_SCHEMA_VERSION,
      savedAt: Date.now(),
      collectibles: Array.isArray(legacy.collectibles) ? legacy.collectibles : [],
      autoCycleTime: typeof legacy.autoCycleTime === 'boolean' ? legacy.autoCycleTime : false,
      musicEnabled: typeof legacy.musicEnabled === 'boolean' ? legacy.musicEnabled : false,
    };
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(migrated));
    return migrated;
  } catch {
    return null;
  }
}

export function clearGameSave(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_V6_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_V5_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
