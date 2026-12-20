import { useEffect, useRef, useState } from 'react';
import {
  CarFront,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Hand,
  Megaphone,
  RotateCw,
  Volume2,
} from 'lucide-react';
import { WEAPON_ORDER } from '../combat/CombatLogic';
import { computeAnalogStickVector } from '../core/device';
import type { WeaponId } from '../core/types';

export type VirtualAction =
  | 'jump'
  | 'handbrake'
  | 'horn'
  | 'vehicleEnter'
  | 'interact'
  | 'reload'
  | 'cycleCamera';

interface MobileControlsProps {
  isDriving: boolean;
  armed: boolean;
  weaponId: WeaponId;
  ammoLabel?: string | null;
  hasPrompt: boolean;
  aiming: boolean;
  onMove: (x: number, z: number) => void;
  onSprint: (active: boolean) => void;
  onAimChange: (active: boolean) => void;
  onFire: (active: boolean) => void;
  onHeld: (code: string, held: boolean) => void;
  onAction: (action: VirtualAction) => void;
  onOrbit: (dx: number, dy: number) => void;
  onEquipWeapon: (id: WeaponId) => void;
}

const STICK_RADIUS = 44;

const WEAPON_SHORT_MOBILE: Record<WeaponId, string> = {
  unarmed: 'Mão',
  pistol: '9mm',
  smg: 'SMG',
  shotgun: '12',
};

/**
 * Multi-touch mobile overlay with radial analog joystick (on-foot),
 * steering pedals (driving), right-side camera swipe look zone, and
 * context-aware action buttons matching the desktop controls.
 */
export function MobileControls({
  isDriving,
  armed,
  weaponId,
  ammoLabel,
  hasPrompt,
  aiming,
  onMove,
  onSprint,
  onAimChange,
  onFire,
  onHeld,
  onAction,
  onOrbit,
  onEquipWeapon,
}: MobileControlsProps) {
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const stickCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookPointerIdRef = useRef<number | null>(null);
  const lookLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const [sprintLocked, setSprintLocked] = useState(false);

  // Release held virtual states cleanly when switching between driving/on-foot or unmounting
  useEffect(() => {
    onMove(0, 0);
    onFire(false);
    onSprint(false);
    onHeld('KeyW', false);
    onHeld('KeyS', false);
    onHeld('KeyA', false);
    onHeld('KeyD', false);
    onHeld('Space', false);
    setSprintLocked(false);
    setKnob({ x: 0, y: 0, active: false });
    stickPointerIdRef.current = null;
    if (isDriving) {
      onAimChange(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDriving]);

  useEffect(() => {
    return () => {
      onMove(0, 0);
      onFire(false);
      onSprint(false);
      onAimChange(false);
      onHeld('KeyW', false);
      onHeld('KeyS', false);
      onHeld('KeyA', false);
      onHeld('KeyD', false);
      onHeld('Space', false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateStickFromPoint = (clientX: number, clientY: number) => {
    const dx = clientX - stickCenterRef.current.x;
    const dy = clientY - stickCenterRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(STICK_RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    setKnob({
      x: dist > 0.001 ? Math.cos(angle) * clampedDist : 0,
      y: dist > 0.001 ? Math.sin(angle) * clampedDist : 0,
      active: true,
    });
    const vec = computeAnalogStickVector(dx, dy, STICK_RADIUS, 0.14);
    onMove(vec.x, vec.z);
  };

  const resetStick = () => {
    stickPointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0);
  };

  const bindHoldKey = (code: string) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      onHeld(code, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      onHeld(code, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      onHeld(code, false);
    },
  });

  return (
    <div
      data-testid="mobile-controls"
      className="fixed inset-0 z-20 pointer-events-none select-none touch-none"
    >
      {/* Right-side invisible camera swipe pad (sits behind buttons) */}
      <div
        data-testid="mobile-camera-pad"
        aria-hidden="true"
        className="absolute top-12 right-0 bottom-0 left-[38%] pointer-events-auto touch-none"
        onPointerDown={(e) => {
          if (lookPointerIdRef.current !== null) return;
          lookPointerIdRef.current = e.pointerId;
          lookLastRef.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.pointerId !== lookPointerIdRef.current) return;
          const dx = e.clientX - lookLastRef.current.x;
          const dy = e.clientY - lookLastRef.current.y;
          lookLastRef.current = { x: e.clientX, y: e.clientY };
          onOrbit(dx * 1.18, dy * 1.05);
        }}
        onPointerUp={(e) => {
          if (e.pointerId === lookPointerIdRef.current) {
            lookPointerIdRef.current = null;
          }
        }}
        onPointerCancel={(e) => {
          if (e.pointerId === lookPointerIdRef.current) {
            lookPointerIdRef.current = null;
          }
        }}
      />

      {/* LEFT SIDE: Analog joystick (on-foot) OR steering pedals (driving) */}
      {!isDriving ? (
        <div
          className="absolute left-4 bottom-4 flex flex-col items-center gap-2 pointer-events-none"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)', paddingLeft: 'env(safe-area-inset-left, 0px)' }}
        >
          {/* Toggle / Hold sprint button above analog */}
          <button
            type="button"
            aria-label="Correr"
            aria-pressed={sprintLocked}
            data-testid="mobile-sprint-btn"
            onPointerDown={(e) => {
              e.stopPropagation();
              const next = !sprintLocked;
              setSprintLocked(next);
              onSprint(next);
            }}
            className={`pointer-events-auto px-3 py-1 rounded-full border text-[10px] font-bold uppercase tracking-wider shadow-[0_3px_10px_rgba(0,0,0,0.45)] touch-none ${
              sprintLocked
                ? 'bg-[#f5b841] text-[#171310] border-[#171310]'
                : 'bg-[#171412]/72 text-[#fff7ea] border-[#f5e7cf]/35'
            }`}
          >
            {sprintLocked ? 'Correndo' : 'Correr'}
          </button>

          {/* Analog joystick base */}
          <div
            ref={stickBaseRef}
            data-testid="mobile-joystick"
            role="presentation"
            className="pointer-events-auto relative w-[100px] h-[100px] min-[520px]:w-[112px] min-[520px]:h-[112px] rounded-full bg-[#14110f]/48 border-2 border-[#f5e7cf]/40 shadow-[inset_0_0_18px_rgba(0,0,0,0.45)] flex items-center justify-center touch-none"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (stickPointerIdRef.current !== null) return;
              const rect = e.currentTarget.getBoundingClientRect();
              stickPointerIdRef.current = e.pointerId;
              stickCenterRef.current = {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              };
              e.currentTarget.setPointerCapture?.(e.pointerId);
              updateStickFromPoint(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (e.pointerId !== stickPointerIdRef.current) return;
              e.stopPropagation();
              updateStickFromPoint(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (e.pointerId !== stickPointerIdRef.current) return;
              e.stopPropagation();
              resetStick();
            }}
            onPointerCancel={(e) => {
              if (e.pointerId !== stickPointerIdRef.current) return;
              e.stopPropagation();
              resetStick();
            }}
          >
            <span className="absolute top-2 w-1.5 h-1.5 rounded-full bg-[#f5e7cf]/35" />
            <span className="absolute bottom-2 w-1.5 h-1.5 rounded-full bg-[#f5e7cf]/35" />
            <span className="absolute left-2 w-1.5 h-1.5 rounded-full bg-[#f5e7cf]/35" />
            <span className="absolute right-2 w-1.5 h-1.5 rounded-full bg-[#f5e7cf]/35" />
            <div
              className={`w-[44px] h-[44px] rounded-full border-2 shadow-[0_4px_12px_rgba(0,0,0,0.55)] ${
                knob.active
                  ? 'bg-[#f5b841]/92 border-[#fff7ea]'
                  : 'bg-[#f5e7cf]/55 border-[#fff7ea]/70'
              }`}
              style={{
                transform: `translate(${knob.x}px, ${knob.y}px)`,
              }}
            />
          </div>
        </div>
      ) : (
        <div
          className="absolute left-4 bottom-5 flex items-center gap-2.5 pointer-events-none"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)', paddingLeft: 'env(safe-area-inset-left, 0px)' }}
        >
          <button
            type="button"
            aria-label="Virar à esquerda"
            data-testid="mobile-steer-left"
            className="pointer-events-auto w-14 h-14 rounded-full bg-[#171412]/72 active:bg-[#f5b841]/90 active:text-[#171310] border-2 border-[#f5e7cf]/40 text-[#fff7ea] flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.5)] touch-none"
            {...bindHoldKey('KeyA')}
          >
            <ChevronLeft className="w-7 h-7" />
          </button>
          <button
            type="button"
            aria-label="Virar à direita"
            data-testid="mobile-steer-right"
            className="pointer-events-auto w-14 h-14 rounded-full bg-[#171412]/72 active:bg-[#f5b841]/90 active:text-[#171310] border-2 border-[#f5e7cf]/40 text-[#fff7ea] flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.5)] touch-none"
            {...bindHoldKey('KeyD')}
          >
            <ChevronRight className="w-7 h-7" />
          </button>
        </div>
      )}

      {/* Weapon selector: under top-right buttons on narrow portrait (<520px), bottom-center on landscape */}
      {!isDriving && (
        <div
          data-testid="mobile-weapon-bar"
          className="absolute top-[46px] right-2 items-end min-[520px]:top-auto min-[520px]:right-auto min-[520px]:bottom-2 min-[520px]:left-1/2 min-[520px]:-translate-x-1/2 min-[520px]:items-center flex flex-col gap-1 pointer-events-none"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          {armed && ammoLabel && (
            <span className="px-1.5 py-0.5 rounded-[2px] bg-[#14110f]/80 text-[9px] font-mono font-bold text-[#f5b841] tabular-nums">
              {ammoLabel}
            </span>
          )}
          <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-[#14110f]/75 border border-[#f5e7cf]/25 p-0.5 shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
            {WEAPON_ORDER.map((id) => {
              const active = weaponId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onEquipWeapon(id);
                  }}
                  className={`px-2 py-1 text-[9px] font-bold rounded-full leading-none touch-none ${
                    active ? 'bg-[#f5b841] text-[#171310]' : 'text-[#e6dac6]'
                  }`}
                >
                  {WEAPON_SHORT_MOBILE[id]}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* RIGHT SIDE: Context-aware action buttons */}
      {!isDriving ? (
        <div
          className="absolute right-4 bottom-4 flex flex-col items-end gap-2 pointer-events-none"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)', paddingRight: 'env(safe-area-inset-right, 0px)' }}
        >
          {/* Upper utility row: Reload, Aim, Interact, Enter Vehicle */}
          <div className="flex items-center gap-2">
            {armed && (
              <>
                <button
                  type="button"
                  aria-label="Recarregar"
                  data-testid="mobile-reload-btn"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onAction('reload');
                  }}
                  className="pointer-events-auto w-10 h-10 rounded-full bg-[#171412]/74 border border-[#f5e7cf]/40 text-[#fff7ea] flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.45)] active:bg-[#f5b841] active:text-[#171310] touch-none"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Alternar mira"
                  aria-pressed={aiming}
                  data-testid="mobile-aim-btn"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onAimChange(!aiming);
                  }}
                  className={`pointer-events-auto w-11 h-11 rounded-full border-2 flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.45)] touch-none ${
                    aiming
                      ? 'bg-[#f5b841] text-[#171310] border-[#fff7ea]'
                      : 'bg-[#171412]/74 text-[#fff7ea] border-[#f5e7cf]/45'
                  }`}
                >
                  <Crosshair className="w-5 h-5" />
                </button>
              </>
            )}

            <button
              type="button"
              aria-label="Interagir"
              data-testid="mobile-interact-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                onAction('interact');
              }}
              className={`pointer-events-auto w-11 h-11 rounded-full border-2 flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.45)] touch-none ${
                hasPrompt
                  ? 'bg-[#f5b841] text-[#171310] border-[#fff7ea] animate-pulse'
                  : 'bg-[#171412]/70 text-[#e6dac6] border-[#f5e7cf]/35'
              }`}
            >
              <Hand className="w-5 h-5" />
            </button>

            <button
              type="button"
              aria-label="Entrar em veículo"
              data-testid="mobile-vehicle-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                onAction('vehicleEnter');
              }}
              className="pointer-events-auto w-11 h-11 rounded-full bg-[#171412]/74 active:bg-[#4ee6f5] active:text-[#14110f] border-2 border-[#f5e7cf]/40 text-[#fff7ea] flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.45)] touch-none"
            >
              <CarFront className="w-5 h-5" />
            </button>
          </div>

          {/* Primary row: Jump + Fire (when armed) */}
          <div className="flex items-end gap-2.5">
            <button
              type="button"
              aria-label="Pular"
              data-testid="mobile-jump-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                onAction('jump');
              }}
              className="pointer-events-auto w-12 h-12 rounded-full bg-[#171412]/76 active:bg-[#f5b841] active:text-[#171310] border-2 border-[#f5e7cf]/45 text-[#fff7ea] text-[10px] font-extrabold uppercase tracking-wide flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.5)] touch-none"
            >
              Pulo
            </button>
            {armed && (
              <button
                type="button"
                aria-label="Atirar"
                data-testid="mobile-fire-btn"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  onFire(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onFire(false);
                }}
                onPointerCancel={(e) => {
                  e.stopPropagation();
                  onFire(false);
                }}
                className="pointer-events-auto w-16 h-16 rounded-full bg-[#e64b3c]/88 active:bg-[#ff6654] border-2 border-[#fff7ea]/80 text-[#fff7ea] text-[11px] font-display font-extrabold uppercase tracking-wider flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.55)] touch-none"
              >
                Atirar
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          className="absolute right-4 bottom-4 flex flex-col items-end gap-2 pointer-events-none"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)', paddingRight: 'env(safe-area-inset-right, 0px)' }}
        >
          {/* Upper driving utility row: Horn, Handbrake, Exit */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Buzina"
              data-testid="mobile-horn-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                onAction('horn');
              }}
              className="pointer-events-auto w-10 h-10 rounded-full bg-[#171412]/74 active:bg-[#f5b841] active:text-[#171310] border border-[#f5e7cf]/40 text-[#fff7ea] flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.45)] touch-none"
            >
              {hasPrompt ? <Megaphone className="w-4 h-4 text-[#f5b841]" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-label="Freio de mão"
              data-testid="mobile-drift-btn"
              className="pointer-events-auto px-3 h-10 rounded-full bg-[#171412]/76 active:bg-[#f5b841] active:text-[#171310] border border-[#f5e7cf]/45 text-[#fff7ea] text-[10px] font-bold uppercase tracking-wide flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.45)] touch-none"
              {...bindHoldKey('Space')}
            >
              Drift
            </button>
            <button
              type="button"
              aria-label="Sair do veículo"
              data-testid="mobile-exit-vehicle-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                onAction('vehicleEnter');
              }}
              className="pointer-events-auto px-3 h-10 rounded-full bg-[#c93b2b]/88 active:bg-[#e64b3c] border-2 border-[#fff7ea]/65 text-[#fff7ea] text-[10px] font-bold uppercase tracking-wide flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.45)] touch-none"
            >
              Sair
            </button>
          </div>

          {/* Pedals: Reverse / Brake + Accelerate */}
          <div className="flex items-end gap-2.5">
            <button
              type="button"
              aria-label="Frear ou dar ré"
              data-testid="mobile-brake-btn"
              className="pointer-events-auto w-13 h-13 rounded-full bg-[#c93b2b]/75 active:bg-[#e64b3c] border-2 border-[#fff7ea]/55 text-[#fff7ea] text-[11px] font-extrabold uppercase flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.5)] touch-none"
              {...bindHoldKey('KeyS')}
            >
              Ré
            </button>
            <button
              type="button"
              aria-label="Acelerar"
              data-testid="mobile-accel-btn"
              className="pointer-events-auto w-16 h-16 rounded-full bg-[#2ecc71]/82 active:bg-[#49e389] border-2 border-[#fff7ea]/75 text-[#0f2116] text-[11px] font-display font-extrabold uppercase tracking-wider flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.55)] touch-none"
              {...bindHoldKey('KeyW')}
            >
              Acel.
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
