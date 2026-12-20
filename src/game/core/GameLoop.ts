export interface LoopCallbacks {
  onFixedStep: (fixedDt: number) => void;
  onRender: (frameDt: number, elapsed: number) => void;
  onFrameSample?: (fps: number, frameMs: number) => void;
}

const FIXED_STEP = 1 / 60;
const MAX_FRAME_DT = 0.14; // Keeps software-WebGL movement responsive without tunneling
const MAX_SUBSTEPS = 8;

/**
 * Frame-rate independent simulation loop with fixed-timestep accumulation.
 * Uses `requestAnimationFrame` on hardware GPUs and `afterDraw` fence pacing
 * on software WebGL so headless/CPU browsers never starve the main thread.
 */
export class GameLoop {
  private readonly isSoftwareGl: boolean;
  private readonly scheduleAfterDraw: (cb: () => void) => number;
  private readonly callbacks: LoopCallbacks;

  private running = false;
  private rafId = 0;
  private timerId = 0;
  private lastTimeMs = 0;
  private accumulator = 0;
  private elapsed = 0;
  private sampleFrames = 0;
  private sampleAccumMs = 0;
  private smoothedFrameMs = 16.6;

  constructor(
    isSoftwareGl: boolean,
    scheduleAfterDraw: (cb: () => void) => number,
    callbacks: LoopCallbacks,
  ) {
    this.isSoftwareGl = isSoftwareGl;
    this.scheduleAfterDraw = scheduleAfterDraw;
    this.callbacks = callbacks;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimeMs = performance.now();
    this.accumulator = 0;
    this.scheduleNext(true);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.timerId) {
      window.clearTimeout(this.timerId);
      this.timerId = 0;
    }
  }

  private scheduleNext(immediate = false): void {
    if (!this.running) return;
    if (this.isSoftwareGl && !immediate) {
      this.timerId = this.scheduleAfterDraw(this.tick);
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private readonly tick = (): void => {
    if (!this.running) return;
    this.rafId = 0;
    this.timerId = 0;

    const now = performance.now();
    const rawMs = Math.max(0.1, now - this.lastTimeMs);
    this.lastTimeMs = now;

    const frameDt = Math.min(rawMs / 1000, MAX_FRAME_DT);
    this.elapsed += frameDt;
    this.accumulator += frameDt;

    let steps = 0;
    while (this.accumulator >= FIXED_STEP && steps < MAX_SUBSTEPS) {
      this.callbacks.onFixedStep(FIXED_STEP);
      this.accumulator -= FIXED_STEP;
      steps++;
    }
    if (steps === MAX_SUBSTEPS) {
      this.accumulator = 0;
    }

    const renderStart = performance.now();
    this.callbacks.onRender(frameDt, this.elapsed);
    const workMs = performance.now() - renderStart;

    this.smoothedFrameMs = this.smoothedFrameMs * 0.88 + workMs * 0.12;
    this.sampleFrames++;
    this.sampleAccumMs += rawMs;
    if (this.sampleAccumMs >= 450 && this.callbacks.onFrameSample) {
      const fps = Math.round((this.sampleFrames * 1000) / this.sampleAccumMs);
      this.callbacks.onFrameSample(fps, Math.round(this.smoothedFrameMs * 10) / 10);
      this.sampleFrames = 0;
      this.sampleAccumMs = 0;
    }

    this.scheduleNext(false);
  };
}
