import type { IntroShotView } from '../core/types';
import { BrandLockup } from './BrandLockup';

interface IntroOverlayProps {
  shot: IntroShotView;
  onSkip: () => void;
}

/**
 * Lightweight cinema-letterbox overlay layered over the live real-time 3D
 * opening sequence (no external video files, no backdrop-blur).
 */
export function IntroOverlay({ shot, onSkip }: IntroOverlayProps) {
  return (
    <div
      className="fixed inset-0 z-25 pointer-events-none flex flex-col justify-between"
      data-testid="intro-overlay"
      aria-live="polite"
    >
      {/* Smooth warm-basalt dissolve between live 3D camera shots */}
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-[#14110f] pointer-events-none transition-opacity duration-100"
        style={{ opacity: shot.fadeOpacity }}
      />

      {/* Top cinema letterbox bar */}
      <div className="relative z-10 h-11 sm:h-14 bg-[#120f0d] border-b border-[#f5e7cf]/12 flex items-center justify-between px-5 sm:px-10">
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#d5cbb9] tabular-nums">
          {shot.index + 1} / {shot.total}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onSkip();
          }}
          className="pointer-events-auto px-3.5 py-1.5 rounded-[3px] bg-[#241f1c] hover:bg-[#342d28] border border-[#f5e7cf]/28 text-xs font-semibold uppercase tracking-widest text-[#fff7ea] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5b841]"
        >
          Pular intro
        </button>
      </div>

      {/* Center-left title reveal on final shot */}
      <div className="relative z-10 flex-1 flex items-center px-6 sm:px-14 lg:px-20">
        {shot.showTitle && (
          <div className="intro-title-reveal">
            <BrandLockup className="w-[270px] sm:w-[400px] h-auto" />
          </div>
        )}
      </div>

      {/* Bottom cinema letterbox bar with kicker, caption & progress hairline */}
      <div className="relative z-10 bg-[#120f0d] border-t border-[#f5e7cf]/12 px-6 sm:px-14 lg:px-20 py-4 sm:py-5">
        <div className="max-w-2xl">
          <p className="font-display font-bold text-sm sm:text-base uppercase tracking-[0.2em] text-[#f5b841]">
            {shot.kicker}
          </p>
          <p className="mt-0.5 text-sm sm:text-base text-[#fff7ea]/95 leading-snug">
            {shot.caption}
          </p>
        </div>
        <div className="mt-3 w-full h-0.5 bg-[#2d2723] overflow-hidden">
          <div
            className="h-full bg-[#f5b841] origin-left transition-transform duration-150"
            style={{ transform: `scaleX(${Math.max(0.02, Math.min(1, shot.progress))})` }}
          />
        </div>
      </div>
    </div>
  );
}
