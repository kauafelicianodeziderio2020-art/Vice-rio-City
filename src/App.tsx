import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_KEYBINDS, type KeybindAction, type KeybindConfig } from './game/core/controls';
import {
  type ControlModePreference,
  detectMobileDevice,
  loadControlModePreference,
  readDeviceEnvSnapshot,
  resolveEffectiveMobile,
  saveControlModePreference,
} from './game/core/device';
import { GameEngine, type HudDirectRefs } from './game/core/GameEngine';
import { resolveInitialGameState } from './game/core/state';
import type {
  ActiveShopOrPropertyModal,
  CampaignChoiceModal,
  CampaignSummaryView,
  DistrictZone,
  GameOverSnapshot,
  GameState,
  GraphicsQuality,
  HudStateSnapshot,
  InteractionMessage,
  InteractionPrompt,
  IntroShotView,
  PauseStats,
  PerformanceSnapshot,
  TimeOfDayPreset,
  WeaponId,
  WorldMapSnapshot,
} from './game/core/types';
import type { EconomyTransaction } from './game/economy/EconomySystem';
import { createInitialCampaignState, getCampaignSummary } from './game/missions/CampaignSystem';
import { GOLDEN_BOLETOS } from './game/missions/CollectiblesSystem';
import { GameHud } from './game/ui/GameHud';
import { IntroOverlay } from './game/ui/IntroOverlay';
import { MobileControls, type VirtualAction } from './game/ui/MobileControls';
import { PauseModal } from './game/ui/PauseModal';
import { ShopPropertyModal } from './game/ui/ShopPropertyModal';
import { TitleOverlay } from './game/ui/TitleOverlay';
import { WorldMapModal } from './game/ui/WorldMapModal';
import { DEFAULT_DISTRICT, MAJOR_DISTRICT_IDS } from './game/world/Districts';

const INITIAL_DIAGNOSTICS: PerformanceSnapshot = {
  fps: 0,
  frameMs: 0,
  drawCalls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
  activeChunks: 25,
  loadedChunkGroups: 0,
  npcsNear: 0,
  npcsMid: 0,
  npcsTotal: 80,
  vehiclesActive: 0,
  vehiclesTotal: 34,
  policeActive: 0,
  insideInterior: false,
  quality: 'medium',
  rendererLabel: 'WebGL 2',
  playerX: 0,
  playerY: 0.2,
  playerZ: 6.4,
  gait: 'idle',
  surface: 'boardwalk',
};

const INITIAL_STATS: PauseStats = {
  distanceMeters: 0,
  districtName: DEFAULT_DISTRICT.name,
  zoomPercent: 113,
  npcsActive: 0,
  vehiclesActive: 0,
  cash: 250,
  wantedStars: 0,
  missionsDone: 0,
  garageCount: 0,
  garageMax: 4,
  reputation: 0,
  rankTitle: 'Novato do Calçadão',
  rankProgress: 0,
  propertiesOwned: 0,
  propertiesTotal: 4,
  totalEarned: 250,
  totalSpent: 0,
  discoveredDistricts: 1,
  totalDistricts: MAJOR_DISTRICT_IDS.length,
  collectiblesFound: 0,
  collectiblesTotal: GOLDEN_BOLETOS.length,
};

const INITIAL_HUD: HudStateSnapshot = {
  health: 100,
  maxHealth: 100,
  cash: 250,
  reputation: 0,
  rankTitle: 'Novato do Calçadão',
  pointerLocked: false,
  wanted: { stars: 0, evading: false, heat: 0 },
  weapon: {
    id: 'unarmed',
    name: 'Mãos Livres',
    role: 'Explorar',
    ammoInMag: 0,
    magSize: 0,
    reserveAmmo: 0,
    reloading: false,
    reloadProgress: 0,
    aiming: false,
    hasLockOn: false,
  },
  vehicle: null,
  mission: null,
  race: null,
  timeOfDay: 'afternoon',
  autoCycleTime: false,
  musicEnabled: false,
  collectiblesFound: 0,
  collectiblesTotal: GOLDEN_BOLETOS.length,
  insideInterior: false,
  interiorTitle: null,
  discoveredDistricts: 1,
  totalDistricts: MAJOR_DISTRICT_IDS.length,
};

export default function App() {
  const initialStateRef = useRef<GameState>(
    typeof window !== 'undefined' ? resolveInitialGameState(window.location.search) : 'intro',
  );
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const staminaFillRef = useRef<HTMLDivElement | null>(null);
  const staminaGhostRef = useRef<HTMLDivElement | null>(null);
  const healthFillRef = useRef<HTMLDivElement | null>(null);
  const healthGhostRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const npcBubble0Ref = useRef<HTMLDivElement | null>(null);
  const npcBubble1Ref = useRef<HTMLDivElement | null>(null);
  const zoomTimerRef = useRef<number>(0);

  const [gameState, setGameState] = useState<GameState>(initialStateRef.current);
  const [introShot, setIntroShot] = useState<IntroShotView | null>(null);
  const [pauseStats, setPauseStats] = useState<PauseStats>(INITIAL_STATS);
  const [hud, setHud] = useState<HudStateSnapshot>(INITIAL_HUD);
  const [worldMap, setWorldMap] = useState<WorldMapSnapshot | null>(null);
  const [gameOver, setGameOver] = useState<GameOverSnapshot | null>(null);
  const [keybinds, setKeybinds] = useState<KeybindConfig>(DEFAULT_KEYBINDS);
  const [quality, setQuality] = useState<GraphicsQuality>('medium');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayPreset>('afternoon');
  const [autoCycleTime, setAutoCycleTime] = useState(false);
  const [musicEnabled, setMusicEnabled] = useState(false);
  const [district, setDistrict] = useState<DistrictZone>(DEFAULT_DISTRICT);
  const [districtBannerKey, setDistrictBannerKey] = useState(0);
  const [prompt, setPrompt] = useState<InteractionPrompt | null>(null);
  const [inspectMessage, setInspectMessage] = useState<InteractionMessage | null>(null);
  const [diagOpen, setDiagOpen] = useState(false);
  const [diagnostics, setDiagnostics] = useState<PerformanceSnapshot>(INITIAL_DIAGNOSTICS);
  const [muted, setMuted] = useState(false);
  const [zoomReadout, setZoomReadout] = useState<number | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [shopPropertyModal, setShopPropertyModal] = useState<ActiveShopOrPropertyModal | null>(null);
  const [campaignChoice, setCampaignChoice] = useState<CampaignChoiceModal | null>(null);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [mouseSensitivity, setMouseSensitivity] = useState(1.0);
  const [controlMode, setControlMode] = useState<ControlModePreference>(() => loadControlModePreference());
  const [detectedMobile, setDetectedMobile] = useState<boolean>(() =>
    detectMobileDevice(readDeviceEnvSnapshot()),
  );
  const isMobile =
    controlMode === 'mobile' ? true : controlMode === 'desktop' ? false : detectedMobile;
  const [progressDetails, setProgressDetails] = useState<{
    storyChapter: number;
    campaignSummary: CampaignSummaryView;
    transactions: EconomyTransaction[];
    activitiesCompleted: number;
  }>(() => ({
    storyChapter: 1,
    campaignSummary: getCampaignSummary(createInitialCampaignState()),
    transactions: [],
    activitiesCompleted: 0,
  }));

  const lastDistrictIdRef = useRef<string>(DEFAULT_DISTRICT.id);

  const directRefs = useRef<HudDirectRefs>({
    staminaFill: null,
    staminaGhost: null,
    healthFill: null,
    healthGhost: null,
    minimap: null,
    npcBubble0: null,
    npcBubble1: null,
  });

  useEffect(() => {
    directRefs.current.staminaFill = staminaFillRef.current;
    directRefs.current.staminaGhost = staminaGhostRef.current;
    directRefs.current.healthFill = healthFillRef.current;
    directRefs.current.healthGhost = healthGhostRef.current;
    directRefs.current.minimap = minimapRef.current;
    directRefs.current.npcBubble0 = npcBubble0Ref.current;
    directRefs.current.npcBubble1 = npcBubble1Ref.current;
  });

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(
      mount,
      initialStateRef.current,
      {
        onStateChange: (next, stats) => {
          setGameState(next);
          setPauseStats(stats);
          if (next === 'paused' && engineRef.current) {
            const det = engineRef.current.getProgressDetails();
            setProgressDetails({
              storyChapter: det.storyChapter,
              campaignSummary: det.campaignSummary,
              transactions: det.transactions,
              activitiesCompleted: det.activitiesCompleted,
            });
            setMouseSensitivity(det.mouseSensitivity);
          }
        },
        onIntroShotChange: (shot) => setIntroShot(shot),
        onDistrictChange: (next) => {
          setDistrict(next);
          if (next.id !== lastDistrictIdRef.current) {
            lastDistrictIdRef.current = next.id;
            setDistrictBannerKey((k) => k + 1);
          }
        },
        onPromptChange: (nextPrompt) => setPrompt(nextPrompt),
        onInspectMessage: (msg) => setInspectMessage(msg),
        onHudUpdate: (snap) => {
          setHud(snap);
          setTimeOfDay((prev) => (prev === snap.timeOfDay ? prev : snap.timeOfDay));
          setAutoCycleTime((prev) => (prev === snap.autoCycleTime ? prev : snap.autoCycleTime));
          setMusicEnabled((prev) => (prev === snap.musicEnabled ? prev : snap.musicEnabled));
        },
        onWorldMapUpdate: (snap) => setWorldMap(snap),
        onGameOver: (snap) => setGameOver(snap),
        onDiagnosticsUpdate: (snap) => setDiagnostics(snap),
        onToggleDiagnostics: () => {
          setDiagOpen((prev) => {
            const next = !prev;
            engineRef.current?.setDiagnosticsEnabled(next);
            return next;
          });
        },
        onMuteChange: (isMuted) => setMuted(isMuted),
        onQualityChange: (q) => setQuality(q),
        onTimeOfDayChange: (tod) => setTimeOfDay(tod),
        onShopPropertyModal: (m) => setShopPropertyModal(m),
        onCampaignChoiceModal: (m) => setCampaignChoice(m),
        onPointerLockChange: (locked) => setPointerLocked(locked),
        onZoomChange: (pct) => {
          setZoomReadout(pct);
          window.clearTimeout(zoomTimerRef.current);
          zoomTimerRef.current = window.setTimeout(() => setZoomReadout(null), 1250);
        },
        onContextLost: (lost) => setContextLost(lost),
      },
      directRefs.current,
    );

    engineRef.current = engine;
    setKeybinds(engine.getKeybinds());
    setMouseSensitivity(engine.getMouseSensitivity());
    setAutoCycleTime(engine.isAutoCycleTime());
    setMusicEnabled(engine.isMusicEnabled());
    engine.setMobileMode(resolveEffectiveMobile(loadControlModePreference(), readDeviceEnvSnapshot()));

    return () => {
      window.clearTimeout(zoomTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const syncDevice = () => {
      setDetectedMobile(detectMobileDevice(readDeviceEnvSnapshot()));
    };
    window.addEventListener('resize', syncDevice);
    window.addEventListener('orientationchange', syncDevice);
    return () => {
      window.removeEventListener('resize', syncDevice);
      window.removeEventListener('orientationchange', syncDevice);
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setMobileMode(isMobile);
  }, [isMobile]);

  const handleSkipIntro = useCallback(() => engineRef.current?.skipIntro(), []);
  const handleReplayIntro = useCallback(() => engineRef.current?.replayIntro(), []);
  const handleStart = useCallback(() => engineRef.current?.startGame(), []);
  const handlePause = useCallback(() => engineRef.current?.pauseGame(), []);
  const handleResume = useCallback(() => engineRef.current?.resumeGame(), []);
  const handleToggleMap = useCallback(() => engineRef.current?.toggleMap(), []);
  const handleReset = useCallback(() => engineRef.current?.resetPosition(), []);
  const handleRestartAfterOver = useCallback(() => engineRef.current?.restartAfterGameOver(), []);
  const handleReturnTitle = useCallback(() => engineRef.current?.returnToTitle(), []);
  const handleToggleMute = useCallback(() => engineRef.current?.toggleMute(), []);
  const handleInteract = useCallback(() => engineRef.current?.triggerInteract(), []);
  const handleEquipWeapon = useCallback((id: WeaponId) => engineRef.current?.equipWeapon(id), []);
  const handleQualityChange = useCallback((q: GraphicsQuality) => engineRef.current?.setQuality(q), []);
  const handleTimeOfDayChange = useCallback((tod: TimeOfDayPreset) => {
    setTimeOfDay(tod);
    engineRef.current?.setTimeOfDay(tod);
  }, []);
  const handleAutoCycleTimeChange = useCallback((enabled: boolean) => {
    setAutoCycleTime(enabled);
    engineRef.current?.setAutoCycleTime(enabled);
  }, []);
  const handleToggleMusic = useCallback(() => {
    const next = engineRef.current?.toggleMusic();
    if (typeof next === 'boolean') setMusicEnabled(next);
  }, []);
  const handleSetKeybind = useCallback((action: KeybindAction, code: string) => {
    const updated = engineRef.current?.setKeybind(action, code);
    if (updated) setKeybinds(updated);
  }, []);
  const handleResetKeybinds = useCallback(() => {
    const updated = engineRef.current?.resetKeybindsToDefault();
    if (updated) setKeybinds(updated);
  }, []);
  const handleMouseSensChange = useCallback((value: number) => {
    const updated = engineRef.current?.setMouseSensitivity(value);
    if (typeof updated === 'number') setMouseSensitivity(updated);
  }, []);
  const handleManualSave = useCallback(() => engineRef.current?.manualSave() ?? false, []);
  const handleNewGame = useCallback(() => engineRef.current?.newGameReset(), []);
  const handleBuyShopItem = useCallback((shopId: string, itemId: string) => {
    engineRef.current?.buyShopItem(shopId, itemId);
  }, []);
  const handleBuyProperty = useCallback((propId: string) => {
    engineRef.current?.buyProperty(propId);
  }, []);
  const handleEnterProperty = useCallback((propId: string) => {
    engineRef.current?.enterOwnedProperty(propId);
  }, []);
  const handleCloseShopProperty = useCallback(() => {
    engineRef.current?.closeShopPropertyModal();
  }, []);
  const handleSelectCampaignChoice = useCallback((missionId: number, optionId: string) => {
    engineRef.current?.selectCampaignChoice(missionId, optionId);
  }, []);
  const handleDismissCampaignChoice = useCallback(() => {
    engineRef.current?.dismissCampaignChoice();
  }, []);
  const handleControlModeChange = useCallback((mode: ControlModePreference) => {
    setControlMode(mode);
    saveControlModePreference(mode);
  }, []);
  const handleVirtualMove = useCallback((x: number, z: number) => engineRef.current?.setVirtualMove(x, z), []);
  const handleVirtualSprint = useCallback((active: boolean) => engineRef.current?.setVirtualSprint(active), []);
  const handleVirtualAim = useCallback((active: boolean) => engineRef.current?.setVirtualAim(active), []);
  const handleVirtualFire = useCallback((active: boolean) => engineRef.current?.setVirtualFire(active), []);
  const handleVirtualHeld = useCallback((code: string, held: boolean) => {
    engineRef.current?.setVirtualHeld(code, held);
  }, []);
  const handleVirtualAction = useCallback((action: VirtualAction) => {
    engineRef.current?.triggerVirtualAction(action);
  }, []);
  const handleVirtualOrbit = useCallback((dx: number, dy: number) => engineRef.current?.addVirtualOrbit(dx, dy), []);
  const handleCycleCamera = useCallback(() => engineRef.current?.triggerVirtualAction('cycleCamera'), []);
  const handleToggleDiagnostics = useCallback(() => {
    setDiagOpen((prev) => {
      const next = !prev;
      engineRef.current?.setDiagnosticsEnabled(next);
      return next;
    });
  }, []);

  const hideCursor =
    !isMobile &&
    gameState === 'playing' &&
    pointerLocked &&
    !shopPropertyModal &&
    !campaignChoice &&
    !inspectMessage?.isDialogue;

  return (
    <main className={`relative w-full h-full overflow-hidden bg-[#181615] ${hideCursor ? 'cursor-none' : ''}`}>
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {gameState === 'intro' && introShot && (
        <IntroOverlay shot={introShot} onSkip={handleSkipIntro} />
      )}

      {gameState === 'title' && (
        <TitleOverlay onStart={handleStart} onReplayIntro={handleReplayIntro} />
      )}

      {(gameState === 'playing' || gameState === 'paused' || gameState === 'map') && (
        <GameHud
          district={district}
          districtBannerKey={districtBannerKey}
          hud={hud}
          prompt={gameState === 'playing' && !shopPropertyModal && !campaignChoice ? prompt : null}
          inspectMessage={gameState === 'playing' ? inspectMessage : null}
          diagOpen={diagOpen}
          diagnostics={diagnostics}
          muted={muted}
          zoomReadout={zoomReadout}
          showMouseHint={!isMobile && gameState === 'playing' && !shopPropertyModal && !campaignChoice}
          isMobile={isMobile}
          staminaFillRef={staminaFillRef}
          staminaGhostRef={staminaGhostRef}
          healthFillRef={healthFillRef}
          healthGhostRef={healthGhostRef}
          minimapRef={minimapRef}
          npcBubble0Ref={npcBubble0Ref}
          npcBubble1Ref={npcBubble1Ref}
          onToggleDiagnostics={handleToggleDiagnostics}
          onToggleMute={handleToggleMute}
          onToggleMap={handleToggleMap}
          onPause={handlePause}
          onInteract={handleInteract}
          onEquipWeapon={handleEquipWeapon}
          onCycleCamera={handleCycleCamera}
          campaignChoice={gameState === 'playing' ? campaignChoice : null}
          onSelectCampaignChoice={handleSelectCampaignChoice}
          onDismissCampaignChoice={handleDismissCampaignChoice}
        />
      )}

      {gameState === 'playing' &&
        isMobile &&
        !shopPropertyModal &&
        !campaignChoice &&
        !inspectMessage?.isDialogue && (
          <MobileControls
            isDriving={Boolean(hud.vehicle)}
            armed={hud.weapon.id !== 'unarmed'}
            weaponId={hud.weapon.id}
            ammoLabel={
              hud.weapon.id === 'unarmed'
                ? null
                : hud.weapon.reloading
                  ? 'RECARR...'
                  : `${hud.weapon.ammoInMag}/${hud.weapon.reserveAmmo}`
            }
            hasPrompt={Boolean(prompt)}
            aiming={hud.weapon.aiming}
            onMove={handleVirtualMove}
            onSprint={handleVirtualSprint}
            onAimChange={handleVirtualAim}
            onFire={handleVirtualFire}
            onHeld={handleVirtualHeld}
            onAction={handleVirtualAction}
            onOrbit={handleVirtualOrbit}
            onEquipWeapon={handleEquipWeapon}
          />
        )}

      {gameState === 'playing' && shopPropertyModal && (
        <ShopPropertyModal
          modal={shopPropertyModal}
          cash={hud.cash}
          onBuyShopItem={handleBuyShopItem}
          onBuyProperty={handleBuyProperty}
          onEnterProperty={handleEnterProperty}
          onClose={handleCloseShopProperty}
        />
      )}

      {gameState === 'map' && worldMap && (
        <WorldMapModal
          snapshot={worldMap}
          collectiblesFound={hud.collectiblesFound}
          collectiblesTotal={hud.collectiblesTotal}
          onClose={handleResume}
        />
      )}

      {gameState === 'paused' && (
        <PauseModal
          stats={pauseStats}
          quality={quality}
          timeOfDay={timeOfDay}
          autoCycleTime={autoCycleTime}
          musicEnabled={musicEnabled}
          keybinds={keybinds}
          mouseSensitivity={mouseSensitivity}
          controlMode={controlMode}
          detectedMobile={detectedMobile}
          storyChapter={progressDetails.storyChapter}
          campaignSummary={progressDetails.campaignSummary}
          transactions={progressDetails.transactions}
          activitiesCompleted={progressDetails.activitiesCompleted}
          onQualityChange={handleQualityChange}
          onTimeOfDayChange={handleTimeOfDayChange}
          onAutoCycleTimeChange={handleAutoCycleTimeChange}
          onToggleMusic={handleToggleMusic}
          onMouseSensitivityChange={handleMouseSensChange}
          onControlModeChange={handleControlModeChange}
          onSetKeybind={handleSetKeybind}
          onResetKeybinds={handleResetKeybinds}
          onManualSave={handleManualSave}
          onNewGame={handleNewGame}
          onResume={handleResume}
          onReset={handleReset}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {gameState === 'gameover' && gameOver && (
        <div
          role="dialog"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#140e0e]/86 px-4"
        >
          <div className="w-full max-w-sm rounded-[3px] border-2 border-[#e64b3c]/70 bg-[#1a1414] p-6 text-center shadow-2xl">
            <h2 className="font-display font-extrabold text-5xl uppercase tracking-widest text-[#e64b3c]">
              {gameOver.reason === 'wasted' ? 'Deu Ruim' : 'Em Cana'}
            </h2>
            <p className="mt-2 text-sm text-[#e6dac6]">
              Saldo atual: R$ {gameOver.cash.toLocaleString('pt-BR')} · Missões: {gameOver.missionsDone}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleRestartAfterOver}
                className="w-full py-2.5 bg-[#f5b841] text-[#171310] font-display font-extrabold text-xl uppercase rounded-[3px] cursor-pointer"
              >
                Tentar novamente
              </button>
              <button
                type="button"
                onClick={handleReturnTitle}
                className="w-full py-2 bg-[#2a2420] text-[#fff4e2] text-xs font-semibold rounded-[3px] border border-[#f5e7cf]/20 cursor-pointer"
              >
                Tela inicial
              </button>
            </div>
          </div>
        </div>
      )}

      {contextLost && (
        <div
          role="alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#181412]/95 px-6 text-center"
        >
          <div className="max-w-sm">
            <h1 className="font-display font-extrabold text-3xl text-[#f5b841] uppercase">
              Contexto 3D interrompido
            </h1>
            <p className="mt-2 text-sm text-[#e7dcc9]">
              O navegador pausou o WebGL temporariamente. Aguarde a restauração ou recarregue a página.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
