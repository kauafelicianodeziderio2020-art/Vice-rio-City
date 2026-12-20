import type { RefObject } from 'react';
import { Camera, Gauge, Map as MapIcon, Pause, Star, Volume2, VolumeX, X } from 'lucide-react';
import { WEAPON_ORDER } from '../combat/CombatLogic';
import type {
  CampaignChoiceModal,
  DistrictZone,
  HudStateSnapshot,
  InteractionMessage,
  InteractionPrompt,
  PerformanceSnapshot,
  TimeOfDayPreset,
  WeaponId,
} from '../core/types';
import { PerformancePanel } from './PerformancePanel';

interface GameHudProps {
  district: DistrictZone;
  districtBannerKey: number;
  hud: HudStateSnapshot;
  prompt: InteractionPrompt | null;
  inspectMessage: InteractionMessage | null;
  diagOpen: boolean;
  diagnostics: PerformanceSnapshot;
  muted: boolean;
  zoomReadout: number | null;
  showMouseHint?: boolean;
  isMobile?: boolean;
  staminaFillRef: RefObject<HTMLDivElement | null>;
  staminaGhostRef: RefObject<HTMLDivElement | null>;
  healthFillRef: RefObject<HTMLDivElement | null>;
  healthGhostRef: RefObject<HTMLDivElement | null>;
  minimapRef: RefObject<HTMLCanvasElement | null>;
  npcBubble0Ref: RefObject<HTMLDivElement | null>;
  npcBubble1Ref: RefObject<HTMLDivElement | null>;
  onToggleDiagnostics: () => void;
  onToggleMute: () => void;
  onToggleMap: () => void;
  onPause: () => void;
  onInteract: () => void;
  onEquipWeapon: (id: WeaponId) => void;
  onCycleCamera?: () => void;
  campaignChoice?: CampaignChoiceModal | null;
  onSelectCampaignChoice?: (missionId: number, optionId: string) => void;
  onDismissCampaignChoice?: () => void;
}

const WEAPON_SHORT: Record<WeaponId, string> = {
  unarmed: 'Mão',
  pistol: 'Caneta 9',
  smg: 'Rajada',
  shotgun: 'Tira-12',
};

const TIME_SHORT: Record<TimeOfDayPreset, string> = {
  dawn: 'Manhã',
  noon: 'Meio-dia',
  afternoon: 'Tarde',
  sunset: 'Pôr do sol',
  night: 'Noite',
};

export function GameHud({
  district,
  districtBannerKey,
  hud,
  prompt,
  inspectMessage,
  diagOpen,
  diagnostics,
  muted,
  zoomReadout,
  showMouseHint = false,
  isMobile = false,
  staminaFillRef,
  staminaGhostRef,
  healthFillRef,
  healthGhostRef,
  minimapRef,
  npcBubble0Ref,
  npcBubble1Ref,
  onToggleDiagnostics,
  onToggleMute,
  onToggleMap,
  onPause,
  onInteract,
  onEquipWeapon,
  onCycleCamera,
  campaignChoice = null,
  onSelectCampaignChoice,
  onDismissCampaignChoice,
}: GameHudProps) {
  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Ambient floating NPC speech bubbles */}
      <div
        ref={npcBubble0Ref}
        aria-hidden="true"
        className="fixed top-0 left-0 max-w-[210px] px-2.5 py-1 rounded-[3px] bg-[#161311]/92 border border-[#f5b841]/45 text-[11px] font-medium text-[#fff7ea] leading-tight shadow-[0_4px_12px_rgba(0,0,0,0.5)] opacity-0 -translate-x-[9999px] whitespace-nowrap"
      />
      <div
        ref={npcBubble1Ref}
        aria-hidden="true"
        className="fixed top-0 left-0 max-w-[210px] px-2.5 py-1 rounded-[3px] bg-[#161311]/92 border border-[#f5b841]/45 text-[11px] font-medium text-[#fff7ea] leading-tight shadow-[0_4px_12px_rgba(0,0,0,0.5)] opacity-0 -translate-x-[9999px] whitespace-nowrap"
      />

      {/* GTA V-style crisp white center crosshair (visible ONLY while actively aiming armed) */}
      {hud.weapon.aiming && !hud.vehicle && (
        <div
          aria-hidden="true"
          data-testid="aim-crosshair"
          className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 pointer-events-none"
        >
          {/* Thin crisp white arms with center gap + dark outline for bright-sky contrast */}
          <span className="absolute top-1/2 left-0.5 -translate-y-1/2 w-[9px] h-[2px] bg-white shadow-[0_0_2px_rgba(0,0,0,0.95)]" />
          <span className="absolute top-1/2 right-0.5 -translate-y-1/2 w-[9px] h-[2px] bg-white shadow-[0_0_2px_rgba(0,0,0,0.95)]" />
          <span className="absolute left-1/2 top-0.5 -translate-x-1/2 h-[9px] w-[2px] bg-white shadow-[0_0_2px_rgba(0,0,0,0.95)]" />
          <span className="absolute left-1/2 bottom-0.5 -translate-x-1/2 h-[9px] w-[2px] bg-white shadow-[0_0_2px_rgba(0,0,0,0.95)]" />
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[3px] h-[3px] rounded-full bg-white shadow-[0_0_2px_rgba(0,0,0,0.95)]" />
          {hud.weapon.hasLockOn && (
            <>
              <span className="absolute top-0 left-0 w-1.5 h-[1.5px] bg-[#ffd026]" />
              <span className="absolute top-0 left-0 w-[1.5px] h-1.5 bg-[#ffd026]" />
              <span className="absolute top-0 right-0 w-1.5 h-[1.5px] bg-[#ffd026]" />
              <span className="absolute top-0 right-0 w-[1.5px] h-1.5 bg-[#ffd026]" />
              <span className="absolute bottom-0 left-0 w-1.5 h-[1.5px] bg-[#ffd026]" />
              <span className="absolute bottom-0 left-0 w-[1.5px] h-1.5 bg-[#ffd026]" />
              <span className="absolute bottom-0 right-0 w-1.5 h-[1.5px] bg-[#ffd026]" />
              <span className="absolute bottom-0 right-0 w-[1.5px] h-1.5 bg-[#ffd026]" />
            </>
          )}
        </div>
      )}

      {/* Top-left: District + Cash + Health/Stamina + Compact Mission/Race Trackers */}
      <div
        className={
          isMobile
            ? 'absolute left-2 top-[90px] max-w-[196px] min-[520px]:top-2 min-[520px]:left-[90px] min-[520px]:max-w-[228px] flex flex-col gap-1'
            : 'absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-col gap-1.5 sm:gap-2 max-w-[192px] sm:max-w-[260px]'
        }
        style={isMobile ? { marginLeft: 'env(safe-area-inset-left, 0px)' } : undefined}
      >
        <div
          className={
            isMobile
              ? 'flex flex-col rounded-[3px] bg-[#171412]/84 border border-[#f5e7cf]/25 px-2 py-1 shadow-[0_4px_12px_rgba(10,8,6,0.45)]'
              : 'flex flex-col rounded-[3px] bg-[#171412]/88 border border-[#f5e7cf]/28 px-2.5 py-1.5 sm:px-3 sm:py-2 shadow-[0_6px_16px_rgba(10,8,6,0.48)]'
          }
        >
          <div className="flex items-baseline justify-between gap-1.5">
            <p
              className={
                isMobile
                  ? 'font-display font-extrabold text-xs tracking-wide text-[#fff7ea] leading-none truncate'
                  : 'font-display font-extrabold text-sm sm:text-lg tracking-wide text-[#fff7ea] leading-none truncate'
              }
            >
              {hud.insideInterior && hud.interiorTitle ? hud.interiorTitle : district.name}
            </p>
            <span
              className={
                isMobile
                  ? 'font-mono text-[9px] font-bold text-[#67e097] tabular-nums whitespace-nowrap'
                  : 'font-mono text-[10px] sm:text-xs font-bold text-[#67e097] tabular-nums whitespace-nowrap'
              }
            >
              R$ {hud.cash.toLocaleString('pt-BR')}
            </span>
          </div>
          {!isMobile && (
            <>
              <div className="mt-1 flex items-center justify-between gap-2 text-[9px] sm:text-[10px] text-[#d6cbb8]">
                <span className="truncate font-medium text-[#f5b841]">{hud.rankTitle}</span>
                <span className="font-mono tabular-nums whitespace-nowrap">{hud.reputation} Rep</span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-2 text-[9px] font-mono tabular-nums text-[#c7bca8]">
                <span className="truncate">{TIME_SHORT[hud.timeOfDay]}</span>
                <span className="text-[#ffd659] whitespace-nowrap" data-testid="hud-collectibles">
                  Boletos {hud.collectiblesFound}/{hud.collectiblesTotal}
                </span>
              </div>
            </>
          )}

          <div className={isMobile ? 'mt-1 flex items-center gap-1.5' : 'mt-1.5 flex items-center gap-2'}>
            {!isMobile && (
              <span className="w-10 text-[9px] font-bold uppercase tracking-wider text-[#ef6854]">
                Vida
              </span>
            )}
            <div className={`relative flex-1 ${isMobile ? 'h-1.5' : 'h-2'} bg-[#0e0c0a] border border-[#f5e7cf]/25 rounded-[2px] overflow-hidden`}>
              <div ref={healthGhostRef} className="absolute inset-0 bg-[#ffe5e0]/50 origin-left scale-x-100" />
              <div ref={healthFillRef} className="absolute inset-0 bg-[#e64b3c] origin-left scale-x-100" />
            </div>
          </div>

          <div className={isMobile ? 'mt-0.5 flex items-center gap-1.5' : 'mt-1 flex items-center gap-2'}>
            {!isMobile && (
              <span className="w-10 text-[9px] font-bold uppercase tracking-wider text-[#f5b841]">
                Fôlego
              </span>
            )}
            <div className={`relative flex-1 ${isMobile ? 'h-1' : 'h-1.5'} bg-[#0e0c0a] border border-[#f5e7cf]/25 rounded-[2px] overflow-hidden`}>
              <div ref={staminaGhostRef} className="absolute inset-0 bg-[#fff2d6]/55 origin-left scale-x-100" />
              <div ref={staminaFillRef} className="absolute inset-0 bg-[#f5b841] origin-left scale-x-100" />
            </div>
          </div>
        </div>

        {/* Active Mission Objective Plaque */}
        {hud.mission && (
          <div
            className={
              isMobile
                ? 'rounded-[3px] bg-[#161311]/84 border-l-2 border-[#f5b841] px-2 py-1 shadow-[0_3px_10px_rgba(0,0,0,0.45)]'
                : 'rounded-[3px] bg-[#161311]/88 border-l-2 border-[#f5b841] px-2.5 py-1.5 shadow-[0_4px_12px_rgba(0,0,0,0.45)]'
            }
          >
            <div
              className={
                isMobile
                  ? 'flex items-center justify-between gap-1 text-[8px] font-bold uppercase tracking-wider text-[#f5b841]'
                  : 'flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-[#f5b841]'
              }
            >
              <span className="truncate">{hud.mission.title}</span>
              <span className="font-mono text-[#e6dac6] shrink-0">
                {hud.mission.stepIndex}/{hud.mission.totalSteps}
              </span>
            </div>
            <p className={isMobile ? 'mt-0.5 text-[9px] leading-tight text-[#fff6e6] line-clamp-2' : 'mt-0.5 text-[11px] leading-snug text-[#fff6e6]'}>
              {hud.mission.objective}
            </p>
          </div>
        )}

        {/* Active Race / Courier Activity Plaque */}
        {hud.race && (
          <div
            data-testid="race-hud"
            className={
              isMobile
                ? 'rounded-[3px] bg-[#161311]/86 border-l-2 border-[#4ee6f5] px-2 py-1 shadow-[0_3px_10px_rgba(0,0,0,0.45)]'
                : 'rounded-[3px] bg-[#161311]/90 border-l-2 border-[#4ee6f5] px-2.5 py-1.5 shadow-[0_4px_12px_rgba(0,0,0,0.45)]'
            }
          >
            <div className={`flex items-center justify-between gap-1.5 font-bold uppercase tracking-wider text-[#4ee6f5] ${isMobile ? 'text-[8px]' : 'text-[10px]'}`}>
              <span className="truncate">{hud.race.title}</span>
              <span className="font-mono text-[#fff6e6] tabular-nums">
                {`${Math.floor(Math.max(0, hud.race.remainingSec) / 60)}:${String(Math.floor(Math.max(0, hud.race.remainingSec) % 60)).padStart(2, '0')}`}
              </span>
            </div>
            <div className={`mt-0.5 flex items-center justify-between font-mono tabular-nums text-[#e6dac6] ${isMobile ? 'text-[9px]' : 'text-[11px]'}`}>
              <span>{hud.race.checkpoint}/{hud.race.totalCheckpoints}</span>
              <span className="text-[#67e097] font-bold">R$ {hud.race.rewardCash}</span>
            </div>
          </div>
        )}
      </div>

      {/* Top-right: Wanted Stars + Weapon Slot + Utility Buttons */}
      <div
        className={
          isMobile
            ? 'absolute top-2 right-2 flex flex-col items-end gap-1'
            : 'absolute top-3.5 right-3.5 sm:top-4 sm:right-4 flex flex-col items-end gap-2'
        }
        style={isMobile ? { marginRight: 'env(safe-area-inset-right, 0px)' } : undefined}
      >
        <div className={`flex items-center pointer-events-auto ${isMobile ? 'gap-1' : 'gap-1.5'}`}>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Abrir mapa (M)"
            title="Mapa da cidade (M)"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMap();
            }}
            className={`${isMobile ? 'w-8 h-8' : 'w-9 h-9'} flex items-center justify-center rounded-[3px] bg-[#171412]/88 text-[#fff7ea] border border-[#f5e7cf]/30 hover:bg-[#2a2420] cursor-pointer`}
          >
            <MapIcon className={isMobile ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
          </button>

          {isMobile ? (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Mudar câmera"
              data-testid="mobile-camera-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera?.();
              }}
              className="w-8 h-8 flex items-center justify-center rounded-[3px] bg-[#171412]/88 text-[#fff7ea] border border-[#f5e7cf]/30 active:bg-[#f5b841] active:text-[#171310] cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              tabIndex={-1}
              aria-label={diagOpen ? 'Fechar diagnóstico (F3)' : 'Abrir diagnóstico (F3)'}
              aria-pressed={diagOpen}
              title="Diagnóstico (F3)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleDiagnostics();
              }}
              className={`w-9 h-9 flex items-center justify-center rounded-[3px] border cursor-pointer ${
                diagOpen
                  ? 'bg-[#f5b841] text-[#171310] border-[#171310]'
                  : 'bg-[#171412]/88 text-[#fff7ea] border-[#f5e7cf]/30 hover:bg-[#2a2420]'
              }`}
            >
              <Gauge className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Ativar som (N)' : 'Silenciar som (N)'}
            aria-pressed={muted}
            title={muted ? 'Ativar som (N)' : 'Silenciar som (N)'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className={`${isMobile ? 'w-8 h-8' : 'w-9 h-9'} flex items-center justify-center rounded-[3px] bg-[#171412]/88 text-[#fff7ea] border border-[#f5e7cf]/30 hover:bg-[#2a2420] cursor-pointer`}
          >
            {muted ? (
              <VolumeX className={isMobile ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
            ) : (
              <Volume2 className={isMobile ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pausar (Esc)"
            title="Pausar (Esc)"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className={`${isMobile ? 'w-8 h-8' : 'w-9 h-9'} flex items-center justify-center rounded-[3px] bg-[#171412]/88 text-[#fff7ea] border border-[#f5e7cf]/30 hover:bg-[#2a2420] cursor-pointer`}
          >
            <Pause className={isMobile ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
          </button>
        </div>

        {/* Wanted level stars */}
        {hud.wanted.stars > 0 && (
          <div
            className={`flex items-center rounded-[3px] bg-[#14110f]/88 border ${
              isMobile ? 'gap-0.5 px-1.5 py-0.5' : 'gap-1 px-2 py-1'
            } ${hud.wanted.evading ? 'border-[#5ea8ff]/70' : 'border-[#ff4a4a]/80 animate-pulse'}`}
            aria-label={`Nível de procurado: ${hud.wanted.stars} estrelas`}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                className={`${isMobile ? 'w-3 h-3' : 'w-4 h-4'} ${
                  n <= hud.wanted.stars
                    ? hud.wanted.evading
                      ? 'fill-[#5ea8ff] text-[#5ea8ff]'
                      : 'fill-[#f5b841] text-[#f5b841]'
                    : 'text-[#5b5349]'
                }`}
              />
            ))}
          </div>
        )}

        {/* Active Weapon Slot & Quick Switch (desktop top-right only) */}
        {!isMobile && !hud.vehicle && (
          <div className="hidden sm:flex pointer-events-auto flex-col items-end gap-1 rounded-[3px] bg-[#171412]/86 border border-[#f5e7cf]/25 px-2.5 py-1.5">
            <div className="flex items-center gap-1">
              {WEAPON_ORDER.map((id, idx) => {
                const active = hud.weapon.id === id;
                return (
                  <button
                    key={id}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onEquipWeapon(id);
                    }}
                    className={`px-1.5 py-0.5 text-[10px] font-bold rounded-[2px] cursor-pointer ${
                      active
                        ? 'bg-[#f5b841] text-[#171310]'
                        : 'bg-[#2a2520] text-[#d6cbb8] hover:bg-[#3a332d]'
                    }`}
                  >
                    {idx + 1}·{WEAPON_SHORT[id]}
                  </button>
                );
              })}
            </div>
            {hud.weapon.id !== 'unarmed' && (
              <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#fff7ea]">
                <span>{hud.weapon.name}</span>
                <span className="text-[#f5b841] font-bold">
                  {hud.weapon.reloading
                    ? 'RECARR...'
                    : `${hud.weapon.ammoInMag}/${hud.weapon.reserveAmmo}`}
                </span>
              </div>
            )}
          </div>
        )}

        {zoomReadout !== null && !diagOpen && (
          <p className="font-mono text-[10px] sm:text-[11px] text-[#fff4e2] hud-text-shadow tabular-nums">
            Câmera {zoomReadout}%
          </p>
        )}

        {!isMobile && diagOpen && <PerformancePanel data={diagnostics} />}
      </div>

      {/* Minimap: Top-left on mobile (frees bottom-left for analog stick), Bottom-left on desktop */}
      <div
        className={
          isMobile
            ? 'absolute top-2 left-2 pointer-events-auto'
            : 'absolute bottom-3.5 left-3.5 sm:bottom-4 sm:left-4 pointer-events-auto'
        }
        style={isMobile ? { marginLeft: 'env(safe-area-inset-left, 0px)' } : undefined}
      >
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMap();
          }}
          title="Clique para abrir o Mapa Completo (M)"
          className="relative block rounded-[3px] border-2 border-[#f3e6cf]/70 bg-[#171412] shadow-[0_6px_18px_rgba(0,0,0,0.6)] overflow-hidden cursor-pointer"
        >
          <canvas
            ref={minimapRef}
            width={156}
            height={156}
            data-testid="minimap-canvas"
            className={isMobile ? 'block w-[76px] h-[76px]' : 'block w-[112px] h-[112px] sm:w-[146px] sm:h-[146px]'}
          />
          <span
            aria-hidden="true"
            className={`absolute top-0.5 left-1/2 -translate-x-1/2 px-1 bg-[#171412]/90 font-display font-extrabold tracking-widest text-[#f5b841] leading-tight ${
              isMobile ? 'text-[8px]' : 'text-[10px]'
            }`}
          >
            N
          </span>
          {!isMobile && (
            <span
              aria-hidden="true"
              className="absolute bottom-0.5 right-1 px-1 bg-[#171412]/90 text-[9px] font-mono text-[#e6dac6]"
            >
              M · {hud.discoveredDistricts}/{hud.totalDistricts}
            </span>
          )}
        </button>
      </div>

      {/* Bottom-center: Proximity interaction prompt or dialogue toast */}
      <div
        className={
          isMobile
            ? 'absolute bottom-14 left-1/2 -translate-x-1/2 w-[calc(100%-15rem)] min-w-[180px] max-w-[340px] flex flex-col items-center'
            : 'absolute bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-xl flex flex-col items-center'
        }
      >
        {inspectMessage ? (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            data-testid="inspect-caption"
            className={`pointer-events-auto relative w-full text-center rounded-[3px] bg-[#161311]/96 border border-[#f5b841]/65 shadow-[0_8px_24px_rgba(0,0,0,0.68)] cursor-pointer ${
              isMobile ? 'px-3 py-1.5' : 'px-4 py-2.5'
            }`}
          >
            {inspectMessage.isDialogue && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 rounded-[2px] bg-[#2a2420] border border-[#f5e7cf]/25 px-1.5 py-0.5 text-[8px] font-bold uppercase text-[#f5b841]"
              >
                <X className="w-2.5 h-2.5" />
                Fechar
              </span>
            )}
            <div className="flex items-baseline justify-center gap-1.5 pr-8 pl-8">
              <p className={`font-display font-bold tracking-wider uppercase text-[#f5b841] leading-tight ${isMobile ? 'text-xs' : 'text-base'}`}>
                {inspectMessage.title}
              </p>
              {!isMobile && inspectMessage.subtitle && (
                <span className="text-[10px] uppercase tracking-wider text-[#cfc4b0]">
                  · {inspectMessage.subtitle}
                </span>
              )}
            </div>
            <p className={`mt-0.5 text-[#fff8ec] leading-snug ${isMobile ? 'text-[10px]' : 'text-xs sm:text-sm mt-1'}`}>
              {inspectMessage.message}
            </p>
            <p className={`mt-0.5 text-[#c7bca8] ${isMobile ? 'text-[9px]' : 'text-[10px] mt-1'}`}>
              {isMobile
                ? 'Toque para fechar'
                : inspectMessage.isDialogue
                  ? 'E, Esc ou clique para encerrar o diálogo'
                  : 'E ou clique para fechar'}
            </p>
          </button>
        ) : prompt ? (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            data-testid="interact-prompt"
            className={`pointer-events-auto flex items-center gap-1.5 rounded-[3px] bg-[#161311]/92 border border-[#f5e7cf]/35 shadow-[0_6px_16px_rgba(0,0,0,0.55)] cursor-pointer hover:bg-[#241f1b] ${
              isMobile ? 'px-2.5 py-1' : 'gap-2 px-3.5 py-2'
            }`}
          >
            {!isMobile && (
              <span className="inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-[2px] bg-[#f5b841] text-[#171310] font-display font-extrabold text-xs">
                {prompt.keyLabel}
              </span>
            )}
            <span className={`font-medium text-[#fff7ea] whitespace-nowrap ${isMobile ? 'text-[11px] text-[#f5b841] font-bold' : 'text-sm'}`}>
              {prompt.label}
            </span>
          </button>
        ) : null}
        {!isMobile && showMouseHint && !hud.pointerLocked && !hud.vehicle && !inspectMessage && !prompt && (
          <p
            data-testid="mouse-lock-hint"
            className="hidden sm:block rounded-[3px] bg-[#161311]/78 border border-[#f5e7cf]/20 px-3 py-1 text-[11px] text-[#e6dac6]"
          >
            Clique na tela para girar câmera com mouse · <span className="text-[#f5b841] font-mono">Esc</span> libera
          </p>
        )}
      </div>

      {/* Driving Speedometer (Top-center on mobile, Bottom-right on desktop) OR District Banner */}
      {hud.vehicle ? (
        <div
          data-testid="vehicle-speedometer"
          className={
            isMobile
              ? 'absolute top-2 left-1/2 -translate-x-1/2 rounded-[3px] bg-[#161311]/86 border border-[#f5e7cf]/30 px-2.5 py-1 text-center shadow-[0_4px_12px_rgba(0,0,0,0.5)]'
              : 'absolute bottom-4 right-4 rounded-[3px] bg-[#161311]/90 border border-[#f5e7cf]/35 px-3.5 py-2 text-right shadow-[0_6px_18px_rgba(0,0,0,0.55)]'
          }
        >
          <div className={`flex items-center gap-1.5 ${isMobile ? 'justify-center' : 'justify-end gap-2'}`}>
            {hud.vehicle.stolen && (
              <span className="px-1 py-0.5 rounded-[2px] bg-[#c93b2b] text-[8px] font-extrabold tracking-wider text-white uppercase">
                Roubado
              </span>
            )}
            <span className={`${isMobile ? 'text-[9px]' : 'text-xs'} font-bold text-[#f5b841] uppercase tracking-wide truncate max-w-[110px]`}>
              {hud.vehicle.name}
            </span>
          </div>
          <div className={`flex items-baseline gap-1 font-mono tabular-nums ${isMobile ? 'justify-center' : 'justify-end gap-1.5'}`}>
            <span className={`${isMobile ? 'text-xl' : 'text-3xl'} font-extrabold text-[#fff7ea] leading-none`}>
              {hud.vehicle.speedKmh}
            </span>
            <span className="text-[10px] text-[#d6cbb8]">km/h</span>
          </div>
          {!isMobile && (
            <p className="mt-0.5 text-[10px] text-[#cfc4b0]">
              F sair · Espaço freio de mão · H buzina
            </p>
          )}
        </div>
      ) : (
        <>
          {!isMobile && (
            <div className="sm:hidden absolute bottom-3.5 right-3.5 pointer-events-auto flex flex-col items-end gap-1 rounded-[3px] bg-[#171412]/88 border border-[#f5e7cf]/25 p-1.5">
              {hud.weapon.id !== 'unarmed' && (
                <span className="text-[10px] font-mono font-bold text-[#f5b841] tabular-nums">
                  {hud.weapon.reloading ? 'REC...' : `${hud.weapon.ammoInMag}/${hud.weapon.reserveAmmo}`}
                </span>
              )}
              <div className="grid grid-cols-2 gap-1">
                {WEAPON_ORDER.map((id, idx) => {
                  const active = hud.weapon.id === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onEquipWeapon(id);
                      }}
                      className={`px-2 py-1 text-[10px] font-bold rounded-[2px] cursor-pointer ${
                        active ? 'bg-[#f5b841] text-[#171310]' : 'bg-[#2a2520] text-[#d6cbb8]'
                      }`}
                    >
                      {idx + 1}·{WEAPON_SHORT[id]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {!isMobile && districtBannerKey > 0 && (
            <div
              key={districtBannerKey}
              className="animate-zone-banner hidden sm:block absolute bottom-6 right-6 text-right"
              aria-hidden="true"
            >
              <p className="font-display font-extrabold text-4xl tracking-wide text-[#f5b841] hud-stroke-title leading-none">
                {district.name}
              </p>
              <p className="mt-1 text-xs uppercase tracking-[0.18em] text-[#fff6e6] hud-text-shadow">
                {district.subtitle}
              </p>
            </div>
          )}
        </>
      )}
      {/* Campaign Branching Choice Modal (M12, M19, M25, M32) */}
      {campaignChoice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="campaign-choice-title"
          data-testid="campaign-choice-modal"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#120f0d]/88 px-4 py-4 pointer-events-auto"
        >
          <div className="w-full max-w-md rounded-[3px] bg-[#1a1614] border-2 border-[#f5b841]/80 shadow-[0_16px_44px_rgba(0,0,0,0.75)] p-5 text-[#fff7ea]">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f5b841]">
              {campaignChoice.missionTitle} · Decisão
            </p>
            <h2
              id="campaign-choice-title"
              className="mt-1 font-display font-extrabold text-2xl tracking-wide uppercase text-[#fff7ea] leading-tight"
            >
              {campaignChoice.title}
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[#e6dac6] leading-snug">
              {campaignChoice.prompt}
            </p>
            <div className="mt-4 flex flex-col gap-2.5">
              {campaignChoice.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectCampaignChoice?.(campaignChoice.missionId, opt.id)}
                  className="w-full text-left rounded-[3px] bg-[#26201c] hover:bg-[#352c26] border border-[#f5b841]/45 hover:border-[#f5b841] px-3.5 py-2.5 cursor-pointer"
                >
                  <p className="text-sm font-bold text-[#fff7ea]">{opt.label}</p>
                  <p className="mt-0.5 text-[11px] text-[#f5b841]">{opt.hint}</p>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onDismissCampaignChoice?.()}
              className="mt-3 w-full py-1.5 text-[11px] font-semibold text-[#c7bca8] hover:text-[#fff7ea] bg-[#211c19] border border-[#f5e7cf]/20 rounded-[2px] cursor-pointer"
            >
              Decidir depois (Esc)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
