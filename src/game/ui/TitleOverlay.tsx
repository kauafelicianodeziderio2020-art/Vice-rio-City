import { Play } from 'lucide-react';
import { BrandLockup } from './BrandLockup';

interface TitleOverlayProps {
  onStart: () => void;
  onReplayIntro: () => void;
}

/**
 * Title screen layered over the live sunlit Copabacana camera tour.
 * Left-third composition preserves the bright center-right 3D vista with
 * moving traffic, pedestrians, and Caio standing unobstructed on the calçadão.
 */
export function TitleOverlay({ onStart, onReplayIntro }: TitleOverlayProps) {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* Directional warm-basalt scrim solely behind the left-third lockup */}
      <div className="title-scrim fixed inset-0 pointer-events-none" aria-hidden="true" />

      <div className="relative z-10 flex-1 flex items-center px-6 sm:px-14 lg:px-20 pb-16 sm:pb-24">
        <div className="flex flex-col items-start max-w-lg pointer-events-auto">
          <BrandLockup className="w-[280px] sm:w-[420px] h-auto" />

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="px-10 py-3.5 bg-[#f5b841] hover:bg-[#ffca5c] active:translate-y-[2px] text-[#171310] font-display font-extrabold text-2xl tracking-[0.12em] uppercase rounded-[3px] border-2 border-[#171310] shadow-[0_4px_0_#171310] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#fff7ea]"
            >
              Jogar
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onReplayIntro();
              }}
              className="inline-flex items-center gap-2 px-4 py-3.5 bg-[#14100d]/90 hover:bg-[#2a2420] text-[#fff4e2] text-sm font-semibold tracking-wide rounded-[3px] border border-[#f5e7cf]/36 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f5b841]"
            >
              <Play className="w-3.5 h-3.5 text-[#f5b841]" />
              Ver introdução
            </button>
          </div>
        </div>
      </div>

      {/* Single flat, borderless control hint line in the bottom safe margin */}
      <div className="bottom-hint-scrim relative z-10 px-6 sm:px-14 lg:px-20 pb-5 pt-8">
        <p className="text-xs sm:text-sm text-[#fff4e2]/92 tracking-wide hud-text-shadow">
          WASD Mover · Mouse Girar câmera · C Distância · Shift Correr · E Interagir · Esc Pausa
        </p>
      </div>
    </div>
  );
}
