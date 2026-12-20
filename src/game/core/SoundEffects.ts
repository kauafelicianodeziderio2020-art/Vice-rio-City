import type { SurfaceType } from './types';

export type AmbientBiome = 'beach' | 'city' | 'forest' | 'rural' | 'interior';

/**
 * Lightweight, zero-dependency procedural Web Audio feedback:
 * surface-tinted footsteps, stereo-panned distance-attenuated horns/gunshots/sirens,
 * speed-scaled vehicle engine hum, collision thuds, collectible chime, subtle
 * biome ambient bed, and toggleable gentle procedural ambient synth music.
 */
export class SoundEffects {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private musicEnabled = false;
  private lastHornAt = 0;

  // Continuous vehicle engine nodes
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Continuous biome ambient bed nodes
  private ambSource: AudioBufferSourceNode | null = null;
  private ambFilter: BiquadFilterNode | null = null;
  private ambGain: GainNode | null = null;

  // Gentle procedural chill synth music scheduler
  private musicTimer = 0;
  private musicStep = 0;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      try {
        this.ctx = new AudioCtor();
        this.noiseBuffer = this.createNoiseBuffer(this.ctx, 1.5);
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.silenceContinuous();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) this.silenceContinuous();
    return this.muted;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (!enabled) this.musicTimer = 0;
  }

  public toggleMusic(): boolean {
    this.musicEnabled = !this.musicEnabled;
    if (!this.musicEnabled) this.musicTimer = 0;
    return this.musicEnabled;
  }

  public silenceContinuous(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.engineGain) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.04);
    }
    if (this.ambGain) {
      this.ambGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }
  }

  private connectOutput(node: AudioNode, pan = 0): void {
    if (!this.ctx) return;
    const clampedPan = pan < -1 ? -1 : pan > 1 ? 1 : pan;
    if (Math.abs(clampedPan) > 0.04 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(clampedPan, this.ctx.currentTime);
      node.connect(panner);
      panner.connect(this.ctx.destination);
    } else {
      node.connect(this.ctx.destination);
    }
  }

  public updateVehicleEngine(driving: boolean, speedMps: number, active: boolean, isMoto = false): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.muted || !driving || !active) {
      if (this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0.0001, now, 0.06);
      }
      return;
    }

    if (!this.engineGain) {
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      oscA.type = 'sawtooth';
      oscB.type = 'triangle';
      filter.type = 'lowpass';
      filter.Q.value = 1.6;
      gain.gain.value = 0.0001;
      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      oscA.start(now);
      oscB.start(now);
      this.engineOscA = oscA;
      this.engineOscB = oscB;
      this.engineFilter = filter;
      this.engineGain = gain;
    }

    const speed = Math.min(34, Math.max(0, Math.abs(speedMps)));
    const ratio = speed / 28;
    const gearMod = (speed % 8.5) / 8.5;
    const baseHz = isMoto ? 82 + ratio * 155 + gearMod * 26 : 48 + ratio * 98 + gearMod * 18;
    this.engineOscA!.frequency.setTargetAtTime(baseHz, now, 0.06);
    this.engineOscB!.frequency.setTargetAtTime(baseHz * (isMoto ? 1.5 : 0.5), now, 0.06);
    this.engineFilter!.frequency.setTargetAtTime((isMoto ? 340 : 210) + ratio * 460, now, 0.08);
    this.engineGain.gain.setTargetAtTime(0.014 + Math.min(1, ratio) * 0.022, now, 0.08);
  }

  public updateAmbient(dt: number, biome: AmbientBiome, nightFactor: number, active: boolean): void {
    if (!this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.muted || !active) {
      if (this.ambGain) this.ambGain.gain.setTargetAtTime(0.0001, now, 0.12);
      return;
    }

    if (!this.ambGain) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 0.7;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.0001;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      this.ambSource = src;
      this.ambFilter = filter;
      this.ambGain = gain;
    }

    let freq = 320;
    let targetGain = 0.009;
    if (biome === 'beach') {
      freq = 440 + Math.sin(now * 0.45) * 140;
      targetGain = 0.014;
    } else if (biome === 'forest' || biome === 'rural') {
      freq = nightFactor > 0.5 ? 1850 : 680;
      targetGain = nightFactor > 0.5 ? 0.006 : 0.008;
    } else if (biome === 'interior') {
      freq = 200;
      targetGain = 0.004;
    } else {
      freq = nightFactor > 0.5 ? 240 : 360;
      targetGain = nightFactor > 0.5 ? 0.006 : 0.009;
    }
    this.ambFilter!.frequency.setTargetAtTime(freq, now, 0.35);
    this.ambGain.gain.setTargetAtTime(targetGain, now, 0.35);

    if (this.musicEnabled && dt > 0) {
      this.musicTimer -= dt;
      if (this.musicTimer <= 0) {
        this.musicTimer = 2.8;
        this.playAmbientChord(this.musicStep, nightFactor);
        this.musicStep = (this.musicStep + 1) % 4;
      }
    }
  }

  private playAmbientChord(step: number, nightFactor: number): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    // Warm tropical maj7 / min7 bossa progression (Fmaj7 - Em7 - Dm7 - Cmaj7)
    const chords = [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94],
    ];
    const chord = chords[step % chords.length];
    const now = this.ctx.currentTime;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(nightFactor > 0.5 ? 620 : 920, now);
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.016, now + 0.55);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 2.75);
    filter.connect(master);
    master.connect(this.ctx.destination);
    for (let i = 0; i < chord.length; i += 1) {
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(chord[i], now + i * 0.06);
      osc.connect(filter);
      osc.start(now + i * 0.06);
      osc.stop(now + 2.8);
    }
  }

  public playCollectible(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [659.25, 880.0, 1174.66, 1567.98];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.08, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    }
  }

  public playCollision(intensity = 0.6, pan = 0): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const lvl = Math.min(1, Math.max(0.15, intensity));
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110 + lvl * 45, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11 * lvl, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    this.connectOutput(gain, pan);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playFootstep(surface: SurfaceType, running: boolean): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq =
      surface === 'sand'
        ? 950
        : surface === 'asphalt'
          ? 520
          : surface === 'cobble'
            ? 780
            : surface === 'concrete'
              ? 460
              : surface === 'boardwalk'
                ? 680
                : 600;
    filter.frequency.setValueAtTime(baseFreq * jitter, now);
    filter.Q.setValueAtTime(surface === 'sand' ? 0.9 : 2.2, now);

    const gain = this.ctx.createGain();
    const peak = (running ? 0.062 : 0.036) * (surface === 'sand' ? 1.15 : 1.0);
    const dur = surface === 'sand' ? 0.075 : 0.048;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.01);
  }

  public playHop(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.09);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.055, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** Synthesized dual-tone car horn attenuated by listener distance & stereo pan. */
  public playCarHorn(distanceMeters: number, pitchScale = 1, pan = 0): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (distanceMeters > 48) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHornAt < 0.55) return;
    this.lastHornAt = now;

    const atten = Math.max(0.08, 1 - distanceMeters / 48);
    const peak = 0.048 * atten * atten;
    const dur = 0.24 + Math.random() * 0.12;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400 * atten + 500, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.02);
    gain.gain.setValueAtTime(peak * 0.92, now + dur - 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const freqs = [392 * pitchScale, 494 * pitchScale];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    filter.connect(gain);
    this.connectOutput(gain, pan);
  }

  public playUiClick(pitch = 520): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.28, now + 0.055);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playGunshot(kind: 'pistol' | 'smg' | 'shotgun', distanceMeters = 0, pan = 0): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    if (distanceMeters > 70) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.06, 1 - distanceMeters / 70);
    const jitter = 0.94 + Math.random() * 0.12;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = kind === 'shotgun' ? 'lowpass' : 'bandpass';
    filter.frequency.setValueAtTime(
      (kind === 'shotgun' ? 880 : kind === 'smg' ? 1450 : 1120) * jitter,
      now,
    );
    filter.Q.setValueAtTime(kind === 'shotgun' ? 0.7 : 1.15, now);

    const dur = kind === 'shotgun' ? 0.22 : kind === 'smg' ? 0.085 : 0.13;
    const peak = (kind === 'shotgun' ? 0.22 : kind === 'smg' ? 0.11 : 0.15) * atten;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    this.connectOutput(gain, pan);
    src.start(now);
    src.stop(now + dur + 0.02);

    // Punchy low body thump
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'triangle';
    const f0 = kind === 'shotgun' ? 155 : kind === 'smg' ? 230 : 195;
    osc.frequency.setValueAtTime(f0 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + dur * 0.85);
    oGain.gain.setValueAtTime(0.0001, now);
    oGain.gain.exponentialRampToValueAtTime(peak * 0.72, now + 0.004);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.9);
    osc.connect(oGain);
    this.connectOutput(oGain, pan);
    osc.start(now);
    osc.stop(now + dur);
  }

  public playReload(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const clicks = [
      { t: 0, f: 420 },
      { t: 0.16, f: 680 },
    ];
    for (const c of clicks) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(c.f, now + c.t);
      osc.frequency.exponentialRampToValueAtTime(c.f * 0.65, now + c.t + 0.035);
      gain.gain.setValueAtTime(0.0001, now + c.t);
      gain.gain.exponentialRampToValueAtTime(0.035, now + c.t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + c.t + 0.045);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + c.t);
      osc.stop(now + c.t + 0.05);
    }
  }

  public playHitImpact(heavy = false): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 120 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.08);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(heavy ? 0.11 : 0.065, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playDoorSlam(opening = false): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 180 : 125, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 92 : 46, now + 0.11);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playPoliceSirenPulse(distanceMeters: number, pan = 0): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (distanceMeters > 72) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.04, 1 - distanceMeters / 72);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(980, now);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(1060, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.56);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.028 * atten, now + 0.06);
    gain.gain.setValueAtTime(0.028 * atten, now + 0.48);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
    osc.connect(filter);
    filter.connect(gain);
    this.connectOutput(gain, pan);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  public playMissionChime(victory = true): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = victory ? [523.25, 659.25, 783.99, 1046.5] : [392, 493.88, 587.33];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const t = now + idx * 0.095;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.075, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }


  public dispose(): void {
    try {
      this.engineOscA?.stop();
      this.engineOscB?.stop();
      this.ambSource?.stop();
    } catch {
      // Already stopped
    }
    this.engineOscA = null;
    this.engineOscB = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.ambSource = null;
    this.ambFilter = null;
    this.ambGain = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.noiseBuffer = null;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec = 0.15): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }
}
