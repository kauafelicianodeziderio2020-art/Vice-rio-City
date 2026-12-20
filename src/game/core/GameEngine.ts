import * as THREE from 'three';
import { ChunkManager } from '../chunks/ChunkManager';
import {
  createCombatState,
  selectWeapon,
  startReload,
  stepCombatTimers,
  toWeaponHudSnapshot,
  tryConsumeShot,
  WEAPON_ORDER,
  WEAPON_SPECS,
  type TargetCandidate,
} from '../combat/CombatLogic';
import { buildTargetIndicator, TracerPool } from '../combat/WeaponBuilder';
import { CharacterModelLibrary } from '../entities/CharacterModelLibrary';
import { Player } from '../entities/Player';
import { CollectiblesSystem } from '../missions/CollectiblesSystem';
import { CollectiblesVisuals } from '../missions/CollectiblesVisuals';
import {
  getActiveCheckpoint,
  PHASE4_ACTIVITIES,
  RANDOM_CITY_EVENTS,
  startActivity,
  stepActivity,
  toRaceHudSnapshot,
  type ActiveActivityState,
  type ActivityDef,
} from '../missions/ActivitiesSystem';
import {
  advanceAfterChapter1,
  createInitialStoryState,
  getStoryMarker,
  onTalkToStoryCharacter,
  stepStoryProximity,
  STORY_CHARACTERS,
  toStoryHudSnapshot,
  type StoryState,
} from '../missions/StorySystem';
import { CAMPAIGN_CAST, resolveContactIdFromPrompt } from '../missions/CampaignData';
import {
  applyCampaignChoice,
  buildChoiceModalForMission,
  createInitialCampaignState,
  getCampaignMarker,
  getCampaignSummary,
  getCurrentCampaignMission,
  onTalkToCampaignContact,
  stepCampaignProximity,
  syncCampaignWithLegacy,
  toCampaignHudSnapshot,
  type CampaignState,
} from '../missions/CampaignSystem';
import {
  createEconomyState,
  earnCash,
  findNearestShop,
  spendCash,
  WORLD_SHOPS,
  type EconomyState,
  type EconomyTransaction,
} from '../economy/EconomySystem';
import {
  computeMaxGarageSlots,
  findNearestProperty,
  isPropertyOwned,
  WORLD_PROPERTIES,
} from '../economy/PropertySystem';
import {
  addReputation,
  createProgressionState,
  getRankForReputation,
  isActivityUnlocked,
  type ProgressionState,
} from '../economy/ProgressionSystem';
import { clearGameSave, loadGameFromStorage, SAVE_SCHEMA_VERSION, saveGameToStorage } from './SaveSystem';
import {
  createInitialMission,
  getActiveMissionMarker,
  onEnterDepotInterior,
  onPickupBriefcase,
  onTalkToMissionContact,
  resetMission,
  stepMissionProximity,
  toMissionHudSnapshot,
} from '../missions/MissionSystem';
import { selectHighestPriorityPrompt } from '../npcs/NpcLogic';
import { NpcManager } from '../npcs/NpcManager';
import { CollisionSystem, type CollisionResolution } from '../physics/CollisionSystem';
import { isWitnessCallEligible } from '../police/PoliceDispatch';
import { PoliceManager } from '../police/PoliceManager';
import {
  addCrimeHeat,
  clearWanted,
  createWantedState,
  setWantedStars,
  stepWanted,
  toWantedHudSnapshot,
} from '../police/WantedSystem';
import { CameraController } from '../rendering/CameraController';
import { createLighting, TIME_CYCLE_ORDER, type LightingRig } from '../rendering/Lighting';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { createRenderer, type RendererBundle } from '../rendering/Renderer';
import { TrafficManager, type VehicleRecord } from '../traffic/TrafficManager';
import { drawMinimap } from '../ui/MinimapRenderer';
import { buildCity, type BuiltCity } from '../world/CityBuilder';
import { WORLD_POIS } from '../world/CityLayout';
import {
  DEFAULT_DISTRICT,
  findNearestLandmark,
  getDistrictAt,
  INSPECTABLE_LANDMARKS,
  MAJOR_DISTRICT_IDS,
} from '../world/Districts';
import { buildInteriors, type BuiltInterior } from '../world/InteriorBuilder';
import { SECOND_CITY_POIS } from '../world/SecondCityLayout';
import { groundHeightAt, MEGA_WORLD_BOUNDS } from '../world/Terrain';
import {
  formatKeyCode,
  loadKeybinds,
  resetKeybinds,
  saveKeybinds,
  type KeybindAction,
  type KeybindConfig,
} from './controls';
import { GameLoop } from './GameLoop';
import { InputManager } from './InputManager';
import { INTRO_SHOTS, sampleIntroSequence } from './introSequence';
import { SoundEffects, type AmbientBiome } from './SoundEffects';
import { formatZoomPercent, transitionGameState } from './state';
import type {
  ActiveShopOrPropertyModal,
  CampaignChoiceModal,
  CampaignSummaryView,
  DistrictZone,
  GameState,
  GraphicsQuality,
  HudCallbacks,
  InteractionPrompt,
  InteriorId,
  PauseStats,
  TimeOfDayPreset,
  WeaponId,
  WorldMapMarker,
  WorldMapSnapshot,
} from './types';

export interface HudDirectRefs {
  staminaFill: HTMLDivElement | null;
  staminaGhost: HTMLDivElement | null;
  healthFill: HTMLDivElement | null;
  healthGhost: HTMLDivElement | null;
  minimap: HTMLCanvasElement | null;
  npcBubble0: HTMLDivElement | null;
  npcBubble1: HTMLDivElement | null;
}

interface VehicleTransition {
  phase: 'entering' | 'exiting';
  vehicle: VehicleRecord;
  timer: number;
  duration: number;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
}

const _vehPush = { x: 0, z: 0, hit: false, hitPolice: false, hitSpeed: 0 };
const _staticFix: CollisionResolution = { x: 0, z: 0, collided: false, hitX: false, hitZ: false };

/**
 * Top-level orchestrator for City Stories: Vice Rio City (Phase 3).
 * Integrates expanded 7×4 Rio map, GTA lock-on combat, 3D weapons & tracers,
 * vehicle theft/driving/garage/repair, accessible interiors, playable mission,
 * AI NPC threat reactions, wanted level + PMVR police chase, local minimap,
 * and expandable world map with district discovery.
 */
export class GameEngine {
  private readonly callbacks: HudCallbacks;
  private readonly directRefs: HudDirectRefs;
  private readonly scene: THREE.Scene;
  private readonly rendererBundle: RendererBundle;
  private readonly materials: MaterialLibrary;
  private readonly modelLib: CharacterModelLibrary;
  private readonly lighting: LightingRig;
  private readonly cameraCtrl: CameraController;
  private readonly input: InputManager;
  private readonly sound: SoundEffects;
  private readonly exteriorCollisions: CollisionSystem;
  private readonly interiorCollisions: Record<InteriorId, CollisionSystem>;
  private readonly chunks: ChunkManager;
  private readonly city: BuiltCity;
  private readonly interiors: Record<InteriorId, BuiltInterior>;
  private readonly collectibles = new CollectiblesSystem();
  private readonly collectiblesVisuals: CollectiblesVisuals;
  private readonly traffic: TrafficManager;
  private readonly npcs: NpcManager;
  private readonly police: PoliceManager;
  private readonly player: Player;
  private readonly tracers: TracerPool;
  private readonly targetIndicator: {
    group: THREE.Group;
    update: (target: { x: number; y: number; z: number } | null, elapsed: number) => void;
  };
  private readonly loop: GameLoop;
  private readonly resizeObserver: ResizeObserver;

  private state: GameState;
  private quality: GraphicsQuality = 'medium';
  private keybinds: KeybindConfig;
  private currentDistrict: DistrictZone = DEFAULT_DISTRICT;
  private readonly visitedDistricts = new Set<string>(['copabacana-calcadao']);
  private activeInterior: InteriorId | null = null;
  private exteriorReturnPos = { x: 0, z: 6.4, yaw: Math.PI };
  private vehicleTransition: VehicleTransition | null = null;
  private inVehicle = false;
  private hornCooldown = 0;

  private readonly combat = createCombatState();
  private readonly wanted = createWantedState();
  private readonly mission = createInitialMission();
  private economy: EconomyState = createEconomyState(250);
  private progression: ProgressionState = createProgressionState();
  private story: StoryState = createInitialStoryState();
  private campaign: CampaignState = createInitialCampaignState();
  private activeCampaignChoice: CampaignChoiceModal | null = null;
  private ownedProperties: string[] = [];
  private activeShopPropertyModal: ActiveShopOrPropertyModal | null = null;
  private pointerLocked = false;
  private activeActivity: ActiveActivityState | null = null;
  private activityBeacon: THREE.Mesh | null = null;
  private aimToggled = false;
  private nextRandomEventAt = 55;
  private randomEventIdx = 0;

  private activePrompt: InteractionPrompt | null = null;
  private activeDialogueNpcId: string | null = null;
  private dialogueLockedOpen = false;
  private lastWitnessCallAt = -99;
  private inspectTimer = 0;
  private introElapsed = 0;
  private lastIntroEmitAt = -1;
  private lastIntroShotIndex = -1;
  private simElapsed = 0;
  private hitstopTimer = 0;
  private diagnosticsEnabled = false;
  private ghostStamina = 100;
  private ghostHealth = 100;
  private lastZoomPercent = -1;
  private lastAttrSync = 0;
  private lastHudEmit = 0;
  private garageCycleIdx = 0;
  private viewportW = 1280;
  private viewportH = 720;
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialState: GameState,
    callbacks: HudCallbacks,
    directRefs: HudDirectRefs,
  ) {
    this.state = initialState;
    this.callbacks = callbacks;
    this.directRefs = directRefs;
    this.keybinds = typeof window !== 'undefined' ? loadKeybinds() : resetKeybinds();

    this.scene = new THREE.Scene();
    this.rendererBundle = createRenderer(container, this.scene, (lost) => {
      this.callbacks.onContextLost(lost);
    });
    this.materials = new MaterialLibrary(this.rendererBundle.maxAnisotropy);
    this.modelLib = new CharacterModelLibrary();
    this.lighting = createLighting(this.scene);

    this.viewportW = Math.max(1, container.clientWidth || window.innerWidth);
    this.viewportH = Math.max(1, container.clientHeight || window.innerHeight);
    this.cameraCtrl = new CameraController(this.viewportW / this.viewportH);

    this.input = new InputManager();
    this.input.attach(this.rendererBundle.renderer.domElement);
    this.input.onPointerLockChange((locked) => {
      this.pointerLocked = locked;
      this.callbacks.onPointerLockChange?.(locked);
      this.syncBodyState();
      this.emitHudSnapshot(true);
    });
    this.sound = new SoundEffects();

    // Phase 6 massively expanded 2600x1800m territory (~4.68 km²)
    this.exteriorCollisions = new CollisionSystem(MEGA_WORLD_BOUNDS);
    this.chunks = new ChunkManager(128, 2);

    this.city = buildCity(this.materials, this.scene, this.chunks, this.modelLib);
    this.exteriorCollisions.addColliders(this.city.colliders);

    this.interiors = buildInteriors(this.materials);
    this.scene.add(this.interiors['galpao-do-ze'].group);
    this.scene.add(this.interiors['bar-ze-boleto'].group);
    this.scene.add(this.interiors['coworking-pix'].group);
    this.interiorCollisions = {
      'galpao-do-ze': new CollisionSystem({ minX: -9, maxX: 9, minZ: -11, maxZ: 11 }),
      'bar-ze-boleto': new CollisionSystem({ minX: -7, maxX: 7, minZ: -7, maxZ: 7 }),
      'coworking-pix': new CollisionSystem({ minX: -8, maxX: 8, minZ: -8, maxZ: 8 }),
    };
    this.interiorCollisions['galpao-do-ze'].addColliders(this.interiors['galpao-do-ze'].colliders);
    this.interiorCollisions['bar-ze-boleto'].addColliders(this.interiors['bar-ze-boleto'].colliders);
    this.interiorCollisions['coworking-pix'].addColliders(this.interiors['coworking-pix'].colliders);

    // 3D pulsing checkpoint beacon ring for Corrida da Ponte / Entrega Expresso do Pix
    const beaconGeo = this.materials.trackGeo(new THREE.RingGeometry(2.6, 3.5, 28));
    const beaconMat = this.materials.trackMat(
      new THREE.MeshBasicMaterial({ color: '#ff5722', transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    this.activityBeacon = new THREE.Mesh(beaconGeo, beaconMat);
    this.activityBeacon.rotation.x = -Math.PI / 2;
    this.activityBeacon.visible = false;
    this.scene.add(this.activityBeacon);

    this.collectiblesVisuals = new CollectiblesVisuals(this.collectibles, this.materials);
    this.scene.add(this.collectiblesVisuals.root);

    this.npcs = new NpcManager(this.materials, this.scene, this.modelLib);
    this.police = new PoliceManager(this.materials, this.scene, this.modelLib);
    this.traffic = new TrafficManager(this.materials, this.scene, (hx, hz, pitch) => {
      const dist = Math.hypot(hx - this.player.x, hz - this.player.z);
      this.sound.playCarHorn(dist, pitch, this.computeStereoPan(hx, hz));
      this.npcs.notifyHorn(hx, hz);
    });
    this.exteriorCollisions.addColliders(this.traffic.parkedColliders);

    this.player = new Player(this.materials, this.scene);
    this.player.setModelLibrary(this.modelLib);
    this.player.resetToSpawn(initialState !== 'playing');

    this.tracers = new TracerPool(this.materials, this.scene);
    this.targetIndicator = buildTargetIndicator(this.materials, this.scene);

    this.applyQuality(this.quality, false);
    this.hydrateSaveIfPresent();
    this.materials.setNightFactor(this.lighting.getNightFactor());
    this.collectiblesVisuals.syncVisibility();
    this.input.setPointerLockAllowed(initialState === 'playing');
    this.currentDistrict = getDistrictAt(this.player.x, this.player.z);
    this.markDistrictVisited(this.currentDistrict.id);

    if (initialState === 'playing') {
      if (typeof window !== 'undefined') {
        const rawPos = new URLSearchParams(window.location.search).get('pos');
        if (rawPos) {
          const parts = rawPos.split(',').map((v) => Number(v.trim()));
          if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
            const yaw = parts.length >= 3 && Number.isFinite(parts[2]) ? parts[2] : this.player.movement.facingYaw;
            this.player.setPosition(parts[0], parts[1], yaw);
            this.currentDistrict = getDistrictAt(this.player.x, this.player.z);
          }
        }
      }
      this.chunks.update(this.player.x, this.player.z);
      this.cameraCtrl.snapToActor(
        this.player.x,
        this.player.y,
        this.player.z,
        this.player.movement.facingYaw,
        'onFoot',
        this.city.occluders,
        (x1, z1, x2, z2) => this.raycastCameraWall(x1, z1, x2, z2),
      );
      const lit = this.lighting.step(0, this.player.x, this.player.z, 0);
      this.materials.setNightFactor(lit.nightFactor);
    } else if (initialState === 'intro') {
      const sample = sampleIntroSequence(0);
      const midX = (sample.pos.x + sample.target.x) * 0.5;
      const midZ = (sample.pos.z + sample.target.z) * 0.5;
      this.chunks.update(midX, midZ);
      this.cameraCtrl.applyIntroSample(sample);
      const lit = this.lighting.step(0, midX, midZ, 0);
      this.materials.setNightFactor(lit.nightFactor);
      this.emitIntroShot(sample, true);
    } else {
      this.chunks.update(0, -10);
      this.cameraCtrl.updateTitleTour(0, 0.016, true);
      const lit = this.lighting.step(0, 0, -10, 0);
      this.materials.setNightFactor(lit.nightFactor);
    }

    if (!this.rendererBundle.isSoftwareGl) {
      this.rendererBundle.renderer.compile(this.scene, this.cameraCtrl.camera);
    }

    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        this.viewportW = Math.max(1, entry.contentRect.width);
        this.viewportH = Math.max(1, entry.contentRect.height);
        this.rendererBundle.resize(this.viewportW, this.viewportH);
        this.cameraCtrl.resize(this.viewportW / this.viewportH);
      }
    });
    this.resizeObserver.observe(container);

    this.syncBodyState();
    this.callbacks.onDistrictChange(this.currentDistrict);
    this.emitHudSnapshot(true);
    this.lastZoomPercent = formatZoomPercent(this.cameraCtrl.getZoom());

    this.loop = new GameLoop(
      this.rendererBundle.isSoftwareGl,
      this.rendererBundle.afterDraw,
      {
        onFixedStep: (dt) => this.fixedUpdate(dt),
        onRender: (dt, elapsed) => this.renderFrame(dt, elapsed),
        onFrameSample: (fps, frameMs) => this.emitDiagnostics(fps, frameMs),
      },
    );
    this.loop.start();
  }

  private activeCollisions(): CollisionSystem {
    return this.activeInterior ? this.interiorCollisions[this.activeInterior] : this.exteriorCollisions;
  }

  private raycastCameraWall(x1: number, z1: number, x2: number, z2: number): number | null {
    const res = this.activeCollisions().raycastSegment2D(x1, z1, x2, z2);
    return res.hit ? res.t : null;
  }

  private markDistrictVisited(districtId: string): void {
    if (MAJOR_DISTRICT_IDS.includes(districtId)) {
      this.visitedDistricts.add(districtId);
    } else if (districtId === 'copabacana-areia' || districtId === 'av-atlantida' || districtId === 'rua-do-boleto') {
      this.visitedDistricts.add('copabacana-calcadao');
    } else if (districtId === 'escadaria-wifi') {
      this.visitedDistricts.add('morro-mirante');
    } else if (districtId === 'ponte-boleto-longo' || districtId === 'via-expressa-baia') {
      this.visitedDistricts.add('niteroi-orla');
    }
  }

  public getKeybinds(): KeybindConfig {
    return { ...this.keybinds };
  }

  public setKeybind(action: KeybindAction, code: string): KeybindConfig {
    this.keybinds = { ...this.keybinds, [action]: code };
    saveKeybinds(this.keybinds);
    this.checkDistrictAndPrompt(true);
    this.emitHudSnapshot(true);
    return this.getKeybinds();
  }

  public resetKeybindsToDefault(): KeybindConfig {
    this.keybinds = resetKeybinds();
    saveKeybinds(this.keybinds);
    this.checkDistrictAndPrompt(true);
    this.emitHudSnapshot(true);
    return this.getKeybinds();
  }

  public setDiagnosticsEnabled(enabled: boolean): void {
    this.diagnosticsEnabled = enabled;
    if (enabled) this.emitDiagnostics(0, 0);
  }

  public setQuality(quality: GraphicsQuality): void {
    if (this.quality === quality) return;
    this.applyQuality(quality, true);
  }

  public setTimeOfDay(preset: TimeOfDayPreset): void {
    this.lighting.setTimeOfDay(preset, true);
    const nightFactor = this.lighting.getNightFactor();
    this.materials.setNightFactor(nightFactor);
    if (!this.activeInterior) {
      this.city.update(
        this.simElapsed,
        this.player.x,
        this.player.z,
        this.ownedProperties,
        getCampaignMarker(this.campaign) ?? getStoryMarker(this.story),
        nightFactor,
        this.lighting.getSunDirection(),
      );
    }
    this.sound.playUiClick(520);
    this.callbacks.onTimeOfDayChange?.(preset);
    this.emitHudSnapshot(true);
    this.syncBodyState();
    this.persistSave();
  }

  public setAutoCycleTime(enabled: boolean): void {
    this.lighting.setAutoCycle(enabled);
    this.sound.playUiClick(enabled ? 600 : 420);
    this.emitHudSnapshot(true);
    this.persistSave();
  }

  public isAutoCycleTime(): boolean {
    return this.lighting.isAutoCycle();
  }

  public toggleMusic(): boolean {
    this.sound.unlock();
    const next = this.sound.toggleMusic();
    this.sound.playUiClick(next ? 620 : 380);
    this.emitHudSnapshot(true);
    this.persistSave();
    return next;
  }

  public isMusicEnabled(): boolean {
    return this.sound.isMusicEnabled();
  }

  private computeStereoPan(wx: number, wz: number): number {
    const dx = wx - this.player.x;
    const dz = wz - this.player.z;
    const yaw = this.cameraCtrl.yaw;
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const pan = (dx * rightX + dz * rightZ) / 28;
    return pan < -1 ? -1 : pan > 1 ? 1 : pan;
  }

  private resolveAmbientBiome(): AmbientBiome {
    if (this.activeInterior !== null) return 'interior';
    const id = this.currentDistrict.id;
    if (
      id.includes('areia') ||
      id.includes('calcadao') ||
      id.includes('orla') ||
      id.includes('ipanemao') ||
      id.includes('lebrao') ||
      id.includes('praia') ||
      id.includes('barra')
    ) {
      return 'beach';
    }
    if (id.includes('serra') || id.includes('floresta') || id.includes('tijuca') || id.includes('morro') || id.includes('cristo')) {
      return 'forest';
    }
    if (id.includes('roca') || id.includes('sapo') || id.includes('rural')) {
      return 'rural';
    }
    return 'city';
  }

  public getMouseSensitivity(): number {
    return this.input.getMouseSensitivity();
  }

  public setMouseSensitivity(value: number): number {
    const safe = Math.max(0.25, Math.min(2.5, Math.round(value * 20) / 20));
    this.input.setMouseSensitivity(safe);
    this.persistSave();
    return safe;
  }

  public setMobileMode(enabled: boolean): void {
    this.input.setMobileMode(enabled);
  }

  public setVirtualMove(x: number, z: number): void {
    this.input.setVirtualMoveAxes(x, z);
  }

  public setVirtualSprint(active: boolean): void {
    this.input.setVirtualSprinting(active);
  }

  public setVirtualAim(active: boolean): void {
    this.input.setVirtualAiming(active);
  }

  public setVirtualFire(active: boolean): void {
    this.input.setVirtualFiring(active);
  }

  public setVirtualHeld(code: string, held: boolean): void {
    this.input.setVirtualHeld(code, held);
  }

  public addVirtualOrbit(dx: number, dy: number): void {
    this.input.addVirtualOrbitDelta(dx, dy);
  }

  public triggerVirtualAction(
    action: 'jump' | 'handbrake' | 'horn' | 'vehicleEnter' | 'interact' | 'reload' | 'cycleCamera',
  ): void {
    switch (action) {
      case 'jump':
      case 'handbrake':
        this.input.triggerVirtualPress('Space');
        break;
      case 'horn':
        this.input.triggerVirtualPress(this.keybinds.horn);
        break;
      case 'vehicleEnter':
        this.input.triggerVirtualPress(this.keybinds.vehicleEnter);
        break;
      case 'interact':
        this.triggerInteract();
        break;
      case 'reload':
        this.input.triggerVirtualPress(this.keybinds.reload);
        break;
      case 'cycleCamera':
        this.input.triggerVirtualPress(this.keybinds.cycleCamera);
        break;
    }
  }

  public getProgressDetails(): {
    storyChapter: number;
    campaignSummary: CampaignSummaryView;
    ownedProperties: string[];
    transactions: EconomyTransaction[];
    activitiesCompleted: number;
    mouseSensitivity: number;
    maxGarageSlots: number;
  } {
    return {
      storyChapter: this.story.chapter,
      campaignSummary: getCampaignSummary(this.campaign),
      ownedProperties: [...this.ownedProperties],
      transactions: this.economy.transactions.slice(0, 10),
      activitiesCompleted: this.progression.activitiesCompleted,
      mouseSensitivity: this.input.getMouseSensitivity(),
      maxGarageSlots: computeMaxGarageSlots(this.ownedProperties),
    };
  }

  public selectCampaignChoice(missionId: number, optionId: string): void {
    const res = applyCampaignChoice(this.campaign, missionId, optionId);
    this.activeCampaignChoice = null;
    this.callbacks.onCampaignChoiceModal?.(null);
    if (res.applied) {
      this.recordCashGain(res.rewardCash, res.title, 'mission', res.repBonus);
      if (res.wantedEffect === 'clear') {
        clearWanted(this.wanted);
        this.police.clearAll();
      } else if (typeof res.wantedEffect === 'number' && this.wanted.stars < res.wantedEffect) {
        setWantedStars(this.wanted, res.wantedEffect);
      }
      this.sound.playMissionChime(true);
      this.showDialogue(`choice-${missionId}`, res.title, res.message, res.endingId ? 'Final da Campanha' : 'Decisão Registrada');
      this.persistSave();
    } else {
      this.input.setPointerLockAllowed(this.state === 'playing' && !this.activeShopPropertyModal && !this.dialogueLockedOpen);
    }
    this.checkDistrictAndPrompt(true);
    this.emitHudSnapshot(true);
    this.syncBodyState();
  }

  public dismissCampaignChoice(): void {
    if (!this.activeCampaignChoice) return;
    this.activeCampaignChoice = null;
    this.callbacks.onCampaignChoiceModal?.(null);
    this.input.setPointerLockAllowed(this.state === 'playing' && !this.activeShopPropertyModal && !this.dialogueLockedOpen);
    this.emitHudSnapshot(true);
  }

  private openCampaignChoice(modal: CampaignChoiceModal): void {
    this.dismissDialogue();
    this.input.setPointerLockAllowed(false);
    this.input.exitPointerLock();
    this.input.clearAll();
    this.activeCampaignChoice = modal;
    this.callbacks.onCampaignChoiceModal?.(modal);
    this.sound.playUiClick(580);
  }

  public manualSave(): boolean {
    const ok = this.persistSave();
    if (ok) {
      this.sound.playMissionChime(true);
    }
    return ok;
  }

  public newGameReset(): void {
    clearGameSave();
    this.economy = createEconomyState(250);
    this.progression = createProgressionState();
    this.story = createInitialStoryState();
    this.campaign = createInitialCampaignState();
    this.dismissCampaignChoice();
    this.dismissDialogue();
    this.police.clearAll();
    this.ownedProperties = [];
    this.player.cash = this.economy.cash;
    this.player.maxHealth = 100;
    this.player.health = 100;
    this.ghostHealth = 100;
    this.visitedDistricts.clear();
    this.visitedDistricts.add('copabacana-calcadao');
    resetMission(this.mission);
    this.collectibles.reset();
    this.collectiblesVisuals.syncVisibility();
    this.activeActivity = null;
    clearWanted(this.wanted);
    this.traffic.setGarageEntries([]);
    this.closeShopPropertyModal();
    this.resetPosition();
    this.showToast('new-game', 'Novo Jogo', 'Progresso reiniciado em Copabacana do Sul. Bom corre, Caio!');
    this.emitHudSnapshot(true);
    this.syncBodyState();
  }

  public closeShopPropertyModal(): void {
    if (!this.activeShopPropertyModal) return;
    this.activeShopPropertyModal = null;
    this.callbacks.onShopPropertyModal?.(null);
    this.input.setPointerLockAllowed(this.state === 'playing' && !this.activeCampaignChoice && !this.dialogueLockedOpen);
    this.emitHudSnapshot(true);
  }

  public buyShopItem(shopId: string, itemId: string): boolean {
    const shop = WORLD_SHOPS.find((s) => s.id === shopId);
    const item = shop?.items.find((it) => it.id === itemId);
    if (!shop || !item) return false;
    if (!spendCash(this.economy, item.price, `${item.name} (${shop.title})`, 'shop')) {
      this.sound.playUiClick(240);
      this.showToast('shop-poor', shop.title, 'Saldo insuficiente no Pix! Faça uma missão ou corrida.');
      return false;
    }
    this.player.cash = this.economy.cash;
    if (item.effect.kind === 'heal') {
      this.player.health = Math.min(this.player.maxHealth, this.player.health + item.effect.amount);
    } else if (item.effect.kind === 'maxHealthBoost') {
      this.player.maxHealth += item.effect.bonus;
      this.player.health = this.player.maxHealth;
    } else if (item.effect.kind === 'staminaRefill') {
      this.player.movement.stamina = 100;
      this.player.movement.exhausted = false;
    } else if (item.effect.kind === 'ammo') {
      this.combat.slots[item.effect.weaponId].reserveAmmo += item.effect.amount;
    }
    this.sound.playMissionChime(true);
    this.showToast('shop-buy', shop.title, `Comprou: ${item.name} (-R$ ${item.price}).`);
    this.openShopModal(shopId);
    this.persistSave();
    this.emitHudSnapshot(true);
    return true;
  }

  public buyProperty(propertyId: string): boolean {
    const prop = WORLD_PROPERTIES.find((p) => p.id === propertyId);
    if (!prop || isPropertyOwned(this.ownedProperties, prop.id)) return false;
    if (!spendCash(this.economy, prop.price, `Compra: ${prop.name}`, 'property')) {
      this.sound.playUiClick(240);
      this.showToast('prop-poor', prop.name, `Você precisa de R$ ${prop.price} para adquirir este imóvel.`);
      return false;
    }
    this.player.cash = this.economy.cash;
    this.ownedProperties.push(prop.id);
    const repRes = addReputation(this.progression, prop.repBonus);
    this.sound.playMissionChime(true);
    this.showToast(
      'prop-buy',
      prop.name,
      `Imóvel adquirido! +${prop.bonusGarageSlots} vagas na garagem e +${prop.repBonus} Rep${repRes.rankedUp ? ` · Novo nível: ${repRes.newRank.title}!` : '.'}`,
    );
    this.openPropertyModal(prop.id);
    this.persistSave();
    this.emitHudSnapshot(true);
    return true;
  }

  public enterOwnedProperty(propertyId: string): boolean {
    const prop = WORLD_PROPERTIES.find((p) => p.id === propertyId);
    if (!prop || !isPropertyOwned(this.ownedProperties, prop.id)) return false;
    this.player.health = this.player.maxHealth;
    this.ghostHealth = this.player.maxHealth;
    this.player.movement.stamina = 100;
    this.player.movement.exhausted = false;
    this.exteriorReturnPos = { x: prop.x, z: prop.z, yaw: this.player.movement.facingYaw };
    this.persistSave();
    this.sound.playMissionChime(true);
    this.closeShopPropertyModal();
    this.showToast('prop-rest', prop.name, 'Você descansou no seu imóvel: Vida 100%, fôlego cheio e jogo salvo!');
    return true;
  }

  private openShopModal(shopId: string): void {
    const shop = WORLD_SHOPS.find((s) => s.id === shopId);
    if (!shop) return;
    this.input.setPointerLockAllowed(false);
    this.input.clearAll();
    this.activeShopPropertyModal = {
      kind: 'shop',
      id: shop.id,
      title: shop.title,
      subtitle: shop.subtitle,
      openLabel: shop.openLabel,
      items: shop.items.map((it) => ({
        id: it.id,
        name: it.name,
        description: it.description,
        price: it.price,
        affordable: this.economy.cash >= it.price,
      })),
    };
    this.callbacks.onShopPropertyModal?.(this.activeShopPropertyModal);
  }

  private openPropertyModal(propertyId: string): void {
    const prop = WORLD_PROPERTIES.find((p) => p.id === propertyId);
    if (!prop) return;
    this.input.setPointerLockAllowed(false);
    this.input.clearAll();
    this.activeShopPropertyModal = {
      kind: 'property',
      id: prop.id,
      title: prop.name,
      subtitle: prop.districtLabel,
      description: prop.description,
      price: prop.price,
      owned: isPropertyOwned(this.ownedProperties, prop.id),
      bonusGarageSlots: prop.bonusGarageSlots,
    };
    this.callbacks.onShopPropertyModal?.(this.activeShopPropertyModal);
  }

  private hydrateSaveIfPresent(): void {
    const saved = loadGameFromStorage();
    if (!saved) return;
    this.economy = {
      cash: Math.max(0, Math.round(saved.cash)),
      totalEarned: Math.max(saved.cash, saved.totalEarned ?? saved.cash),
      totalSpent: Math.max(0, saved.totalSpent ?? 0),
      transactions: Array.isArray(saved.transactions) ? saved.transactions.slice(0, 30) : [],
    };
    this.player.cash = this.economy.cash;
    this.progression = {
      reputation: Math.max(0, saved.reputation ?? 0),
      activitiesCompleted: Math.max(0, saved.activitiesCompleted ?? 0),
    };
    if (saved.story) {
      this.story = { ...saved.story };
      if (this.story.chapter >= 2) {
        this.mission.stage = 'completed';
        this.mission.missionsCompleted = Math.max(this.mission.missionsCompleted, 1);
      }
    }
    if (saved.campaign && typeof saved.campaign.currentMissionId === 'number') {
      this.campaign = {
        currentMissionId: saved.campaign.currentMissionId,
        stage: saved.campaign.stage ?? 'talk_contact',
        completedIds: Array.isArray(saved.campaign.completedIds) ? [...saved.campaign.completedIds] : [],
        choices: saved.campaign.choices ? { ...saved.campaign.choices } : {},
        endingId: saved.campaign.endingId ?? null,
      };
    } else {
      this.campaign = createInitialCampaignState();
    }
    syncCampaignWithLegacy(this.campaign, this.story.chaptersCompleted);
    if (Array.isArray(saved.ownedProperties)) {
      this.ownedProperties = [...saved.ownedProperties];
    }
    if (Array.isArray(saved.garageEntries) && saved.garageEntries.length > 0) {
      this.traffic.setGarageEntries(saved.garageEntries);
    }
    if (Array.isArray(saved.visitedDistricts)) {
      for (const d of saved.visitedDistricts) this.visitedDistricts.add(d);
    }
    if (Array.isArray(saved.collectibles)) {
      this.collectibles.hydrate(saved.collectibles);
    }
    if (saved.timeOfDay) {
      const valid = TIME_CYCLE_ORDER.includes(saved.timeOfDay) ? saved.timeOfDay : 'afternoon';
      this.lighting.setTimeOfDay(valid, true);
    }
    if (typeof saved.autoCycleTime === 'boolean') {
      this.lighting.setAutoCycle(saved.autoCycleTime);
    }
    if (typeof saved.musicEnabled === 'boolean') {
      this.sound.setMusicEnabled(saved.musicEnabled);
    }
    if (typeof saved.mouseSensitivity === 'number') {
      this.input.setMouseSensitivity(saved.mouseSensitivity);
    }
    if (typeof saved.maxHealth === 'number' && saved.maxHealth >= 100) {
      this.player.maxHealth = saved.maxHealth;
      this.player.health = saved.maxHealth;
      this.ghostHealth = saved.maxHealth;
    }
    if (saved.ammoReserve) {
      this.combat.slots.pistol.reserveAmmo = saved.ammoReserve.pistol ?? this.combat.slots.pistol.reserveAmmo;
      this.combat.slots.smg.reserveAmmo = saved.ammoReserve.smg ?? this.combat.slots.smg.reserveAmmo;
      this.combat.slots.shotgun.reserveAmmo = saved.ammoReserve.shotgun ?? this.combat.slots.shotgun.reserveAmmo;
    }
  }

  private persistSave(): boolean {
    return saveGameToStorage({
      version: SAVE_SCHEMA_VERSION,
      savedAt: Date.now(),
      cash: this.economy.cash,
      totalEarned: this.economy.totalEarned,
      totalSpent: this.economy.totalSpent,
      transactions: this.economy.transactions,
      reputation: this.progression.reputation,
      activitiesCompleted: this.progression.activitiesCompleted,
      ownedProperties: this.ownedProperties,
      garageEntries: this.traffic.garageEntries,
      story: this.story,
      campaign: this.campaign,
      visitedDistricts: Array.from(this.visitedDistricts),
      timeOfDay: this.lighting.getTimeOfDay(),
      autoCycleTime: this.lighting.isAutoCycle(),
      musicEnabled: this.sound.isMusicEnabled(),
      collectibles: this.collectibles.getCollectedIds(),
      mouseSensitivity: this.input.getMouseSensitivity(),
      maxHealth: this.player.maxHealth,
      safePos: { x: this.exteriorReturnPos.x, z: this.exteriorReturnPos.z, yaw: this.exteriorReturnPos.yaw },
      ammoReserve: {
        pistol: this.combat.slots.pistol.reserveAmmo,
        smg: this.combat.slots.smg.reserveAmmo,
        shotgun: this.combat.slots.shotgun.reserveAmmo,
      },
    });
  }

  private recordCashGain(amount: number, label: string, kind: 'mission' | 'activity' | 'reward', repBonus = 0): void {
    earnCash(this.economy, amount, label, kind);
    this.player.cash = this.economy.cash;
    if (repBonus > 0) {
      const rep = addReputation(this.progression, repBonus);
      if (rep.rankedUp) {
        this.showToast('rank-up', `Novo Nível: ${rep.newRank.title}`, rep.newRank.unlockLabel);
      }
    }
    this.persistSave();
  }

  private applyQuality(quality: GraphicsQuality, notify: boolean): void {
    this.quality = quality;
    const radius = quality === 'low' ? 1 : quality === 'medium' ? 2 : 3;
    const far = quality === 'low' ? 480 : quality === 'medium' ? 760 : 1080;
    this.chunks.setActiveRadius(radius);
    this.cameraCtrl.setFar(far);
    this.rendererBundle.setQuality(quality);
    this.lighting.setQuality(quality, this.rendererBundle.isSoftwareGl);
    this.npcs.setQuality(quality);
    this.traffic.setQuality(quality);
    this.syncBodyState();
    if (notify) {
      this.sound.playUiClick(500);
      this.callbacks.onQualityChange(quality);
    }
  }

  public skipIntro(): void {
    if (this.state !== 'intro') return;
    this.sound.silenceContinuous();
    this.sound.playUiClick(460);
    this.state = transitionGameState(this.state, 'finishIntro');
    this.input.clearAll();
    this.callbacks.onIntroShotChange(null);
    this.chunks.update(0, -10);
    this.cameraCtrl.updateTitleTour(this.simElapsed, 0.016, true);
    this.syncBodyState();
    this.callbacks.onStateChange(this.state, this.getPauseStats());
  }

  public replayIntro(): void {
    if (this.state !== 'title') return;
    this.sound.unlock();
    this.sound.silenceContinuous();
    this.sound.playUiClick(540);
    this.state = transitionGameState(this.state, 'replayIntro');
    this.introElapsed = 0;
    this.lastIntroEmitAt = -1;
    this.lastIntroShotIndex = -1;
    this.input.clearAll();
    const sample = sampleIntroSequence(0);
    this.cameraCtrl.applyIntroSample(sample);
    this.emitIntroShot(sample, true);
    this.syncBodyState();
    this.callbacks.onStateChange(this.state, this.getPauseStats());
  }

  public startGame(): void {
    if (this.state !== 'title') return;
    this.sound.unlock();
    this.sound.playUiClick(560);
    this.state = transitionGameState(this.state, 'start');
    this.input.clearAll();
    this.blurActiveElement();
    this.player.movement.facingYaw = Math.PI;
    this.chunks.update(this.player.x, this.player.z);
    this.cameraCtrl.beginPlayTransition(this.player.movement.facingYaw);
    this.input.setPointerLockAllowed(true);
    this.syncBodyState();
    this.emitHudSnapshot(true);
    this.callbacks.onStateChange(this.state, this.getPauseStats());
    this.rendererBundle.renderer.domElement.focus({ preventScroll: true });
  }

  public pauseGame(): void {
    if (this.state !== 'playing') return;
    this.closeShopPropertyModal();
    this.dismissCampaignChoice();
    this.aimToggled = false;
    this.combat.aiming = false;
    this.state = transitionGameState(this.state, 'pause');
    this.input.clearAll();
    this.input.setPointerLockAllowed(false);
    this.input.exitPointerLock();
    this.sound.silenceContinuous();
    this.sound.playUiClick(360);
    this.syncBodyState();
    this.callbacks.onStateChange(this.state, this.getPauseStats());
  }

  public resumeGame(): void {
    if (this.state !== 'paused' && this.state !== 'map') return;
    this.sound.unlock();
    this.sound.playUiClick(520);
    this.state = transitionGameState(this.state, 'resume');
    this.input.clearAll();
    this.blurActiveElement();
    this.callbacks.onWorldMapUpdate?.(null);
    this.input.setPointerLockAllowed(!this.activeShopPropertyModal && !this.activeCampaignChoice && !this.dialogueLockedOpen);
    this.syncBodyState();
    this.callbacks.onStateChange(this.state, this.getPauseStats());
    this.rendererBundle.renderer.domElement.focus({ preventScroll: true });
  }

  public toggleMap(): void {
    if (this.state === 'playing') {
      this.closeShopPropertyModal();
      this.dismissCampaignChoice();
      this.aimToggled = false;
      this.combat.aiming = false;
      this.state = 'map';
      this.input.clearAll();
      this.input.setPointerLockAllowed(false);
      this.input.exitPointerLock();
      this.sound.silenceContinuous();
      this.sound.playUiClick(500);
      this.callbacks.onWorldMapUpdate?.(this.buildWorldMapSnapshot());
      this.syncBodyState();
      this.callbacks.onStateChange(this.state, this.getPauseStats());
    } else if (this.state === 'map') {
      this.resumeGame();
    }
  }

  public togglePause(): void {
    if (this.state === 'playing') this.pauseGame();
    else if (this.state === 'map') this.resumeGame();
    else if (this.state === 'paused') this.resumeGame();
  }

  public restartAfterGameOver(): void {
    this.sound.unlock();
    this.sound.playUiClick(540);
    this.exitVehicleImmediate();
    if (this.activeInterior) this.leaveInteriorImmediate();
    clearWanted(this.wanted);
    this.police.clearAll();
    this.dismissDialogue();
    this.dismissCampaignChoice();
    this.player.health = this.player.maxHealth;
    this.ghostHealth = 100;
    this.player.resetToSpawn(false);
    this.npcs.resetDepotEnemies();
    this.callbacks.onGameOver?.(null);
    this.state = 'playing';
    this.input.clearAll();
    this.cameraCtrl.snapToActor(
      this.player.x,
      this.player.y,
      this.player.z,
      this.player.movement.facingYaw,
      'onFoot',
      this.city.occluders,
    );
    this.syncBodyState();
    this.emitHudSnapshot(true);
    this.callbacks.onStateChange(this.state, this.getPauseStats());
  }

  public resetPosition(): void {
    this.sound.unlock();
    this.sound.playUiClick(480);
    this.exitVehicleImmediate();
    if (this.activeInterior) this.leaveInteriorImmediate();
    this.player.resetToSpawn(false);
    this.chunks.update(this.player.x, this.player.z);
    this.cameraCtrl.snapToActor(
      this.player.x,
      this.player.y,
      this.player.z,
      this.player.movement.facingYaw,
      'onFoot',
      this.city.occluders,
    );
    this.dismissDialogue();
    this.checkDistrictAndPrompt(true);
    if (this.state === 'paused' || this.state === 'map') {
      this.resumeGame();
    }
  }

  public returnToTitle(): void {
    if (this.state === 'title') return;
    this.sound.silenceContinuous();
    this.sound.playUiClick(340);
    this.exitVehicleImmediate();
    if (this.activeInterior) this.leaveInteriorImmediate();
    clearWanted(this.wanted);
    this.police.clearAll();
    resetMission(this.mission);
    this.story = createInitialStoryState();
    this.campaign = createInitialCampaignState();
    this.dismissDialogue();
    this.dismissCampaignChoice();
    this.player.health = this.player.maxHealth;
    this.player.cash = 250;
    this.npcs.resetDepotEnemies();
    this.state = transitionGameState(this.state, 'returnTitle');
    this.input.clearAll();
    this.callbacks.onIntroShotChange(null);
    this.callbacks.onPromptChange(null);
    this.callbacks.onWorldMapUpdate?.(null);
    this.callbacks.onGameOver?.(null);
    this.activePrompt = null;
    this.player.resetToSpawn(true);
    this.chunks.update(0, -10);
    this.cameraCtrl.updateTitleTour(this.simElapsed, 0.016, false);
    this.syncBodyState();
    this.callbacks.onStateChange(this.state, this.getPauseStats());
  }

  public toggleMute(): void {
    this.sound.unlock();
    const muted = this.sound.toggleMute();
    this.callbacks.onMuteChange(muted);
  }

  public equipWeapon(id: WeaponId): void {
    if (this.inVehicle) return;
    if (selectWeapon(this.combat, id)) {
      this.aimToggled = false;
      this.combat.aiming = false;
      this.combat.lockedTargetId = null;
      this.targetIndicator.update(null, this.simElapsed);
      this.player.setWeaponVisual(id);
      this.input.setArmedMode(id !== 'unarmed');
      this.sound.playUiClick(id === 'unarmed' ? 380 : 620);
      this.emitHudSnapshot(true);
    }
  }

  public triggerInteract(): void {
    if (this.state !== 'playing' || this.vehicleTransition || this.activeCampaignChoice) return;
    this.sound.unlock();

    if (this.dialogueLockedOpen || this.inspectTimer > 0) {
      this.dismissDialogue();
      this.sound.playUiClick(420);
      return;
    }

    const prompt = this.activePrompt;
    if (!prompt) {
      const nearest = findNearestLandmark(this.player.x, this.player.z);
      if (nearest) {
        this.showToast(nearest.id, nearest.title, nearest.message);
      }
      return;
    }

    if (prompt.kind === 'campaign_objective') {
      const active = getCurrentCampaignMission(this.campaign);
      if (active && this.campaign.stage === 'await_choice') {
        const modal = buildChoiceModalForMission(active);
        if (modal) this.openCampaignChoice(modal);
      }
      return;
    }

    if (prompt.kind === 'vehicle') {
      this.tryEnterOrExitVehicle();
      return;
    }

    if (prompt.kind === 'shop') {
      this.openShopModal(prompt.id.replace('shop-', ''));
      return;
    }

    if (prompt.kind === 'property') {
      this.openPropertyModal(prompt.id.replace('prop-poi-', ''));
      return;
    }

    if (prompt.kind === 'story_npc' || prompt.id === 'story-bia' || prompt.id === 'story-valdir') {
      const charId = prompt.id === 'story-bia' ? 'bia' : 'valdir';
      if (this.story.chapter >= 4) {
        const cRes = onTalkToCampaignContact(this.campaign, charId);
        if (cRes.wantedOnStart && this.wanted.stars < cRes.wantedOnStart) {
          setWantedStars(this.wanted, cRes.wantedOnStart);
        }
        this.sound.playUiClick(cRes.advanced ? 680 : 600);
        if (cRes.choiceModal) {
          this.openCampaignChoice(cRes.choiceModal);
        } else {
          this.showDialogue(`camp-${charId}`, cRes.speakerName, cRes.message, cRes.speakerRole);
        }
        if (cRes.advanced) this.persistSave();
        this.emitHudSnapshot(true);
        return;
      }
      const res = onTalkToStoryCharacter(this.story, charId);
      syncCampaignWithLegacy(this.campaign, this.story.chaptersCompleted);
      if (res.rewardCash > 0 || res.repBonus > 0) {
        this.recordCashGain(res.rewardCash, res.completedChapter ? `Capítulo ${res.completedChapter}` : 'História Vice Rio', 'mission', res.repBonus);
        this.sound.playMissionChime(true);
      } else {
        this.sound.playUiClick(640);
      }
      this.showDialogue(`story-${charId}`, STORY_CHARACTERS[charId].name, res.message, STORY_CHARACTERS[charId].role);
      this.emitHudSnapshot(true);
      return;
    }

    if (prompt.kind === 'race' || prompt.kind === 'courier') {
      const actId = (prompt.id.startsWith('act-')
        ? prompt.id.slice(4)
        : prompt.kind === 'race'
          ? 'corrida-ponte'
          : 'entrega-pix') as ActivityDef['id'];
      if (!isActivityUnlocked(actId, this.progression.reputation)) {
        this.sound.playUiClick(240);
        this.showToast('act-locked', 'Atividade Bloqueada', 'Ganhe mais Reputação em missões, corridas ou propriedades para liberar!');
        return;
      }
      const def = PHASE4_ACTIVITIES[actId];
      this.activeActivity = startActivity(actId);
      this.sound.playMissionChime(true);
      this.showToast(
        `${actId}-start`,
        def.title,
        `Siga os ${def.checkpoints.length} checkpoints antes do tempo acabar! Prêmio: R$ ${def.rewardCash} (+${def.repBonus} Rep).`,
      );
      this.emitHudSnapshot(true);
      return;
    }

    if (prompt.kind === 'garage') {
      const isEast = prompt.id === 'poi-garage-east';
      const garageTitle = isEast ? 'Garagem do Estagiário' : 'Garagem do Chinelão';
      const spawnX = isEast ? 432 : -84;
      const spawnZ = isEast ? -109.5 : -97.5;
      const maxSlots = computeMaxGarageSlots(this.ownedProperties);
      if (this.inVehicle) {
        const res = this.traffic.storePlayerVehicleInGarage(maxSlots);
        if (res.ok) {
          this.showToast(
            'garage-saved',
            garageTitle,
            `${res.name} guardado na vaga (${res.count}/${maxSlots})! Veículo registrado como seu (sem alerta policial).`,
          );
          this.sound.playMissionChime(true);
          this.persistSave();
        } else {
          this.showToast(
            'garage-full',
            garageTitle,
            `Todas as ${maxSlots} vagas estão cheias! Compre propriedades na cidade para liberar mais vagas.`,
          );
          this.sound.playUiClick(300);
        }
      } else {
        const count = this.traffic.garageEntries.length;
        if (count === 0) {
          this.showToast(
            'garage-empty',
            garageTitle,
            'Garagem vazia. Dirija qualquer carro até aqui e aperte E para guardar!',
          );
        } else {
          const slot = this.garageCycleIdx % count;
          this.garageCycleIdx++;
          const spawned = this.traffic.spawnFromGarage(slot, spawnX, spawnZ, Math.PI / 2);
          if (spawned) {
            this.showToast('garage-spawn', garageTitle, `${spawned.name} pronto na saída da garagem!`);
            this.sound.playUiClick(640);
          }
        }
      }
      this.emitHudSnapshot(true);
      return;
    }

    if (prompt.kind === 'repair') {
      const repairTitle = prompt.id === 'poi-repair-east' ? 'Oficina Martelo Digital' : 'Oficina Martelinho de Ouro';
      if (this.inVehicle) {
        if (this.economy.cash >= 150) {
          if (this.traffic.repairPlayerVehicle()) {
            spendCash(this.economy, 150, `Reparo (${repairTitle})`, 'repair');
            this.player.cash = this.economy.cash;
            this.persistSave();
            this.showToast('repair-ok', repairTitle, 'Lataria zerada, freio novo e cheirinho de coco! (-R$ 150)');
            this.sound.playMissionChime(true);
          } else {
            this.showToast('repair-skip', repairTitle, 'Seu carro já tá novinho, chefia!');
          }
        } else {
          this.showToast('repair-poor', repairTitle, 'Precisa de R$ 150 pro martelinho mágico.');
        }
      } else {
        this.showToast('repair-info', repairTitle, 'Traga um veículo avariado aqui para consertar por R$ 150.');
      }
      this.emitHudSnapshot(true);
      return;
    }

    if (prompt.kind === 'interior_enter' || prompt.kind === 'mission_objective') {
      const targetId: InteriorId =
        prompt.id === 'door-depot'
          ? 'galpao-do-ze'
          : prompt.id === 'door-coworking'
            ? 'coworking-pix'
            : 'bar-ze-boleto';
      this.enterInterior(targetId);
      return;
    }

    if (prompt.kind === 'interior_exit') {
      this.leaveInteriorImmediate();
      return;
    }

    if (prompt.kind === 'pickup') {
      if (onPickupBriefcase(this.mission)) {
        const depot = this.interiors['galpao-do-ze'];
        if (depot.briefcaseMesh) depot.briefcaseMesh.visible = false;
        addCrimeHeat(this.wanted, 'missionSteal');
        this.sound.playMissionChime(true);
        this.showToast(
          'briefcase-got',
          'Maleta do Caderninho!',
          'Você pegou o caderninho de fiado! A PMVR ouviu a confusão — saia do depósito e despiste a polícia!',
        );
        this.emitHudSnapshot(true);
      }
      return;
    }

    if (prompt.kind === 'mission_contact' || prompt.kind === 'campaign_npc' || resolveContactIdFromPrompt(prompt.id) !== null) {
      const contactId = resolveContactIdFromPrompt(prompt.id);
      this.npcs.startTalk(prompt.id, this.player.x, this.player.z);
      if (contactId === 'toninho' && this.story.chapter < 4) {
        const res = onTalkToMissionContact(this.mission);
        if (res.reward > 0) {
          this.recordCashGain(res.reward, 'Cap. 1 · Um Favor Nada Favorável', 'mission', 140);
          advanceAfterChapter1(this.story);
          syncCampaignWithLegacy(this.campaign, this.story.chaptersCompleted);
          this.persistSave();
          this.sound.playMissionChime(true);
        } else {
          this.sound.playUiClick(640);
        }
        this.showDialogue('toninho-msg', 'Toninho do Pix', res.message, 'Contato do Bairro', prompt.id);
        this.emitHudSnapshot(true);
        return;
      }
      if (contactId && this.story.chapter >= 4) {
        const cRes = onTalkToCampaignContact(this.campaign, contactId);
        if (cRes.wantedOnStart && this.wanted.stars < cRes.wantedOnStart) {
          setWantedStars(this.wanted, cRes.wantedOnStart);
        }
        this.sound.playUiClick(cRes.advanced ? 680 : 600);
        if (cRes.choiceModal) {
          this.openCampaignChoice(cRes.choiceModal);
        } else {
          this.showDialogue(`camp-${contactId}`, cRes.speakerName, cRes.message, cRes.speakerRole, prompt.id);
        }
        if (cRes.advanced) this.persistSave();
        this.emitHudSnapshot(true);
        return;
      }
      if (contactId) {
        const member = CAMPAIGN_CAST[contactId];
        this.sound.playUiClick(600);
        this.showDialogue(`cast-${contactId}`, member.name, member.idleLine, member.role, prompt.id);
        return;
      }
    }

    if (prompt.kind === 'npc') {
      const msg = this.npcs.startTalk(prompt.id, this.player.x, this.player.z);
      if (msg) {
        this.sound.playUiClick(620);
        this.showDialogue(msg.id, msg.title, msg.message, msg.subtitle, prompt.id);
      }
      return;
    }

    const nearest = findNearestLandmark(this.player.x, this.player.z);
    if (nearest) {
      this.showToast(nearest.id, nearest.title, nearest.message);
    }
  }

  private showDialogue(id: string, title: string, message: string, subtitle?: string, npcId?: string): void {
    this.dialogueLockedOpen = true;
    this.inspectTimer = 0;
    this.activeDialogueNpcId = npcId ?? null;
    this.input.setPointerLockAllowed(false);
    this.callbacks.onInspectMessage({ id, title, subtitle, message, isDialogue: true });
    this.syncBodyState();
  }

  private dismissDialogue(): void {
    if (this.activeDialogueNpcId) {
      this.npcs.endTalk(this.activeDialogueNpcId);
      this.activeDialogueNpcId = null;
    }
    const wasOpen = this.dialogueLockedOpen || this.inspectTimer > 0;
    this.dialogueLockedOpen = false;
    this.inspectTimer = 0;
    if (wasOpen) {
      this.callbacks.onInspectMessage(null);
    }
    this.input.setPointerLockAllowed(this.state === 'playing' && !this.activeShopPropertyModal && !this.activeCampaignChoice);
    if (wasOpen) this.syncBodyState();
  }

  private showToast(id: string, title: string, message: string, subtitle?: string): void {
    if (this.dialogueLockedOpen) return;
    this.inspectTimer = 6.8;
    this.callbacks.onInspectMessage({ id, title, subtitle, message, isDialogue: false });
  }

  private tryWitnessCall(kind: 'gunshot' | 'carjack', x: number, z: number): void {
    const witness = this.npcs.findWitnessForCrime(x, z, kind);
    if (!witness) return;
    const dist = Math.hypot(witness.x - x, witness.z - z);
    if (!isWitnessCallEligible(kind, dist, this.lastWitnessCallAt, this.simElapsed, 8)) return;
    this.lastWitnessCallAt = this.simElapsed;
    const prevStars = this.wanted.stars;
    addCrimeHeat(this.wanted, kind, kind === 'gunshot' ? 0.55 : 0.4);
    if (this.wanted.stars > prevStars) {
      this.showToast('pmvr-190', 'Chamado 190', 'Uma testemunha acionou a PMVR! Viaturas a caminho.');
    }
  }

  private enterInterior(id: InteriorId): void {
    if (this.inVehicle) this.exitVehicleImmediate();
    this.exteriorReturnPos = { x: this.player.x, z: this.player.z, yaw: this.player.movement.facingYaw };
    this.activeInterior = id;

    this.city.root.visible = false;
    this.collectiblesVisuals.root.visible = false;
    this.traffic.group.visible = false;
    this.npcs.group.visible = false;
    this.police.group.visible = false;

    const built = this.interiors[id];
    built.group.visible = true;
    this.npcs.depotEnemiesGroup.visible = id === 'galpao-do-ze';

    this.player.x = built.spawn.x;
    this.player.z = built.spawn.z;
    this.player.y = 0;
    this.player.movement.vx = 0;
    this.player.movement.vz = 0;
    this.player.movement.facingYaw = built.spawn.yaw;
    this.player.syncTransform();

    if (id === 'galpao-do-ze') {
      if (onEnterDepotInterior(this.mission)) {
        this.showToast(
          'depot-in',
          'Depósito do Zé',
          'Cléber e Valdir estão guardando a maleta dourada lá no fundo! Use as caixas de cobertura (1-4 para armas).',
        );
      }
      if (built.briefcaseMesh) {
        built.briefcaseMesh.visible = !this.mission.briefcaseCollected;
      }
    } else if (id === 'coworking-pix') {
      this.showToast(
        'coworking-in',
        'Coworking do Pix',
        'Café coado em startup, pufe colorido e Wi-Fi 600% mais rápido que no Morro do Wi-Fi Fraco.',
      );
    } else {
      this.showToast(
        'bar-in',
        'Boteco do Zé Boleto',
        'Café passado, salgado de estufa e a melhor fofoca de Copabacana.',
      );
    }

    this.sound.playDoorSlam(true);
    this.cameraCtrl.snapToActor(
      this.player.x,
      0,
      this.player.z,
      this.player.movement.facingYaw,
      'interior',
      [],
      (x1, z1, x2, z2) => this.raycastCameraWall(x1, z1, x2, z2),
    );
    this.checkDistrictAndPrompt(true);
    this.emitHudSnapshot(true);
  }

  private leaveInteriorImmediate(): void {
    if (!this.activeInterior) return;
    const prevId = this.activeInterior;
    this.interiors[prevId].group.visible = false;
    this.npcs.depotEnemiesGroup.visible = false;
    this.activeInterior = null;

    this.city.root.visible = true;
    this.collectiblesVisuals.root.visible = true;
    this.traffic.group.visible = true;
    this.npcs.group.visible = true;
    this.police.group.visible = true;

    this.player.x = this.exteriorReturnPos.x;
    this.player.z = this.exteriorReturnPos.z;
    this.player.y = groundHeightAt(this.player.x, this.player.z);
    this.player.movement.vx = 0;
    this.player.movement.vz = 0;
    this.player.syncTransform();

    this.sound.playDoorSlam(false);
    this.chunks.update(this.player.x, this.player.z);
    this.cameraCtrl.snapToActor(this.player.x, this.player.y, this.player.z, this.player.movement.facingYaw, 'onFoot', this.city.occluders);
    this.checkDistrictAndPrompt(true);
    this.emitHudSnapshot(true);
  }

  private tryEnterOrExitVehicle(): void {
    if (this.vehicleTransition || this.activeInterior) return;

    if (this.inVehicle) {
      const v = this.traffic.releasePlayerVehicle();
      if (!v) return;
      const door = this.traffic.getDoorWorldPosition(v, -1);
      this.inVehicle = false;
      this.player.rig.root.visible = true;
      this.player.x = v.x;
      this.player.z = v.z;
      this.player.y = v.y;
      this.vehicleTransition = {
        phase: 'exiting',
        vehicle: v,
        timer: 0,
        duration: 0.42,
        startX: v.x,
        startZ: v.z,
        endX: door.x,
        endZ: door.z,
      };
      this.player.animator.setVehiclePose('exitVehicle', 0);
      this.sound.playDoorSlam(false);
      this.emitHudSnapshot(true);
      return;
    }

    const nearest = this.traffic.findNearestEnterableVehicle(this.player.x, this.player.z, 4.4);
    if (!nearest) return;

    const claimed = this.traffic.claimVehicle(nearest.id);
    if (!claimed) return;

    const door = this.traffic.getDoorWorldPosition(claimed.vehicle, -1);
    this.aimToggled = false;
    this.combat.aiming = false;
    this.combat.lockedTargetId = null;
    this.targetIndicator.update(null, this.simElapsed);
    if (this.combat.activeWeapon !== 'unarmed') {
      selectWeapon(this.combat, 'unarmed');
      this.player.setWeaponVisual('unarmed');
      this.input.setArmedMode(false);
    }

    if (claimed.hadDriver) {
      this.npcs.spawnEjectedDriver(door.x - 0.6, door.z, this.player.x, this.player.z);
      this.npcs.notifyThreat(claimed.vehicle.x, claimed.vehicle.z, 'carjack', 20);
      addCrimeHeat(this.wanted, 'carjack', claimed.vehicle.isPolice ? 1.8 : 1.0);
      this.tryWitnessCall('carjack', claimed.vehicle.x, claimed.vehicle.z);
      this.showToast(
        'carjack',
        'Veículo Tomado!',
        `${claimed.vehicle.name} roubado em plena rua! Cuidado com a PMVR.`,
      );
    } else if (claimed.vehicle.isPolice) {
      addCrimeHeat(this.wanted, 'carjack', 1.5);
    }

    this.vehicleTransition = {
      phase: 'entering',
      vehicle: claimed.vehicle,
      timer: 0,
      duration: 0.48,
      startX: this.player.x,
      startZ: this.player.z,
      endX: claimed.vehicle.x,
      endZ: claimed.vehicle.z,
    };
    this.player.animator.setVehiclePose('enterVehicle', 0);
    this.sound.playDoorSlam(true);
    this.emitHudSnapshot(true);
  }

  private exitVehicleImmediate(): void {
    const v = this.traffic.releasePlayerVehicle();
    if (v) {
      const door = this.traffic.getDoorWorldPosition(v, -1);
      this.player.x = door.x;
      this.player.z = door.z;
    }
    this.inVehicle = false;
    this.vehicleTransition = null;
    this.player.rig.root.visible = true;
    this.player.animator.setVehiclePose(null, 0);
  }

  private getPauseStats(): PauseStats {
    const npcCounts = this.npcs.getCounts();
    const vehCounts = this.traffic.getCounts();
    const rank = getRankForReputation(this.progression.reputation);
    return {
      distanceMeters: Math.round(this.player.distanceTraveled),
      districtName: this.activeInterior ? this.interiors[this.activeInterior].title : this.currentDistrict.name,
      zoomPercent: formatZoomPercent(this.cameraCtrl.getZoom()),
      npcsActive: npcCounts.near + npcCounts.mid,
      vehiclesActive: vehCounts.active,
      cash: Math.round(this.economy.cash),
      wantedStars: this.wanted.stars,
      missionsDone: Math.max(this.campaign.completedIds.length, this.mission.missionsCompleted + Math.max(0, this.story.chaptersCompleted - 1)),
      garageCount: this.traffic.garageEntries.length,
      garageMax: computeMaxGarageSlots(this.ownedProperties),
      reputation: this.progression.reputation,
      rankTitle: rank.current.title,
      rankProgress: rank.progress,
      propertiesOwned: this.ownedProperties.length,
      propertiesTotal: WORLD_PROPERTIES.length,
      totalEarned: Math.round(this.economy.totalEarned),
      totalSpent: Math.round(this.economy.totalSpent),
      discoveredDistricts: this.visitedDistricts.size,
      totalDistricts: MAJOR_DISTRICT_IDS.length,
      collectiblesFound: this.collectibles.getFoundCount(),
      collectiblesTotal: this.collectibles.getTotalCount(),
    };
  }

  private emitIntroShot(sample: ReturnType<typeof sampleIntroSequence>, force: boolean): void {
    const shotChanged = sample.shotIndex !== this.lastIntroShotIndex;
    if (!force && !shotChanged && this.introElapsed - this.lastIntroEmitAt < 0.08) return;
    this.lastIntroEmitAt = this.introElapsed;
    this.lastIntroShotIndex = sample.shotIndex;
    this.callbacks.onIntroShotChange({
      index: sample.shotIndex,
      total: INTRO_SHOTS.length,
      kicker: sample.shot.kicker,
      caption: sample.shot.caption,
      showTitle: sample.shot.showTitle,
      progress: sample.progress,
      fadeOpacity: sample.fadeOpacity,
    });
  }

  private triggerGameOver(reason: 'wasted' | 'busted'): void {
    if (this.state === 'gameover') return;
    this.closeShopPropertyModal();
    this.dismissCampaignChoice();
    this.dismissDialogue();
    this.state = 'gameover';
    this.input.clearAll();
    this.input.setPointerLockAllowed(false);
    this.input.exitPointerLock();
    this.sound.silenceContinuous();
    this.sound.playUiClick(220);
    this.callbacks.onGameOver?.({
      reason,
      cash: Math.round(this.economy.cash),
      missionsDone: Math.max(this.campaign.completedIds.length, this.mission.missionsCompleted + Math.max(0, this.story.chaptersCompleted - 1)),
    });
    this.syncBodyState();
    this.callbacks.onStateChange(this.state, this.getPauseStats());
  }

  private fixedUpdate(dt: number): void {
    if (this.state !== 'paused' && this.state !== 'map') {
      this.simElapsed += dt;
    }

    if (this.state === 'intro') {
      if (this.input.consumePress('Enter') || this.input.consumePress('Space') || this.input.consumePress('Escape')) {
        this.skipIntro();
        this.input.clearEdges();
        return;
      }
      this.introElapsed += dt;
      const sample = sampleIntroSequence(this.introElapsed);
      if (sample.finished) {
        this.skipIntro();
        this.input.clearEdges();
        return;
      }
      this.emitIntroShot(sample, false);
      this.stepAmbientWorld(dt, (sample.pos.x + sample.target.x) * 0.5, (sample.pos.z + sample.target.z) * 0.5, false);
      this.input.consumeOrbitDelta();
      this.input.consumeWheelDelta();
      this.input.clearEdges();
      return;
    }

    if (this.state === 'title') {
      if (this.input.consumePress('Enter') || this.input.consumePress('Space')) {
        this.startGame();
        this.input.clearEdges();
        return;
      }
      this.stepAmbientWorld(dt, 0, -10, false);
      this.input.consumeOrbitDelta();
      this.input.consumeWheelDelta();
      this.input.clearEdges();
      return;
    }

    if (this.input.consumePress('Escape') || this.input.consumePress('KeyP')) {
      if (this.activeCampaignChoice) {
        this.dismissCampaignChoice();
      } else if (this.activeShopPropertyModal) {
        this.closeShopPropertyModal();
      } else if (this.dialogueLockedOpen || this.inspectTimer > 0) {
        this.dismissDialogue();
      } else {
        this.togglePause();
      }
      this.input.clearEdges();
      return;
    }

    if (this.input.consumePress(this.keybinds.openMap)) {
      this.toggleMap();
      this.input.clearEdges();
      return;
    }

    if (this.input.consumePress(this.keybinds.toggleMute)) {
      this.toggleMute();
    }

    if (this.input.consumePress('F3')) {
      this.callbacks.onToggleDiagnostics();
    }

    if (this.state !== 'playing' || this.activeShopPropertyModal || this.activeCampaignChoice) {
      this.sound.silenceContinuous();
      this.input.consumeOrbitDelta();
      this.input.consumeWheelDelta();
      this.input.clearEdges();
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.tracers.update(dt * 0.25);
      this.input.clearEdges();
      return;
    }

    // Orbit, zoom, camera cycle, recenter (sensitivity scaled cleanly in InputManager)
    const orbit = this.input.consumeOrbitDelta();
    if (orbit.dx !== 0 || orbit.dy !== 0) {
      this.cameraCtrl.applyOrbitDrag(orbit.dx, orbit.dy);
    }
    if (this.input.consumePress(this.keybinds.cycleCamera)) {
      this.notifyZoom(this.cameraCtrl.cyclePreset());
    }
    if (this.input.consumePress(this.keybinds.recenterCamera)) {
      this.cameraCtrl.recenterBehind(this.player.movement.facingYaw);
    }
    const wheel = this.input.consumeWheelDelta();
    let zoomDelta = wheel !== 0 ? wheel * 0.00095 : 0;
    if (this.input.isZoomInHeld()) zoomDelta -= dt * 0.9;
    if (this.input.isZoomOutHeld()) zoomDelta += dt * 0.9;
    if (zoomDelta !== 0) {
      this.notifyZoom(this.cameraCtrl.adjustZoom(zoomDelta));
    }

    // Weapon slots 1-4
    if (this.input.consumePress('Digit1')) this.equipWeapon(WEAPON_ORDER[0]);
    if (this.input.consumePress('Digit2')) this.equipWeapon(WEAPON_ORDER[1]);
    if (this.input.consumePress('Digit3')) this.equipWeapon(WEAPON_ORDER[2]);
    if (this.input.consumePress('Digit4')) this.equipWeapon(WEAPON_ORDER[3]);

    // Interact & Enter/Exit Vehicle
    if (this.input.consumePress(this.keybinds.interact)) {
      this.triggerInteract();
    }
    if (this.input.consumePress(this.keybinds.vehicleEnter)) {
      this.tryEnterOrExitVehicle();
    }

    // Vehicle enter/exit animation transition
    if (this.vehicleTransition) {
      const tr = this.vehicleTransition;
      tr.timer += dt;
      const t = Math.min(1, tr.timer / tr.duration);
      this.player.x = tr.startX + (tr.endX - tr.startX) * t;
      this.player.z = tr.startZ + (tr.endZ - tr.startZ) * t;
      this.player.y = tr.vehicle.y + Math.sin(t * Math.PI) * 0.16;
      this.player.movement.facingYaw = tr.vehicle.yaw;
      this.player.syncTransform();
      this.player.animator.setVehiclePose(tr.phase === 'entering' ? 'enterVehicle' : 'exitVehicle', t);

      if (t >= 1) {
        this.player.animator.setVehiclePose(null, 0);
        if (tr.phase === 'entering') {
          this.inVehicle = true;
          this.player.rig.root.visible = false;
        } else {
          this.player.rig.root.visible = true;
          this.player.y = groundHeightAt(this.player.x, this.player.z);
          this.player.syncTransform();
        }
        this.vehicleTransition = null;
        this.emitHudSnapshot(true);
      }
      this.input.clearEdges();
      return;
    }

    const axes = this.input.getMoveAxes();
    const sprint = this.input.isSprinting();
    if (axes.x !== 0 || axes.z !== 0) this.sound.unlock();

    if (this.inVehicle) {
      const throttle = -axes.z; // W (-1 on Z axis) = +1 forward throttle
      const steer = axes.x;
      const handbrake = this.input.isHeld('Space');
      if (this.hornCooldown > 0) this.hornCooldown = Math.max(0, this.hornCooldown - dt);
      if (this.input.consumePress(this.keybinds.horn) && this.hornCooldown <= 0) {
        this.hornCooldown = 0.65;
        this.sound.playCarHorn(0, 1.0);
        this.npcs.notifyHorn(this.player.x, this.player.z);
      }
      const driven = this.traffic.stepPlayerVehicle(
        dt,
        { throttle, steer, handbrake },
        this.exteriorCollisions,
        (impact) => {
          this.sound.playCollision(impact, 0);
          if (impact > 0.65) {
            this.player.applyDamage(impact * 8);
          }
        },
      );
      if (driven) {
        this.player.x = driven.x;
        this.player.y = driven.y;
        this.player.z = driven.z;
        this.player.movement.facingYaw = driven.yaw;
        this.player.movement.vx = Math.sin(driven.yaw) * driven.speed;
        this.player.movement.vz = Math.cos(driven.yaw) * driven.speed;
        this.player.distanceTraveled += Math.abs(driven.speed) * dt;
        this.player.syncTransform();
      }
    } else {
      const hopPressed = this.input.consumePress('Space');
      this.player.stepPhysics(
        dt,
        axes.x,
        axes.z,
        sprint,
        hopPressed,
        this.cameraCtrl.yaw,
        this.activeCollisions(),
        this.sound,
      );

      // Combat update (lock-on targeting, reload, gunfire)
      this.stepCombat(dt);

      if (!this.activeInterior) {
        this.traffic.resolveActorAgainstVehicles(this.player.x, this.player.z, this.player.radius, _vehPush);
        if (_vehPush.hit) {
          this.exteriorCollisions.resolveCircle(_vehPush.x, _vehPush.z, this.player.radius, _staticFix, 2);
          this.player.x = _staticFix.x;
          this.player.z = _staticFix.z;
          this.player.syncTransform();
        }
      }
    }

    // Step interiors combat OR exterior ambient world
    if (this.activeInterior === 'galpao-do-ze') {
      this.npcs.updateDepotEnemies(
        dt,
        this.player.x,
        this.player.z,
        this.activeCollisions(),
        (fx, fz, tx, tz, hitPlayer) => {
          this.sound.playGunshot('pistol', Math.hypot(fx - tx, fz - tz));
          this.tracers.spawn(fx, 1.25, fz, tx, 1.2, tz);
          if (hitPlayer) {
            this.player.applyDamage(9);
            this.sound.playHitImpact(false);
          }
        },
      );
      const bm = this.interiors['galpao-do-ze'].briefcaseMesh;
      if (bm && bm.visible) {
        bm.rotation.y += dt * 1.4;
      }
    } else if (!this.activeInterior) {
      this.chunks.update(this.player.x, this.player.z);
      this.stepAmbientWorld(dt, this.player.x, this.player.z, true);
    }

    // Wanted level & police LOS check (cruisers + active on-foot PMVR officers)
    const seenByPolice =
      !this.activeInterior &&
      this.wanted.stars > 0 &&
      (this.traffic.hasPoliceLineOfSight(this.player.x, this.player.z, this.exteriorCollisions, 46) ||
        this.police.hasLineOfSight(this.player.x, this.player.z, this.exteriorCollisions, 40));
    stepWanted(this.wanted, dt, seenByPolice);

    // Mission progression checks
    stepMissionProximity(
      this.mission,
      this.player.x,
      this.player.z,
      this.activeInterior !== null,
      this.wanted.stars,
    );

    // Story chapter proximity milestones (M2 Maracanã / M3 Cristo) + Campaign M4–M32
    if (!this.activeInterior) {
      const storyEv = stepStoryProximity(this.story, this.player.x, this.player.z);
      if (storyEv.event) {
        syncCampaignWithLegacy(this.campaign, this.story.chaptersCompleted);
        this.recordCashGain(storyEv.rewardCash, storyEv.event === 'cristo_done' ? 'Cap. 3 · O Último Trem do Porto' : 'Planilha do Maracanã', 'mission', storyEv.repBonus);
        this.sound.playMissionChime(true);
        const extra =
          storyEv.event === 'cristo_done'
            ? ' A campanha principal continua: fale com Toninho do Pix para a Missão 4!'
            : '';
        this.showToast(`story-ev-${storyEv.event}`, storyEv.event === 'cristo_done' ? 'Ato I Avançou!' : 'Item Recuperado', storyEv.message + extra);
        this.emitHudSnapshot(true);
      }

      if (this.story.chapter >= 4 && !this.activeCampaignChoice) {
        const campEv = stepCampaignProximity(this.campaign, this.player.x, this.player.z);
        if (campEv.event === 'choice_ready' && campEv.choiceModal) {
          this.openCampaignChoice(campEv.choiceModal);
        } else if (campEv.event === 'completed' && campEv.title && campEv.message) {
          this.recordCashGain(campEv.rewardCash, campEv.title, 'mission', campEv.repBonus);
          this.sound.playMissionChime(true);
          this.showToast(`camp-done-${campEv.missionId}`, campEv.title, campEv.message, 'A Cidade Não Esquece');
          this.emitHudSnapshot(true);
          this.syncBodyState();
        }
      }

      const colRes = this.collectibles.tryCollectAt(this.player.x, this.player.z);
      if (colRes) {
        this.recordCashGain(colRes.cashReward, `Boleto Dourado: ${colRes.spot.name}`, 'reward', colRes.repReward);
        this.sound.playCollectible();
        this.collectiblesVisuals.syncVisibility();
        this.showToast(
          `col-${colRes.spot.id}`,
          colRes.completedAll ? '20/20 Boletos Dourados!' : `Boleto Dourado (${colRes.foundCount}/${colRes.totalCount})`,
          colRes.completedAll
            ? `Você encontrou todos os Boletos Dourados de Vice Rio! Bônus +R$ ${colRes.cashReward} e +${colRes.repReward} Rep!`
            : `${colRes.spot.name} coletado (+R$ ${colRes.cashReward} e +${colRes.repReward} Rep).`,
        );
        this.emitHudSnapshot(true);
        this.syncBodyState();
      }
    }

    // Phase 4 & 5: Activities (Corrida, Entrega Pix, Desafio da Orla, Frete do Porto, Subida ao Cristo)
    if (this.activeActivity && !this.activeInterior) {
      const actDef = PHASE4_ACTIVITIES[this.activeActivity.id];
      const tick = stepActivity(this.activeActivity, dt, this.player.x, this.player.z);
      if (tick.status === 'completed') {
        this.progression.activitiesCompleted++;
        this.recordCashGain(tick.rewardCash, tick.title, 'activity', actDef.repBonus);
        this.sound.playMissionChime(true);
        this.showToast('act-done', tick.title, `Concluído! Você ganhou +R$ ${tick.rewardCash} e +${actDef.repBonus} Rep!`);
        this.activeActivity = null;
        this.emitHudSnapshot(true);
      } else if (tick.status === 'failed') {
        this.sound.playUiClick(240);
        this.showToast('act-fail', tick.title, 'Tempo esgotado! Volte ao ponto de partida quando quiser tentar de novo.');
        this.activeActivity = null;
        this.emitHudSnapshot(true);
      } else if (tick.checkpointAdvanced) {
        this.sound.playUiClick(680);
      }
      const nextCp = getActiveCheckpoint(this.activeActivity);
      if (this.activityBeacon) {
        if (nextCp) {
          this.activityBeacon.visible = true;
          this.activityBeacon.position.set(nextCp.x, groundHeightAt(nextCp.x, nextCp.z) + 0.16, nextCp.z);
          this.activityBeacon.scale.setScalar(0.92 + Math.sin(this.simElapsed * 5.2) * 0.12);
        } else {
          this.activityBeacon.visible = false;
        }
      }
    } else if (this.activityBeacon && this.activityBeacon.visible) {
      this.activityBeacon.visible = false;
    }

    // Subtle satirical city bulletin toast every ~72s while exploring outside (never overwrites open dialogue)
    if (!this.activeInterior && !this.activeActivity && !this.dialogueLockedOpen && !this.activeCampaignChoice && this.inspectTimer <= 0 && this.simElapsed >= this.nextRandomEventAt) {
      const ev = RANDOM_CITY_EVENTS[this.randomEventIdx % RANDOM_CITY_EVENTS.length];
      this.randomEventIdx++;
      this.nextRandomEventAt = this.simElapsed + 72;
      this.showToast(ev.id, ev.title, ev.message, 'Aconteceu na Cidade');
    }

    this.tracers.update(dt);
    this.checkDistrictAndPrompt(false);

    if (!this.dialogueLockedOpen && this.inspectTimer > 0) {
      this.inspectTimer = Math.max(0, this.inspectTimer - dt);
      if (this.inspectTimer === 0) {
        this.callbacks.onInspectMessage(null);
      }
    }

    if (this.player.health <= 0) {
      this.triggerGameOver('wasted');
    }

    const vehHud = this.inVehicle ? this.traffic.getPlayerVehicleHud() : null;
    const speedMps = vehHud ? vehHud.speedKmh / 3.6 : 0;
    this.sound.updateVehicleEngine(this.inVehicle && !this.vehicleTransition, speedMps, this.state === 'playing', vehHud?.archetype === 'moto');
    this.sound.updateAmbient(dt, this.resolveAmbientBiome(), this.lighting.getNightFactor(), this.state === 'playing' && !this.dialogueLockedOpen);

    this.input.clearEdges();
  }

  private stepCombat(dt: number): void {
    const { reloadFinished } = stepCombatTimers(this.combat, dt);
    if (reloadFinished) this.sound.playReload();

    const armed = this.combat.activeWeapon !== 'unarmed';
    if (!armed) {
      this.aimToggled = false;
      this.combat.aiming = false;
    }

    if (armed && this.input.consumePress(this.keybinds.reload)) {
      if (startReload(this.combat)) this.sound.playReload();
    }
    if (armed && this.input.consumePress(this.keybinds.aimToggle)) {
      this.aimToggled = !this.aimToggled;
    }
    if (this.input.consumePress(this.keybinds.unlockTarget)) {
      this.combat.lockedTargetId = null;
    }

    // Sprinting cancels toggle-aim cleanly so character returns to normal run
    const axes = this.input.getMoveAxes();
    if (this.aimToggled && this.input.isSprinting() && (axes.x !== 0 || axes.z !== 0)) {
      this.aimToggled = false;
    }

    const rmbHeld = this.input.isRightMouseHeld();
    const isAiming = armed && (rmbHeld || this.aimToggled);
    this.combat.aiming = isAiming;
    this.input.consumePress(this.keybinds.nextTarget);

    // Pure manual free-aim: never auto-snap camera or character onto nearby NPCs
    this.combat.lockedTargetId = null;
    this.targetIndicator.update(null, this.simElapsed);
    if (isAiming) {
      const look = this.cameraCtrl.getLookDirectionXZ();
      this.player.movement.facingYaw = Math.atan2(look.x, look.z);
    }

    const spec = WEAPON_SPECS[this.combat.activeWeapon];
    const wantsFire =
      armed &&
      (spec.automatic
        ? this.input.isLeftMouseHeld() || this.input.isHeld(this.keybinds.fireKey)
        : this.input.consumeLeftClick() || this.input.consumePress(this.keybinds.fireKey));

    if (wantsFire && tryConsumeShot(this.combat)) {
      this.fireActiveWeapon(isAiming);
    }
  }

  private fireActiveWeapon(isAiming: boolean): void {
    const spec = WEAPON_SPECS[this.combat.activeWeapon];
    if (spec.id === 'unarmed') return;

    this.sound.unlock();
    this.sound.playGunshot(spec.id, 0);
    this.player.triggerMuzzleFlash();
    const muzzlePos = this.player.getMuzzleWorldPos();

    if (!this.activeInterior) {
      addCrimeHeat(this.wanted, 'gunshot', 0.65);
      this.npcs.notifyThreat(this.player.x, this.player.z, 'gunshot', 30);
      this.tryWitnessCall('gunshot', this.player.x, this.player.z);
    }

    const col = this.activeCollisions();
    const candidates = this.getAllCombatCandidates();

    const look = this.cameraCtrl.getLookDirectionXZ();
    const baseDirX = isAiming ? look.x : Math.sin(this.player.movement.facingYaw);
    const baseDirZ = isAiming ? look.z : Math.cos(this.player.movement.facingYaw);
    const baseYaw = Math.atan2(baseDirX, baseDirZ);

    for (let p = 0; p < spec.pellets; p++) {
      const spread = (Math.random() - 0.5) * spec.spreadRad * (isAiming ? 0.65 : 1.15);
      const yaw = baseYaw + spread;
      const dx = Math.sin(yaw);
      const dz = Math.cos(yaw);
      let endX = this.player.x + dx * spec.range;
      let endZ = this.player.z + dz * spec.range;
      let hitTargetId: string | null = null;
      let bestDist = spec.range;

      // Closest valid target along exact manual aim ray with LOS check (realistic body hitbox)
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        const vx = c.x - this.player.x;
        const vz = c.z - this.player.z;
        const along = vx * dx + vz * dz;
        if (along < 0.4 || along > bestDist) continue;
        const perp = Math.abs(vx * dz - vz * dx);
        const hitRadius = 0.54;
        if (perp <= hitRadius && !col.raycastSegment2D(this.player.x, this.player.z, c.x, c.z).hit) {
          bestDist = along;
          hitTargetId = c.id;
          endX = c.x;
          endZ = c.z;
        }
      }

      // Clamp tracer visual against building walls if no closer actor hit
      if (!hitTargetId && col.raycastSegment2D(this.player.x, this.player.z, endX, endZ).hit) {
        // Binary refine visual wall stop point
        let lo = 0;
        let hi = spec.range;
        for (let iter = 0; iter < 5; iter++) {
          const mid = (lo + hi) * 0.5;
          if (!col.raycastSegment2D(this.player.x, this.player.z, this.player.x + dx * mid, this.player.z + dz * mid).hit) {
            lo = mid;
          } else {
            hi = mid;
          }
        }
        endX = this.player.x + dx * lo;
        endZ = this.player.z + dz * lo;
      }

      this.tracers.spawn(muzzlePos.x, muzzlePos.y, muzzlePos.z, endX, 1.25, endZ);

      if (hitTargetId) {
        if (hitTargetId.startsWith('officer-')) {
          const pRes = this.police.applyDamage(hitTargetId, spec.damage);
          this.sound.playHitImpact(pRes.killed);
          if (pRes.killed) {
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
          }
          if (!this.activeInterior) {
            addCrimeHeat(this.wanted, 'attackPolice', 1.1);
          }
          continue;
        }
        const res = this.npcs.applyBulletHit(hitTargetId, spec.damage, this.player.x, this.player.z);
        if (res.hit) {
          this.sound.playHitImpact(res.killed);
          if (res.killed) {
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
          }
          if (!this.activeInterior) {
            addCrimeHeat(this.wanted, res.role === 'police' ? 'attackPolice' : 'hitNpc', 0.85);
          }
        }
      }
    }
  }

  private getAllCombatCandidates(): TargetCandidate[] {
    const insideDepot = this.activeInterior === 'galpao-do-ze';
    const list = this.npcs.getCombatCandidates(insideDepot);
    if (!this.activeInterior) {
      const officers = this.police.getCombatCandidates();
      for (let i = 0; i < officers.length; i++) {
        const o = officers[i];
        list.push({ id: o.id, x: o.x, y: o.y + 1.25, z: o.z, priority: 2.8 });
      }
    }
    return list;
  }

  private stepAmbientWorld(dt: number, focusX: number, focusZ: number, isPlaying: boolean): void {
    const px = isPlaying ? this.player.x : 9999;
    const pz = isPlaying ? this.player.z : 9999;
    this.npcs.update(
      dt,
      focusX,
      focusZ,
      px,
      pz,
      this.exteriorCollisions,
      this.traffic.getMarkers(),
      isPlaying,
    );
    this.traffic.update(
      dt,
      this.simElapsed,
      focusX,
      focusZ,
      px,
      pz,
      this.npcs.getPositions(),
      this.wanted.stars,
      this.exteriorCollisions,
      isPlaying,
      (sx, sz) =>
        this.sound.playPoliceSirenPulse(
          Math.hypot(sx - this.player.x, sz - this.player.z),
          this.computeStereoPan(sx, sz),
        ),
      (px2, pz2) => {
        if (!isPlaying || this.activeInterior) return;
        this.player.applyDamage(this.inVehicle ? 6 : 12);
        this.sound.playCollision(0.72, this.computeStereoPan(px2, pz2));
        const dx = this.player.x - px2;
        const dz = this.player.z - pz2;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        if (!this.inVehicle) {
          this.player.x += (dx / len) * 1.1;
          this.player.z += (dz / len) * 1.1;
        }
      },
    );

    if (isPlaying && !this.activeInterior) {
      this.police.update(
        dt,
        this.player.x,
        this.player.y,
        this.player.z,
        this.wanted.stars,
        this.traffic.getPoliceCruisers(),
        this.exteriorCollisions,
        (shot) => {
          this.tracers.spawn(shot.fromX, shot.fromY, shot.fromZ, shot.toX, shot.toY, shot.toZ);
          this.sound.playGunshot(
            'pistol',
            Math.hypot(shot.fromX - this.player.x, shot.fromZ - this.player.z),
            this.computeStereoPan(shot.fromX, shot.fromZ),
          );
          if (shot.hitPlayer && shot.damage > 0) {
            this.player.applyDamage(shot.damage);
            this.sound.playHitImpact(false);
          }
        },
        (cruiserId) => {
          this.traffic.markCruiserDisembarked(cruiserId);
        },
        () => {
          this.traffic.reboardCruisers();
        },
      );
    }
  }

  private notifyZoom(nextZoom: number): void {
    const pct = formatZoomPercent(nextZoom);
    if (pct !== this.lastZoomPercent) {
      this.lastZoomPercent = pct;
      this.callbacks.onZoomChange(pct);
    }
  }

  private renderFrame(dt: number, elapsed: number): void {
    const prevPreset = this.lighting.getTimeOfDay();
    if (this.state === 'intro') {
      const sample = sampleIntroSequence(this.introElapsed);
      const midX = (sample.pos.x + sample.target.x) * 0.5;
      const midZ = (sample.pos.z + sample.target.z) * 0.5;
      const lit = this.lighting.step(dt, midX, midZ, this.simElapsed);
      this.materials.setNightFactor(lit.nightFactor);
      this.chunks.update(midX, midZ);
      this.city.update(this.simElapsed, midX, midZ, undefined, undefined, lit.nightFactor, lit.sunDir);
      this.player.updateVisuals(dt, this.sound, false);
      this.cameraCtrl.applyIntroSample(sample);
    } else if (this.state === 'title') {
      const lit = this.lighting.step(dt, 0, -10, this.simElapsed);
      this.materials.setNightFactor(lit.nightFactor);
      this.chunks.update(0, -10);
      this.city.update(this.simElapsed, this.player.x, this.player.z, undefined, undefined, lit.nightFactor, lit.sunDir);
      this.player.updateVisuals(dt, this.sound, false);
      this.cameraCtrl.updateTitleTour(this.simElapsed, dt);
    } else if (this.state === 'playing') {
      const axes = this.input.getMoveAxes();
      const lit = this.lighting.step(
        dt,
        this.activeInterior ? 0 : this.player.x,
        this.activeInterior ? 0 : this.player.z,
        this.simElapsed,
      );
      this.materials.setNightFactor(lit.nightFactor);
      if (lit.preset !== prevPreset) {
        this.callbacks.onTimeOfDayChange?.(lit.preset);
      }
      if (!this.activeInterior) {
        this.city.update(
          this.simElapsed,
          this.player.x,
          this.player.z,
          this.ownedProperties,
          getCampaignMarker(this.campaign) ?? getStoryMarker(this.story),
          lit.nightFactor,
          lit.sunDir,
        );
        this.collectiblesVisuals.update(this.simElapsed, this.player.x, this.player.z);
      }
      const isAiming =
        !this.inVehicle &&
        this.combat.activeWeapon !== 'unarmed' &&
        (this.input.isRightMouseHeld() || this.aimToggled);
      this.player.updateVisuals(
        dt,
        this.sound,
        !this.inVehicle && !this.vehicleTransition,
        {
          aiming: isAiming,
          armed: this.combat.activeWeapon !== 'unarmed',
          reloading: this.combat.reloading,
          recoil: this.combat.recoilAmount,
        },
        this.inVehicle,
      );

      const camMode = this.activeInterior
        ? isAiming
          ? 'aiming'
          : 'interior'
        : this.inVehicle
          ? 'driving'
          : isAiming
            ? 'aiming'
            : 'onFoot';

      this.cameraCtrl.updateFollow({
        dt,
        x: this.player.x,
        y: this.player.y,
        z: this.player.z,
        vx: this.player.movement.vx,
        vz: this.player.movement.vz,
        facingYaw: this.player.movement.facingYaw,
        moveX: axes.x,
        moveZ: axes.z,
        mode: camMode,
        occluders: this.activeInterior ? [] : this.city.occluders,
        raycastWall2D: (x1, z1, x2, z2) => this.raycastCameraWall(x1, z1, x2, z2),
      });
      this.updateDirectHud(dt);
    }

    this.npcs.updateSpeechBubbles(
      this.cameraCtrl.camera,
      this.viewportW,
      this.viewportH,
      [this.directRefs.npcBubble0, this.directRefs.npcBubble1],
      this.state === 'playing' && !this.inVehicle,
      this.activeInterior === 'galpao-do-ze',
    );

    if (elapsed - this.lastHudEmit > 0.14 && this.state === 'playing') {
      this.lastHudEmit = elapsed;
      this.emitHudSnapshot(false);
    }

    if (elapsed - this.lastAttrSync > 0.2) {
      this.lastAttrSync = elapsed;
      this.syncBodyState();
    }

    this.rendererBundle.renderer.render(this.scene, this.cameraCtrl.camera);
  }

  private emitHudSnapshot(_force: boolean): void {
    const isAiming =
      !this.inVehicle &&
      this.combat.activeWeapon !== 'unarmed' &&
      (this.input.isRightMouseHeld() || this.aimToggled);
    this.combat.aiming = isAiming;
    const rank = getRankForReputation(this.progression.reputation);
    const activeMissionHud =
      this.story.chapter >= 4
        ? toCampaignHudSnapshot(this.campaign)
        : this.story.chapter >= 2
          ? toStoryHudSnapshot(this.story)
          : toMissionHudSnapshot(this.mission);

    this.callbacks.onHudUpdate?.({
      health: Math.round(this.player.health),
      maxHealth: this.player.maxHealth,
      cash: Math.round(this.economy.cash),
      reputation: this.progression.reputation,
      rankTitle: rank.current.title,
      pointerLocked: this.pointerLocked,
      wanted: toWantedHudSnapshot(this.wanted),
      weapon: toWeaponHudSnapshot(this.combat),
      vehicle: this.inVehicle ? this.traffic.getPlayerVehicleHud() : null,
      mission: activeMissionHud,
      race: toRaceHudSnapshot(this.activeActivity),
      timeOfDay: this.lighting.getTimeOfDay(),
      autoCycleTime: this.lighting.isAutoCycle(),
      musicEnabled: this.sound.isMusicEnabled(),
      collectiblesFound: this.collectibles.getFoundCount(),
      collectiblesTotal: this.collectibles.getTotalCount(),
      insideInterior: this.activeInterior !== null,
      interiorTitle: this.activeInterior ? this.interiors[this.activeInterior].title : null,
      discoveredDistricts: this.visitedDistricts.size,
      totalDistricts: MAJOR_DISTRICT_IDS.length,
    });
  }

  private buildWorldMapSnapshot(): WorldMapSnapshot {
    const markers: WorldMapMarker[] = [
      { id: 'poi-garage', x: WORLD_POIS.garage.x, z: WORLD_POIS.garage.z, label: 'Garagem do Chinelão', kind: 'garage' },
      { id: 'poi-repair', x: WORLD_POIS.repair.x, z: WORLD_POIS.repair.z, label: 'Oficina Martelinho', kind: 'repair' },
      { id: 'poi-bar', x: WORLD_POIS.barDoor.x, z: WORLD_POIS.barDoor.z, label: 'Boteco do Zé (Interior)', kind: 'interior' },
      { id: 'poi-depot', x: WORLD_POIS.depotDoor.x, z: WORLD_POIS.depotDoor.z, label: 'Depósito do Zé (Interior)', kind: 'interior' },
      // Niterói do Pix / São Carioca POIs
      { id: 'poi-garage-east', x: SECOND_CITY_POIS.garageEast.x, z: SECOND_CITY_POIS.garageEast.z, label: 'Garagem do Estagiário', kind: 'garage' },
      { id: 'poi-repair-east', x: SECOND_CITY_POIS.repairEast.x, z: SECOND_CITY_POIS.repairEast.z, label: 'Oficina Martelo Digital', kind: 'repair' },
      { id: 'poi-coworking', x: SECOND_CITY_POIS.cafeDoor.x, z: SECOND_CITY_POIS.cafeDoor.z, label: 'Coworking do Pix (Interior)', kind: 'interior' },
      { id: 'poi-race', x: SECOND_CITY_POIS.raceStart.x, z: SECOND_CITY_POIS.raceStart.z, label: 'Corrida da Ponte (R$ 800)', kind: 'mission' },
      { id: 'poi-courier', x: SECOND_CITY_POIS.courierStart.x, z: SECOND_CITY_POIS.courierStart.z, label: 'Entrega Expresso (R$ 650)', kind: 'mission' },
      // Phase 5 Shops & Purchasable Properties
      ...WORLD_SHOPS.map((s) => ({
        id: `shop-${s.id}`,
        x: s.x,
        z: s.z,
        label: s.title,
        kind: 'shop' as const,
      })),
      ...WORLD_PROPERTIES.map((p) => ({
        id: `prop-${p.id}`,
        x: p.x,
        z: p.z,
        label: `${p.name} (${isPropertyOwned(this.ownedProperties, p.id) ? 'Seu' : `R$ ${p.price}`})`,
        kind: 'property' as const,
      })),
    ];
    const mMarker = getCampaignMarker(this.campaign) ?? getStoryMarker(this.story) ?? getActiveMissionMarker(this.mission);
    if (mMarker && !('insideDepot' in mMarker && mMarker.insideDepot)) {
      markers.push({ id: 'mission-active', x: mMarker.x, z: mMarker.z, label: mMarker.label, kind: 'mission' });
    }
    const pol = this.traffic.getPolicePositions();
    for (let i = 0; i < pol.length; i++) {
      markers.push({ id: `pol-${i}`, x: pol[i].x, z: pol[i].z, label: 'PMVR', kind: 'police' });
    }
    const footPol = this.police.getMarkerPositions();
    for (let i = 0; i < footPol.length; i++) {
      markers.push({ id: `pmvr-foot-${i}`, x: footPol[i].x, z: footPol[i].z, label: 'Policial PMVR', kind: 'police' });
    }
    const remainingBoletos = this.collectibles.getRemainingSpots();
    for (let i = 0; i < remainingBoletos.length; i++) {
      const b = remainingBoletos[i];
      markers.push({ id: `col-${b.id}`, x: b.x, z: b.z, label: `${b.name} (${b.region})`, kind: 'collectible' });
    }
    return {
      playerX: this.activeInterior ? this.exteriorReturnPos.x : this.player.x,
      playerZ: this.activeInterior ? this.exteriorReturnPos.z : this.player.z,
      facingYaw: this.player.movement.facingYaw,
      visitedDistricts: Array.from(this.visitedDistricts),
      markers,
    };
  }

  private updateDirectHud(dt: number): void {
    const stamina = this.player.movement.stamina;
    this.ghostStamina =
      stamina < this.ghostStamina ? THREE.MathUtils.damp(this.ghostStamina, stamina, 4.2, dt) : stamina;

    const fillEl = this.directRefs.staminaFill;
    if (fillEl) {
      fillEl.style.transform = `scaleX(${(stamina / 100).toFixed(3)})`;
      fillEl.style.backgroundColor = this.player.movement.exhausted ? '#e85d44' : '#f5b841';
    }
    const ghostEl = this.directRefs.staminaGhost;
    if (ghostEl) {
      ghostEl.style.transform = `scaleX(${(this.ghostStamina / 100).toFixed(3)})`;
    }

    const hp = this.player.health;
    this.ghostHealth = hp < this.ghostHealth ? THREE.MathUtils.damp(this.ghostHealth, hp, 4.2, dt) : hp;
    if (this.directRefs.healthFill) {
      this.directRefs.healthFill.style.transform = `scaleX(${Math.max(0, hp / this.player.maxHealth).toFixed(3)})`;
    }
    if (this.directRefs.healthGhost) {
      this.directRefs.healthGhost.style.transform = `scaleX(${Math.max(0, this.ghostHealth / this.player.maxHealth).toFixed(3)})`;
    }

    const minimapEl = this.directRefs.minimap;
    if (minimapEl) {
      const mMarker = getCampaignMarker(this.campaign) ?? getStoryMarker(this.story) ?? getActiveMissionMarker(this.mission);
      const cp = getActiveCheckpoint(this.activeActivity);
      drawMinimap(minimapEl, {
        playerX: this.activeInterior ? this.exteriorReturnPos.x : this.player.x,
        playerZ: this.activeInterior ? this.exteriorReturnPos.z : this.player.z,
        facingYaw: this.player.movement.facingYaw,
        cameraYaw: this.cameraCtrl.yaw,
        colliders: this.exteriorCollisions.getColliders(),
        landmarks: INSPECTABLE_LANDMARKS,
        vehicles: this.traffic.getMarkers(),
        npcs: this.npcs.getPositions(),
        missionMarker:
          cp
            ? { x: cp.x, z: cp.z }
            : mMarker && !('insideDepot' in mMarker && mMarker.insideDepot)
              ? { x: mMarker.x, z: mMarker.z }
              : null,
        wantedActive: this.wanted.stars > 0,
        elapsed: this.simElapsed,
      });
    }
  }

  private checkDistrictAndPrompt(force: boolean): void {
    const kInteract = formatKeyCode(this.keybinds.interact);
    const kVeh = formatKeyCode(this.keybinds.vehicleEnter);

    if (this.activeInterior) {
      const built = this.interiors[this.activeInterior];
      let nextPrompt: InteractionPrompt | null = null;
      if (Math.hypot(this.player.x - built.exitDoor.x, this.player.z - built.exitDoor.z) <= built.exitDoor.radius) {
        nextPrompt = { id: 'exit-door', kind: 'interior_exit', label: 'Sair para a rua', keyLabel: kInteract };
      } else if (
        built.briefcasePos &&
        built.briefcaseMesh?.visible &&
        Math.hypot(this.player.x - built.briefcasePos.x, this.player.z - built.briefcasePos.z) <= built.briefcasePos.radius
      ) {
        nextPrompt = { id: 'pickup-briefcase', kind: 'pickup', label: 'Pegar Maleta do Caderninho', keyLabel: kInteract };
      }
      if (force || (nextPrompt?.id ?? null) !== (this.activePrompt?.id ?? null)) {
        this.activePrompt = nextPrompt;
        this.callbacks.onPromptChange(nextPrompt);
      }
      return;
    }

    const nextDistrict = getDistrictAt(this.player.x, this.player.z);
    if (force || nextDistrict.id !== this.currentDistrict.id) {
      this.currentDistrict = nextDistrict;
      this.markDistrictVisited(nextDistrict.id);
      this.callbacks.onDistrictChange(nextDistrict);
    }

    const candidates: InteractionPrompt[] = [];

    // Pending campaign choice reopening at target marker (if player chose "Decidir depois")
    if (this.story.chapter >= 4 && this.campaign.stage === 'await_choice') {
      const activeM = getCurrentCampaignMission(this.campaign);
      if (activeM && activeM.choice && Math.hypot(this.player.x - activeM.targetX, this.player.z - activeM.targetZ) <= activeM.targetRadius + 4) {
        candidates.push({
          id: `camp-choice-${activeM.id}`,
          kind: 'campaign_objective',
          label: `Decidir: ${activeM.choice.title}`,
          keyLabel: kInteract,
        });
      }
    }

    // 1. Garages, repair shops, races & courier POIs across BOTH cities
    if (Math.hypot(this.player.x - WORLD_POIS.garage.x, this.player.z - WORLD_POIS.garage.z) <= WORLD_POIS.garage.radius) {
      candidates.push({
        id: 'poi-garage',
        kind: 'garage',
        label: this.inVehicle ? 'Guardar veículo na Garagem' : 'Retirar veículo da Garagem',
        keyLabel: kInteract,
      });
    }
    if (Math.hypot(this.player.x - SECOND_CITY_POIS.garageEast.x, this.player.z - SECOND_CITY_POIS.garageEast.z) <= SECOND_CITY_POIS.garageEast.radius) {
      candidates.push({
        id: 'poi-garage-east',
        kind: 'garage',
        label: this.inVehicle ? 'Guardar veículo (Estagiário)' : 'Retirar veículo (Estagiário)',
        keyLabel: kInteract,
      });
    }
    if (Math.hypot(this.player.x - WORLD_POIS.repair.x, this.player.z - WORLD_POIS.repair.z) <= WORLD_POIS.repair.radius) {
      candidates.push({
        id: 'poi-repair',
        kind: 'repair',
        label: this.inVehicle ? 'Consertar veículo (R$ 150)' : 'Oficina Martelinho de Ouro',
        keyLabel: kInteract,
      });
    }
    if (Math.hypot(this.player.x - SECOND_CITY_POIS.repairEast.x, this.player.z - SECOND_CITY_POIS.repairEast.z) <= SECOND_CITY_POIS.repairEast.radius) {
      candidates.push({
        id: 'poi-repair-east',
        kind: 'repair',
        label: this.inVehicle ? 'Consertar veículo (R$ 150)' : 'Oficina Martelo Digital',
        keyLabel: kInteract,
      });
    }
    if (!this.activeActivity && Math.hypot(this.player.x - SECOND_CITY_POIS.raceStart.x, this.player.z - SECOND_CITY_POIS.raceStart.z) <= SECOND_CITY_POIS.raceStart.radius) {
      candidates.push({ id: 'poi-race', kind: 'race', label: SECOND_CITY_POIS.raceStart.label, keyLabel: kInteract });
    }
    if (!this.activeActivity && Math.hypot(this.player.x - SECOND_CITY_POIS.courierStart.x, this.player.z - SECOND_CITY_POIS.courierStart.z) <= SECOND_CITY_POIS.courierStart.radius) {
      candidates.push({ id: 'poi-courier', kind: 'courier', label: SECOND_CITY_POIS.courierStart.label, keyLabel: kInteract });
    }
    if (!this.activeActivity && Math.hypot(this.player.x - 16, this.player.z - 74) <= 5.2) {
      candidates.push({
        id: 'act-desafio-orla',
        kind: 'race',
        label: isActivityUnlocked('desafio-orla', this.progression.reputation)
          ? 'Desafio da Orla (R$ 950)'
          : 'Desafio da Orla (Requer 120 Rep)',
        keyLabel: kInteract,
      });
    }
    if (!this.activeActivity && Math.hypot(this.player.x + 96, this.player.z + 22) <= 5.2) {
      candidates.push({
        id: 'act-frete-porto',
        kind: 'courier',
        label: isActivityUnlocked('frete-porto', this.progression.reputation)
          ? 'Frete do Porto (R$ 750)'
          : 'Frete do Porto (Requer 300 Rep)',
        keyLabel: kInteract,
      });
    }
    if (!this.activeActivity && Math.hypot(this.player.x - 38, this.player.z + 132) <= 5.5) {
      candidates.push({
        id: 'act-subida-cristo',
        kind: 'race',
        label: isActivityUnlocked('subida-cristo', this.progression.reputation)
          ? 'Subida ao Cristo (R$ 1.100)'
          : 'Subida ao Cristo (Requer 560 Rep)',
        keyLabel: kInteract,
      });
    }

    if (!this.inVehicle) {
      let activeContactId: string | null = null;
      if (this.story.chapter === 1) {
        if (this.mission.stage === 'find_contact' || this.mission.stage === 'return_to_contact') {
          activeContactId = 'toninho';
        }
      } else if (this.story.chapter === 2) {
        if (this.story.ch2Stage === 'talk_bia' || this.story.ch2Stage === 'return_bia') {
          activeContactId = 'bia';
        }
      } else if (this.story.chapter === 3) {
        if (this.story.ch3Stage === 'talk_valdir') {
          activeContactId = 'valdir';
        }
      } else if (this.campaign.stage === 'talk_contact') {
        activeContactId = getCurrentCampaignMission(this.campaign)?.contactId ?? null;
      }

      // Story NPCs, Properties & Shops
      const dBia = Math.hypot(this.player.x - STORY_CHARACTERS.bia.x, this.player.z - STORY_CHARACTERS.bia.z);
      if (dBia <= 3.8) {
        const biaActive = activeContactId === 'bia';
        candidates.push({
          id: 'story-bia',
          kind: biaActive ? 'story_npc' : 'npc',
          label: biaActive ? 'Falar com Dra. Bia Startup (Missão)' : 'Conversar com Dra. Bia Startup',
          keyLabel: kInteract,
          distance: dBia,
        });
      }
      const dValdir = Math.hypot(this.player.x - STORY_CHARACTERS.valdir.x, this.player.z - STORY_CHARACTERS.valdir.z);
      if (dValdir <= 3.8) {
        const valdirActive = activeContactId === 'valdir';
        candidates.push({
          id: 'story-valdir',
          kind: valdirActive ? 'story_npc' : 'npc',
          label: valdirActive ? 'Falar com Seu Valdir das Docas (Missão)' : 'Conversar com Seu Valdir das Docas',
          keyLabel: kInteract,
          distance: dValdir,
        });
      }
      const nearProp = findNearestProperty(this.player.x, this.player.z);
      if (nearProp) {
        const owned = isPropertyOwned(this.ownedProperties, nearProp.id);
        candidates.push({
          id: `prop-poi-${nearProp.id}`,
          kind: 'property',
          label: owned ? `${nearProp.name} (Entrar / Salvar)` : `Comprar ${nearProp.name} (R$ ${nearProp.price})`,
          keyLabel: kInteract,
        });
      }
      const nearShop = findNearestShop(this.player.x, this.player.z);
      if (nearShop) {
        candidates.push({ id: `shop-${nearShop.id}`, kind: 'shop', label: `Abrir ${nearShop.title}`, keyLabel: kInteract });
      }

      // Interior doors (elevate depot door to mission_objective during M1 so it is never shadowed by nearby NPCs)
      const dDepot = Math.hypot(this.player.x - WORLD_POIS.depotDoor.x, this.player.z - WORLD_POIS.depotDoor.z);
      if (dDepot <= WORLD_POIS.depotDoor.radius) {
        const depotMission =
          this.story.chapter === 1 && (this.mission.stage === 'go_to_depot' || this.mission.stage === 'enter_depot');
        candidates.push({
          id: 'door-depot',
          kind: depotMission ? 'mission_objective' : 'interior_enter',
          label: depotMission ? 'Entrar no Depósito do Zé (Missão)' : WORLD_POIS.depotDoor.label,
          keyLabel: kInteract,
          distance: dDepot,
        });
      }
      const dBar = Math.hypot(this.player.x - WORLD_POIS.barDoor.x, this.player.z - WORLD_POIS.barDoor.z);
      if (dBar <= WORLD_POIS.barDoor.radius) {
        candidates.push({
          id: 'door-bar',
          kind: 'interior_enter',
          label: WORLD_POIS.barDoor.label,
          keyLabel: kInteract,
          distance: dBar,
        });
      }
      const dCoworking = Math.hypot(this.player.x - SECOND_CITY_POIS.cafeDoor.x, this.player.z - SECOND_CITY_POIS.cafeDoor.z);
      if (dCoworking <= SECOND_CITY_POIS.cafeDoor.radius) {
        candidates.push({
          id: 'door-coworking',
          kind: 'interior_enter',
          label: SECOND_CITY_POIS.cafeDoor.label,
          keyLabel: kInteract,
          distance: dCoworking,
        });
      }

      // Nearest enterable vehicle
      const veh = this.traffic.findNearestEnterableVehicle(this.player.x, this.player.z, 4.1);
      if (veh) {
        candidates.push({
          id: `veh-${veh.id}`,
          kind: 'vehicle',
          label: veh.isParked ? `Entrar · ${veh.name}` : `Roubar · ${veh.name}`,
          keyLabel: kVeh,
          distance: Math.hypot(this.player.x - veh.x, this.player.z - veh.z),
        });
      }

      // Nearest NPC or mission contact (manual [E] prompt only — never auto-opens!)
      const npcPrompt = this.npcs.findNearestInteractable(this.player.x, this.player.z, kInteract, 3.2, activeContactId);
      if (npcPrompt) candidates.push(npcPrompt);

      const lm = findNearestLandmark(this.player.x, this.player.z);
      if (lm) {
        candidates.push({
          id: lm.id,
          kind: 'landmark',
          label: lm.label,
          keyLabel: kInteract,
          distance: Math.hypot(this.player.x - lm.x, this.player.z - lm.z),
        });
      }
    }

    const nextPrompt = selectHighestPriorityPrompt(candidates);

    if (force || (nextPrompt?.id ?? null) !== (this.activePrompt?.id ?? null) || (nextPrompt?.label ?? '') !== (this.activePrompt?.label ?? '')) {
      this.activePrompt = nextPrompt;
      this.callbacks.onPromptChange(nextPrompt);
    }
  }

  private emitDiagnostics(fps: number, frameMs: number): void {
    if (!this.diagnosticsEnabled || this.disposed) return;
    const info = this.rendererBundle.renderer.info;
    const npcCounts = this.npcs.getCounts();
    const vehCounts = this.traffic.getCounts();
    this.callbacks.onDiagnosticsUpdate({
      fps,
      frameMs,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      activeChunks: this.chunks.getActiveCount(),
      loadedChunkGroups: this.chunks.getVisibleGroupCount(),
      npcsNear: npcCounts.near,
      npcsMid: npcCounts.mid,
      npcsTotal: npcCounts.total,
      vehiclesActive: vehCounts.active,
      vehiclesTotal: vehCounts.total,
      policeActive: vehCounts.policeActive + this.police.getActiveCount(),
      insideInterior: this.activeInterior !== null,
      quality: this.quality,
      rendererLabel: this.rendererBundle.rendererLabel,
      playerX: Math.round(this.player.x * 10) / 10,
      playerY: Math.round((this.player.y + this.player.movement.hopOffset) * 10) / 10,
      playerZ: Math.round(this.player.z * 10) / 10,
      gait: this.inVehicle ? 'driving' : this.player.gait,
      surface: this.activeInterior ? 'interior' : this.player.surface,
    });
  }

  private syncBodyState(): void {
    const npcCounts = this.npcs.getCounts();
    const vehCounts = this.traffic.getCounts();
    document.body.dataset.state = this.state;
    document.body.dataset.district = this.currentDistrict.id;
    document.body.dataset.gait = this.inVehicle ? 'driving' : this.player.gait;
    document.body.dataset.playerPos = `${this.player.x.toFixed(1)},${this.player.z.toFixed(1)}`;
    document.body.dataset.stamina = `${Math.round(this.player.movement.stamina)}`;
    document.body.dataset.health = `${Math.round(this.player.health)}`;
    document.body.dataset.cash = `${Math.round(this.economy.cash)}`;
    document.body.dataset.rep = `${this.progression.reputation}`;
    document.body.dataset.properties = `${this.ownedProperties.length}/${WORLD_PROPERTIES.length}`;
    document.body.dataset.storyChapter = `${this.story.chapter}`;
    document.body.dataset.campaignMission = `${this.campaign.currentMissionId}`;
    document.body.dataset.campaignCompleted = `${this.campaign.completedIds.length}`;
    document.body.dataset.policeOfficers = `${this.police.getActiveCount()}`;
    document.body.dataset.dialogueOpen = this.dialogueLockedOpen ? '1' : '0';
    document.body.dataset.pointerLocked = this.pointerLocked ? '1' : '0';
    document.body.dataset.wanted = `${this.wanted.stars}`;
    document.body.dataset.weapon = this.combat.activeWeapon;
    document.body.dataset.mission = this.mission.stage;
    document.body.dataset.interior = this.activeInterior ?? 'none';
    document.body.dataset.npcCount = `${npcCounts.near + npcCounts.mid}/${npcCounts.total}`;
    document.body.dataset.vehicleCount = `${vehCounts.active}/${vehCounts.total}`;
    const mStats = this.modelLib.getStats();
    document.body.dataset.glbLoadedModels = `${mStats.loadedUnique}`;
    document.body.dataset.glbActiveNpcs = `${mStats.activeInstances}`;
    document.body.dataset.glbFailedModels = `${mStats.failed}`;
    document.body.dataset.collectibles = `${this.collectibles.getFoundCount()}/${this.collectibles.getTotalCount()}`;
    document.body.dataset.timeOfDay = this.lighting.getTimeOfDay();
    document.body.dataset.cameraYaw = `${this.cameraCtrl.yaw.toFixed(2)}`;
    document.body.dataset.quality = this.quality;
  }

  private blurActiveElement(): void {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== this.rendererBundle.renderer.domElement) {
      active.blur();
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loop.stop();
    this.resizeObserver.disconnect();
    this.input.detach();
    this.npcs.dispose();
    this.police.clearAll();
    this.modelLib.dispose();
    this.sound.dispose();
    this.lighting.dispose();
    this.materials.dispose();
    this.rendererBundle.dispose();
  }
}

export function getMissionDebugState(): string {
  return 'ready';
}

export { setWantedStars };
