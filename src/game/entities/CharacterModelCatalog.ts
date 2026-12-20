export type CharacterPack = 'polymolly' | 'kkyqr';
export type PolymollyVariant = 'detective' | 'pmvr' | 'ceo' | 'protagonist';

export type CanonicalAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'talk'
  | 'wave'
  | 'react'
  | 'threaten'
  | 'combat'
  | 'aim'
  | 'sit'
  | 'drive'
  | 'jump'
  | 'interact'
  | 'ko';

export type FacialMood = 'neutral' | 'happy' | 'talk' | 'angry' | 'surprised' | 'alert';

export interface CharacterModelEntry {
  readonly id: string;
  readonly pack: CharacterPack;
  readonly category: 'polymolly' | 'cast' | 'crowd';
  readonly relativePath: string;
  readonly url: string;
  readonly displayName: string;
  readonly targetHeight: number;
}

export interface ModelAssignment {
  readonly modelId: string;
  readonly url: string;
  readonly relativePath: string;
  readonly pack: CharacterPack;
  readonly variant?: PolymollyVariant;
  readonly targetHeight: number;
  readonly scaleJitter: number;
}

export interface ResolvedClip {
  readonly clip: string;
  readonly loopOnce: boolean;
  readonly tiltKoFallback: boolean;
}

const CAST_IDS = [
  'co_driver_caetano',
  'co_driver_cody',
  'co_driver_fiona',
  'co_driver_ines',
  'co_driver_lucia',
  'driver_academy_head_rafa',
  'farmer_bento',
  'head_mechanic_dito',
  'mentor_zelia',
  'privateer_team_founder_tiao',
  'radio_host_lu',
  'rally_driver_man_01',
  'rally_driver_man_02',
  'rally_driver_man_03',
  'rally_driver_man_04',
  'rally_driver_man_05',
  'rally_driver_man_06',
  'rally_driver_man_07',
  'rally_driver_man_08',
  'rally_driver_woman_01',
  'rally_driver_woman_02',
  'rally_driver_woman_03',
  'rally_driver_woman_04',
  'rally_driver_woman_05',
  'rally_driver_woman_06',
  'rally_driver_woman_07',
  'rally_driver_woman_08',
  'rival_driver_breno',
  'rival_team_owner_augusto',
  'team_boss_rosa',
  'team_director_marta',
] as const;

const CROWD_IDS = [
  'crowd_driver_man_blue_racing_suit',
  'crowd_driver_woman_green_racing_suit',
  'crowd_marshal_man_orange_vest',
  'crowd_marshal_man_red_vest',
  'crowd_mechanic_man_navy_overalls',
  'crowd_mechanic_woman_orange_overalls',
  'crowd_spectator_man_blue_tshirt',
  'crowd_spectator_man_gray_jacket',
  'crowd_spectator_man_green_jacket_bald',
  'crowd_spectator_man_green_jacket_jeans',
  'crowd_spectator_man_navy_suit_tie',
  'crowd_spectator_man_red_shirt_cap',
  'crowd_spectator_man_red_tshirt_shorts',
  'crowd_spectator_man_white_polo',
  'crowd_spectator_man_white_tshirt_beard',
  'crowd_spectator_old_man_blue_polo',
  'crowd_spectator_old_man_green_tshirt_cap',
  'crowd_spectator_old_man_straw_hat',
  'crowd_spectator_old_woman_headscarf',
  'crowd_spectator_old_woman_navy_blazer',
  'crowd_spectator_woman_green_polo',
  'crowd_spectator_woman_pink_tshirt',
  'crowd_spectator_woman_purple_jacket',
  'crowd_worker_man_light_blue_shirt',
] as const;

function prettifyId(id: string): string {
  return id
    .replace(/^crowd_/, '')
    .split('_')
    .map((part) => (part.length > 0 ? part[0].toUpperCase() + part.slice(1) : part))
    .join(' ');
}

const POLYMOLLY_ENTRY: CharacterModelEntry = {
  id: 'pm_detective',
  pack: 'polymolly',
  category: 'polymolly',
  relativePath: 'polymolly/detective.glb',
  url: '/assets/models/characters/polymolly/detective.glb',
  displayName: 'Poly Molly Detective',
  targetHeight: 1.82,
};

export const CHARACTER_MODEL_CATALOG: readonly CharacterModelEntry[] = [
  POLYMOLLY_ENTRY,
  ...CAST_IDS.map((id): CharacterModelEntry => ({
    id,
    pack: 'kkyqr',
    category: 'cast',
    relativePath: `cast/${id}.glb`,
    url: `/assets/models/characters/cast/${id}.glb`,
    displayName: prettifyId(id),
    targetHeight: id.includes('woman') || id === 'mentor_zelia' || id === 'radio_host_lu' || id === 'team_boss_rosa' || id === 'team_director_marta' || id === 'co_driver_fiona' || id === 'co_driver_ines' || id === 'co_driver_lucia' ? 1.72 : 1.8,
  })),
  ...CROWD_IDS.map((id): CharacterModelEntry => ({
    id,
    pack: 'kkyqr',
    category: 'crowd',
    relativePath: `crowd/${id}.glb`,
    url: `/assets/models/characters/crowd/${id}.glb`,
    displayName: prettifyId(id),
    targetHeight: id.includes('woman') ? 1.71 : 1.79,
  })),
];

export const CATALOG_BY_ID: ReadonlyMap<string, CharacterModelEntry> = new Map(
  CHARACTER_MODEL_CATALOG.map((entry) => [entry.id, entry]),
);

interface NamedSpec {
  readonly modelId: string;
  readonly variant?: PolymollyVariant;
  readonly scaleJitter?: number;
}

export const NAMED_NPC_SPECS: Readonly<Record<string, NamedSpec>> = {
  'inspetor-braga': { modelId: 'pm_detective', variant: 'detective', scaleJitter: 1.03 },
  'contact-braga': { modelId: 'pm_detective', variant: 'detective', scaleJitter: 1.03 },
  'braga': { modelId: 'pm_detective', variant: 'detective', scaleJitter: 1.03 },
  'roberto-valenca': { modelId: 'pm_detective', variant: 'ceo', scaleJitter: 1.02 },
  'contact-valenca': { modelId: 'pm_detective', variant: 'ceo', scaleJitter: 1.02 },
  'valenca': { modelId: 'pm_detective', variant: 'ceo', scaleJitter: 1.02 },
  'toninho-do-pix': { modelId: 'rival_driver_breno', scaleJitter: 1.01 },
  'mission-contact': { modelId: 'rival_driver_breno', scaleJitter: 1.01 },
  'toninho': { modelId: 'rival_driver_breno', scaleJitter: 1.01 },
  'story-bia': { modelId: 'team_director_marta', scaleJitter: 1.0 },
  'story-npc-bia': { modelId: 'team_director_marta', scaleJitter: 1.0 },
  'bia-oliveira': { modelId: 'team_director_marta', scaleJitter: 1.0 },
  'bia': { modelId: 'team_director_marta', scaleJitter: 1.0 },
  'story-valdir': { modelId: 'privateer_team_founder_tiao', scaleJitter: 1.02 },
  'story-npc-valdir': { modelId: 'privateer_team_founder_tiao', scaleJitter: 1.02 },
  'seu-valdir': { modelId: 'privateer_team_founder_tiao', scaleJitter: 1.02 },
  'valdir': { modelId: 'privateer_team_founder_tiao', scaleJitter: 1.02 },
  'kiko-turbinado': { modelId: 'driver_academy_head_rafa', scaleJitter: 1.0 },
  'contact-kiko': { modelId: 'driver_academy_head_rafa', scaleJitter: 1.0 },
  'kiko': { modelId: 'driver_academy_head_rafa', scaleJitter: 1.0 },
  'seu-joao': { modelId: 'farmer_bento', scaleJitter: 0.99 },
  'contact-joao': { modelId: 'farmer_bento', scaleJitter: 0.99 },
  'joao': { modelId: 'farmer_bento', scaleJitter: 0.99 },
  'marisa-bonde': { modelId: 'team_boss_rosa', scaleJitter: 1.01 },
  'contact-marisa': { modelId: 'team_boss_rosa', scaleJitter: 1.01 },
  'marisa': { modelId: 'team_boss_rosa', scaleJitter: 1.01 },
  'capanga-1': { modelId: 'co_driver_caetano', scaleJitter: 1.03 },
  'capanga-2': { modelId: 'co_driver_cody', scaleJitter: 1.04 },
  'capanga-cleber': { modelId: 'co_driver_caetano', scaleJitter: 1.03 },
  'capanga-valdir': { modelId: 'co_driver_cody', scaleJitter: 1.04 },
  'depot-guard-0': { modelId: 'co_driver_caetano', scaleJitter: 1.03 },
  'depot-guard-1': { modelId: 'co_driver_cody', scaleJitter: 1.04 },
  'ze-boleto': { modelId: 'rival_team_owner_augusto', scaleJitter: 1.02 },
};

// Ordered so crowd models appear first in downtown streets while still guaranteeing
// every single one of the 56 unique GLB models is assigned within 56 ambient spawns.
const AMBIENT_COVERAGE_ORDER: readonly string[] = [
  'crowd_spectator_man_blue_tshirt',
  'crowd_spectator_woman_pink_tshirt',
  'crowd_spectator_man_red_tshirt_shorts',
  'crowd_spectator_man_white_polo',
  'crowd_spectator_woman_green_polo',
  'crowd_spectator_man_white_tshirt_beard',
  'crowd_spectator_old_man_blue_polo',
  'crowd_spectator_old_woman_headscarf',
  'crowd_spectator_man_red_shirt_cap',
  'crowd_spectator_woman_purple_jacket',
  'crowd_spectator_man_gray_jacket',
  'crowd_spectator_man_green_jacket_jeans',
  'crowd_spectator_old_man_straw_hat',
  'crowd_spectator_old_woman_navy_blazer',
  'crowd_spectator_man_navy_suit_tie',
  'crowd_spectator_man_green_jacket_bald',
  'crowd_spectator_old_man_green_tshirt_cap',
  'crowd_worker_man_light_blue_shirt',
  'crowd_mechanic_man_navy_overalls',
  'crowd_mechanic_woman_orange_overalls',
  'crowd_marshal_man_orange_vest',
  'crowd_marshal_man_red_vest',
  'crowd_driver_man_blue_racing_suit',
  'crowd_driver_woman_green_racing_suit',
  'radio_host_lu',
  'head_mechanic_dito',
  'mentor_zelia',
  'rival_team_owner_augusto',
  'co_driver_fiona',
  'co_driver_ines',
  'co_driver_lucia',
  'rally_driver_man_01',
  'rally_driver_woman_01',
  'rally_driver_man_02',
  'rally_driver_woman_02',
  'rally_driver_man_03',
  'rally_driver_woman_03',
  'rally_driver_man_04',
  'rally_driver_woman_04',
  'rally_driver_man_05',
  'rally_driver_woman_05',
  'rally_driver_man_06',
  'rally_driver_woman_06',
  'rally_driver_man_07',
  'rally_driver_woman_07',
  'rally_driver_man_08',
  'rally_driver_woman_08',
  'co_driver_caetano',
  'co_driver_cody',
  'rival_driver_breno',
  'team_director_marta',
  'privateer_team_founder_tiao',
  'driver_academy_head_rafa',
  'farmer_bento',
  'team_boss_rosa',
  'pm_detective',
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildAssignment(entry: CharacterModelEntry, variant: PolymollyVariant | undefined, scaleJitter: number): ModelAssignment {
  return {
    modelId: entry.id,
    url: entry.url,
    relativePath: entry.relativePath,
    pack: entry.pack,
    variant: entry.pack === 'polymolly' ? (variant ?? 'detective') : undefined,
    targetHeight: entry.targetHeight,
    scaleJitter,
  };
}

export function assignNamedModel(npcId: string): ModelAssignment | null {
  const key = npcId.trim().toLowerCase();
  const direct = NAMED_NPC_SPECS[key];
  if (!direct) return null;
  const entry = CATALOG_BY_ID.get(direct.modelId);
  if (!entry) return null;
  return buildAssignment(entry, direct.variant, direct.scaleJitter ?? 1.0);
}

export function assignNpcModel(npcId: string, ambientIndex: number): ModelAssignment {
  const named = assignNamedModel(npcId);
  if (named) return named;

  const normalizedIdx = ((ambientIndex % AMBIENT_COVERAGE_ORDER.length) + AMBIENT_COVERAGE_ORDER.length) % AMBIENT_COVERAGE_ORDER.length;
  const modelId = AMBIENT_COVERAGE_ORDER[normalizedIdx];
  const entry = CATALOG_BY_ID.get(modelId) ?? POLYMOLLY_ENTRY;
  const jitterNorm = (hashString(`${npcId}#${ambientIndex}`) % 101) / 100; // 0..1
  const scaleJitter = 0.96 + jitterNorm * 0.08; // 0.96..1.04
  const variant: PolymollyVariant | undefined =
    entry.pack === 'polymolly' ? (ambientIndex % 2 === 0 ? 'detective' : 'ceo') : undefined;
  return buildAssignment(entry, variant, scaleJitter);
}

export function assignProtagonistModel(): ModelAssignment {
  return buildAssignment(POLYMOLLY_ENTRY, 'protagonist', 1.02);
}

export function assignPoliceModel(officerIndex: number): ModelAssignment {
  const slot = Math.abs(officerIndex) % 4;
  if (slot <= 1) {
    return buildAssignment(POLYMOLLY_ENTRY, 'pmvr', slot === 0 ? 1.03 : 1.0);
  }
  if (slot === 2) {
    const entry = CATALOG_BY_ID.get('crowd_marshal_man_orange_vest') ?? POLYMOLLY_ENTRY;
    return buildAssignment(entry, undefined, 1.01);
  }
  const entry = CATALOG_BY_ID.get('crowd_worker_man_light_blue_shirt') ?? POLYMOLLY_ENTRY;
  return buildAssignment(entry, undefined, 1.02);
}

export function resolveClipForState(
  pack: CharacterPack,
  state: CanonicalAnimState,
  availableClips?: ReadonlySet<string>,
): ResolvedClip {
  const desired: ResolvedClip =
    pack === 'polymolly'
      ? resolvePolymollyClip(state)
      : resolveKkyqrClip(state);

  if (!availableClips || availableClips.size === 0 || availableClips.has(desired.clip)) {
    return desired;
  }

  const lower = desired.clip.toLowerCase();
  for (const name of availableClips) {
    if (name.toLowerCase() === lower) {
      return { ...desired, clip: name };
    }
  }
  const fallback = pack === 'polymolly' ? 'idle' : 'parado';
  if (availableClips.has(fallback)) {
    return { clip: fallback, loopOnce: false, tiltKoFallback: state === 'ko' };
  }
  const first = availableClips.values().next().value ?? desired.clip;
  return { clip: first, loopOnce: false, tiltKoFallback: state === 'ko' };
}

function resolvePolymollyClip(state: CanonicalAnimState): ResolvedClip {
  switch (state) {
    case 'walk':
      return { clip: 'walk', loopOnce: false, tiltKoFallback: false };
    case 'run':
      return { clip: 'run', loopOnce: false, tiltKoFallback: false };
    case 'talk':
      return { clip: 'talk', loopOnce: false, tiltKoFallback: false };
    case 'wave':
      return { clip: 'wave', loopOnce: false, tiltKoFallback: false };
    case 'react':
      return { clip: 'hit_chest', loopOnce: true, tiltKoFallback: false };
    case 'threaten':
      return { clip: 'talk', loopOnce: false, tiltKoFallback: false };
    case 'combat':
      return { clip: 'punch_jab', loopOnce: true, tiltKoFallback: false };
    case 'aim':
      return { clip: 'relaxed', loopOnce: false, tiltKoFallback: false };
    case 'sit':
      return { clip: 'sit_low', loopOnce: false, tiltKoFallback: false };
    case 'drive':
      return { clip: 'drive_low', loopOnce: false, tiltKoFallback: false };
    case 'jump':
      return { clip: 'jump_air', loopOnce: false, tiltKoFallback: false };
    case 'interact':
      return { clip: 'interact', loopOnce: true, tiltKoFallback: false };
    case 'ko':
      return { clip: 'death', loopOnce: true, tiltKoFallback: false };
    case 'idle':
    default:
      return { clip: 'idle', loopOnce: false, tiltKoFallback: false };
  }
}

function resolveKkyqrClip(state: CanonicalAnimState): ResolvedClip {
  switch (state) {
    case 'walk':
      return { clip: 'andar', loopOnce: false, tiltKoFallback: false };
    case 'run':
      return { clip: 'correr', loopOnce: false, tiltKoFallback: false };
    case 'talk':
      return { clip: 'apontar', loopOnce: false, tiltKoFallback: false };
    case 'wave':
      return { clip: 'acenar', loopOnce: false, tiltKoFallback: false };
    case 'react':
      // Fixed: previously mapped to 'torcer' (cheering!) when hit or startled
      return { clip: 'empurrar', loopOnce: true, tiltKoFallback: false };
    case 'threaten':
      return { clip: 'apontar', loopOnce: false, tiltKoFallback: false };
    case 'combat':
      return { clip: 'empurrar', loopOnce: false, tiltKoFallback: false };
    case 'aim':
      return { clip: 'apontar', loopOnce: false, tiltKoFallback: false };
    case 'sit':
      return { clip: 'sentar', loopOnce: false, tiltKoFallback: false };
    case 'drive':
      return { clip: 'sentar', loopOnce: false, tiltKoFallback: false };
    case 'jump':
      return { clip: 'pular', loopOnce: false, tiltKoFallback: false };
    case 'interact':
      return { clip: 'empurrar', loopOnce: true, tiltKoFallback: false };
    case 'ko':
      return { clip: 'parado', loopOnce: false, tiltKoFallback: true };
    case 'idle':
    default:
      return { clip: 'parado', loopOnce: false, tiltKoFallback: false };
  }
}

export function computeAnimTimeScale(
  pack: CharacterPack,
  state: CanonicalAnimState,
  speedMps: number,
): number {
  const speed = Math.max(0, Number.isFinite(speedMps) ? speedMps : 0);
  if (state === 'walk') {
    const base = pack === 'kkyqr' ? 1.37 : 1.45;
    if (speed <= 0.05) return 0.9;
    return clamp(speed / base, 0.55, 1.9);
  }
  if (state === 'run') {
    const base = pack === 'kkyqr' ? 3.3 : 3.6;
    if (speed <= 0.05) return 1.0;
    return clamp(speed / base, 0.65, 1.85);
  }
  if (state === 'talk') return pack === 'kkyqr' ? 0.85 : 1.0;
  if (state === 'threaten') return pack === 'kkyqr' ? 1.15 : 1.08;
  if (state === 'combat') return pack === 'kkyqr' ? 1.3 : 1.15;
  return 1.0;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}
