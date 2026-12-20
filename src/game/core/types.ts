export type GameState = 'intro' | 'title' | 'playing' | 'paused' | 'map' | 'gameover';

export type MovementGait = 'idle' | 'walk' | 'run' | 'air' | 'driving';

export type SurfaceType = 'sand' | 'boardwalk' | 'asphalt' | 'sidewalk' | 'slope' | 'cobble' | 'concrete' | 'interior';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type CameraMode = 'onFoot' | 'driving' | 'aiming' | 'interior';

export type WeaponId = 'unarmed' | 'pistol' | 'smg' | 'shotgun';

export type VehicleArchetype =
  | 'popular'
  | 'taxi'
  | 'sedan'
  | 'van'
  | 'pickup'
  | 'sports'
  | 'moto'
  | 'police';

export type InteriorId = 'galpao-do-ze' | 'bar-ze-boleto' | 'coworking-pix';

export type TimeOfDayPreset = 'dawn' | 'noon' | 'afternoon' | 'sunset' | 'night';

export interface AabbCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Optional minimap footprint category */
  kind?: 'building' | 'kiosk' | 'canopy' | 'barrier' | 'prop' | 'container' | 'vehicle';
  /** Optional minimap fill color */
  color?: string;
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface InspectableLandmark {
  id: string;
  label: string;
  title: string;
  message: string;
  x: number;
  z: number;
  radius: number;
}

export interface InteractionPrompt {
  id: string;
  kind:
    | 'landmark'
    | 'npc'
    | 'vehicle'
    | 'door'
    | 'mission'
    | 'mission_contact'
    | 'interior_enter'
    | 'interior_exit'
    | 'garage'
    | 'repair'
    | 'pickup'
    | 'race'
    | 'courier'
    | 'shop'
    | 'property'
    | 'story_npc'
    | 'campaign_npc'
    | 'campaign_objective'
    | 'mission_objective';
  keyLabel: string;
  label: string;
  distance?: number;
}

export interface RaceHudSnapshot {
  id: string;
  title: string;
  checkpoint: number;
  totalCheckpoints: number;
  remainingSec: number;
  rewardCash: number;
}

export interface InteractionMessage {
  id: string;
  title: string;
  subtitle?: string;
  message: string;
  /** When true, represents an active NPC/campaign dialogue that stays open until dismissed manually. */
  isDialogue?: boolean;
}

export interface DistrictZone {
  id: string;
  name: string;
  subtitle: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WeaponHudSnapshot {
  id: WeaponId;
  name: string;
  role: string;
  ammoInMag: number;
  magSize: number;
  reserveAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  aiming: boolean;
  hasLockOn: boolean;
}

export interface VehicleHudSnapshot {
  name: string;
  archetype: VehicleArchetype;
  speedKmh: number;
  stolen: boolean;
  health: number;
  isPolice: boolean;
  plate: string;
}

export interface MissionHudSnapshot {
  id: string;
  title: string;
  objective: string;
  stepIndex: number;
  totalSteps: number;
  rewardCash: number;
}

export interface WantedHudSnapshot {
  stars: number;
  heat: number;
  evading: boolean;
}

export interface GarageSlotView {
  slot: number;
  id: string;
  name: string;
  archetype: VehicleArchetype;
  color: string;
}

export interface WorldMapMarker {
  id: string;
  kind: 'mission' | 'garage' | 'repair' | 'interior' | 'landmark' | 'police' | 'shop' | 'property' | 'collectible';
  x: number;
  z: number;
  label: string;
}

export interface WorldMapSnapshot {
  playerX: number;
  playerZ: number;
  facingYaw: number;
  visitedDistricts: string[];
  markers: WorldMapMarker[];
}

export interface PerformanceSnapshot {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  activeChunks: number;
  loadedChunkGroups: number;
  npcsNear: number;
  npcsMid: number;
  npcsTotal: number;
  vehiclesActive: number;
  vehiclesTotal: number;
  policeActive: number;
  quality: GraphicsQuality;
  rendererLabel: string;
  playerX: number;
  playerY: number;
  playerZ: number;
  gait: MovementGait;
  surface: SurfaceType;
  insideInterior: boolean;
}

export interface PauseStats {
  distanceMeters: number;
  districtName: string;
  zoomPercent: number;
  npcsActive: number;
  vehiclesActive: number;
  cash: number;
  wantedStars: number;
  missionsDone: number;
  garageCount: number;
  garageMax: number;
  reputation: number;
  rankTitle: string;
  rankProgress: number;
  propertiesOwned: number;
  propertiesTotal: number;
  totalEarned: number;
  totalSpent: number;
  discoveredDistricts: number;
  totalDistricts: number;
  collectiblesFound: number;
  collectiblesTotal: number;
}

export interface IntroShotView {
  index: number;
  total: number;
  kicker: string;
  caption: string;
  showTitle: boolean;
  progress: number;
  fadeOpacity: number;
}

export interface GameOverSnapshot {
  reason: 'wasted' | 'busted';
  cash: number;
  missionsDone: number;
}

export interface HudStateSnapshot {
  health: number;
  maxHealth: number;
  cash: number;
  reputation: number;
  rankTitle: string;
  pointerLocked: boolean;
  weapon: WeaponHudSnapshot;
  vehicle: VehicleHudSnapshot | null;
  wanted: WantedHudSnapshot;
  mission: MissionHudSnapshot | null;
  race: RaceHudSnapshot | null;
  timeOfDay: TimeOfDayPreset;
  autoCycleTime: boolean;
  musicEnabled: boolean;
  collectiblesFound: number;
  collectiblesTotal: number;
  insideInterior: boolean;
  interiorTitle: string | null;
  discoveredDistricts: number;
  totalDistricts: number;
}

export interface ActiveShopOrPropertyModal {
  kind: 'shop' | 'property';
  id: string;
  title: string;
  subtitle: string;
  openLabel?: string;
  description?: string;
  price?: number;
  owned?: boolean;
  bonusGarageSlots?: number;
  items?: {
    id: string;
    name: string;
    description: string;
    price: number;
    affordable: boolean;
  }[];
}

export interface CampaignChoiceModal {
  missionId: number;
  missionTitle: string;
  title: string;
  prompt: string;
  options: {
    id: string;
    label: string;
    hint: string;
  }[];
}

export interface CampaignActSummary {
  act: number;
  title: string;
  completed: number;
  total: number;
  missions: {
    id: number;
    title: string;
    districtLabel: string;
    status: 'completed' | 'active' | 'locked';
    hasChoice: boolean;
  }[];
}

export interface CampaignSummaryView {
  title: string;
  completedCount: number;
  totalCount: number;
  activeMissionId: number | null;
  activeMissionTitle: string | null;
  activeObjective: string;
  endingTitle: string | null;
  endingSummary: string | null;
  choicesMade: { missionId: number; choiceTitle: string; optionLabel: string }[];
  acts: CampaignActSummary[];
}

export interface HudCallbacks {
  onStateChange: (state: GameState, stats: PauseStats) => void;
  onIntroShotChange: (shot: IntroShotView | null) => void;
  onDistrictChange: (district: DistrictZone) => void;
  onPromptChange: (prompt: InteractionPrompt | null) => void;
  onInspectMessage: (message: InteractionMessage | null) => void;
  onHudUpdate: (snapshot: HudStateSnapshot) => void;
  onWorldMapUpdate: (snapshot: WorldMapSnapshot | null) => void;
  onGameOver: (snapshot: GameOverSnapshot | null) => void;
  onDiagnosticsUpdate: (snapshot: PerformanceSnapshot) => void;
  onToggleDiagnostics: () => void;
  onMuteChange: (muted: boolean) => void;
  onQualityChange: (quality: GraphicsQuality) => void;
  onZoomChange: (zoomPercent: number) => void;
  onTimeOfDayChange?: (timeOfDay: TimeOfDayPreset) => void;
  onShopPropertyModal?: (modal: ActiveShopOrPropertyModal | null) => void;
  onCampaignChoiceModal?: (modal: CampaignChoiceModal | null) => void;
  onPointerLockChange?: (locked: boolean) => void;
  onContextLost: (lost: boolean) => void;
}
