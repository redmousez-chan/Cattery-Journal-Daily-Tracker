/**
 * Web Audio API Ambient Sound Engine for Focus Timer.
 * Synthesizes three gentle, loop-free procedural ambient beds without external MP3s:
 *  - 'rain'  : Paul Kellet pink noise -> soft 800Hz lowpass filter
 *  - 'purr'  : Warm 26.5Hz + 53Hz cat purr fundamental modulated by 0.4Hz breathing LFO
 *  - 'brown' : Smooth integrated brown noise -> warm 480Hz lowpass filter
 *
 * Mobile-safe: AudioContext is lazily created & resumed strictly inside user-gesture calls.
 */

export type FocusAmbientSoundId = 'off' | 'rain' | 'purr' | 'brown';

const FADE_DURATION_SEC = 0.5;

class FocusAmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeSources: AudioScheduledSourceNode[] = [];
  private currentSound: FocusAmbientSoundId = 'off';
  private volume = 0.55; // 0..1
  private isPlaying = false;
  private stopTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.ctx.onstatechange = () => {
        if (this.isPlaying && this.ctx && this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {
            // Ignore resume rejection if browser restricts background resume
          });
        }
      };
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Ignore autoplay rejection outside user gesture
      });
    }
    return this.ctx;
  }

  private updateMediaSession(sound: FocusAmbientSoundId, playing: boolean): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const ms = navigator.mediaSession;
      if (!playing || sound === 'off') {
        ms.playbackState = 'none';
        return;
      }
      if (typeof MediaMetadata !== 'undefined') {
        const titleMap: Record<Exclude<FocusAmbientSoundId, 'off'>, string> = {
          rain: 'Focus Ambient · Soft Rain',
          purr: 'Focus Ambient · Cat Purr',
          brown: 'Focus Ambient · Warm Noise',
        };
        ms.metadata = new MediaMetadata({
          title: titleMap[sound],
          artist: 'Cattery Journal',
        });
      }
      ms.playbackState = 'playing';
    } catch {
      // Ignore MediaSession errors on unsupported browsers
    }
  }

  /** Re-resumes AudioContext if the OS momentarily suspended it while active. */
  public ensureResumed(): void {
    if (!this.isPlaying || !this.ctx) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Ignore resume errors
      });
    }
  }

  private clearStopTimer(): void {
    if (this.stopTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
  }

  private teardownActiveGraph(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // Already stopped
      }
      try {
        src.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    for (const node of this.activeNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.activeSources = [];
    this.activeNodes = [];
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // Ignore
      }
      this.masterGain = null;
    }
  }

  /** Creates a seamlessly looped Pink Noise AudioBuffer (~4 seconds). */
  private createPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const durationSec = 4;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const output = buffer.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;

      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
        b6 = white * 0.115926;
      }

      // Smooth crossfade seam over last 2048 samples so looping has zero click
      const fadeSamples = Math.min(2048, Math.floor(length / 8));
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        output[length - fadeSamples + i] =
          output[length - fadeSamples + i] * (1 - t) + output[i] * t;
      }
    }
    return buffer;
  }

  /** Creates a seamlessly looped Brown Noise AudioBuffer (~4 seconds). */
  private createBrownNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const durationSec = 4;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const output = buffer.getChannelData(ch);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        output[i] = lastOut * 2.4;
      }

      const fadeSamples = Math.min(2048, Math.floor(length / 8));
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        output[length - fadeSamples + i] =
          output[length - fadeSamples + i] * (1 - t) + output[i] * t;
      }
    }
    return buffer;
  }

  private buildSoundGraph(ctx: AudioContext, sound: Exclude<FocusAmbientSoundId, 'off'>): GainNode {
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.connect(ctx.destination);
    this.masterGain = master;

    if (sound === 'rain') {
      const source = ctx.createBufferSource();
      source.buffer = this.createPinkNoiseBuffer(ctx);
      source.loop = true;

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.setValueAtTime(110, ctx.currentTime);
      highpass.Q.setValueAtTime(0.6, ctx.currentTime);

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(800, ctx.currentTime);
      lowpass.Q.setValueAtTime(0.7, ctx.currentTime);

      // Gentle rain shimmer LFO (very subtle natural rainfall swell)
      const swellGain = ctx.createGain();
      swellGain.gain.setValueAtTime(0.88, ctx.currentTime);

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.18, ctx.currentTime);

      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(0.08, ctx.currentTime);

      lfo.connect(lfoDepth);
      lfoDepth.connect(swellGain.gain);

      source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(swellGain);
      swellGain.connect(master);

      source.start();
      lfo.start();

      this.activeSources.push(source, lfo);
      this.activeNodes.push(highpass, lowpass, swellGain, lfoDepth);
      return master;
    }

    if (sound === 'purr') {
      // Rich cat purr stack: 27Hz sub-rumble + 54Hz / 81Hz / 108Hz chest-resonance harmonics
      // so the purr is warm and clearly audible on both phone speakers and headphones.
      const oscSub = ctx.createOscillator();
      oscSub.type = 'triangle';
      oscSub.frequency.setValueAtTime(27, ctx.currentTime);

      const oscMid1 = ctx.createOscillator();
      oscMid1.type = 'sawtooth';
      oscMid1.frequency.setValueAtTime(54, ctx.currentTime);

      const oscMid2 = ctx.createOscillator();
      oscMid2.type = 'triangle';
      oscMid2.frequency.setValueAtTime(81, ctx.currentTime);

      const oscChest = ctx.createOscillator();
      oscChest.type = 'sine';
      oscChest.frequency.setValueAtTime(108, ctx.currentTime);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.85, ctx.currentTime);

      const mid1Gain = ctx.createGain();
      mid1Gain.gain.setValueAtTime(0.55, ctx.currentTime);

      const mid2Gain = ctx.createGain();
      mid2Gain.gain.setValueAtTime(0.36, ctx.currentTime);

      const chestGain = ctx.createGain();
      chestGain.gain.setValueAtTime(0.24, ctx.currentTime);

      // Tactile warm breath texture using filtered pink noise
      const breathSrc = ctx.createBufferSource();
      breathSrc.buffer = this.createPinkNoiseBuffer(ctx);
      breathSrc.loop = true;

      const breathBand = ctx.createBiquadFilter();
      breathBand.type = 'bandpass';
      breathBand.frequency.setValueAtTime(220, ctx.currentTime);
      breathBand.Q.setValueAtTime(1.1, ctx.currentTime);

      const breathGain = ctx.createGain();
      breathGain.gain.setValueAtTime(0.55, ctx.currentTime);

      // Warm lowpass filter shaping the cat purr rumble without harshness
      const purrFilter = ctx.createBiquadFilter();
      purrFilter.type = 'lowpass';
      purrFilter.frequency.setValueAtTime(260, ctx.currentTime);
      purrFilter.Q.setValueAtTime(1.2, ctx.currentTime);

      // 0.4Hz LFO breathing envelope (~2.5s calm cat breathing cycle)
      const envGain = ctx.createGain();
      envGain.gain.setValueAtTime(0.72, ctx.currentTime);

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.4, ctx.currentTime);

      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(0.42, ctx.currentTime);

      lfo.connect(lfoDepth);
      lfoDepth.connect(envGain.gain);

      // Dedicated 3.5x makeup gain + soft dynamics compressor to prevent clipping
      const purrBoost = ctx.createGain();
      purrBoost.gain.setValueAtTime(3.6, ctx.currentTime);

      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.setValueAtTime(-6, ctx.currentTime);
      limiter.knee.setValueAtTime(12, ctx.currentTime);
      limiter.ratio.setValueAtTime(6, ctx.currentTime);
      limiter.attack.setValueAtTime(0.01, ctx.currentTime);
      limiter.release.setValueAtTime(0.15, ctx.currentTime);

      oscSub.connect(subGain);
      oscMid1.connect(mid1Gain);
      oscMid2.connect(mid2Gain);
      oscChest.connect(chestGain);
      breathSrc.connect(breathBand);
      breathBand.connect(breathGain);

      subGain.connect(purrFilter);
      mid1Gain.connect(purrFilter);
      mid2Gain.connect(purrFilter);
      chestGain.connect(purrFilter);
      breathGain.connect(purrFilter);

      purrFilter.connect(envGain);
      envGain.connect(purrBoost);
      purrBoost.connect(limiter);
      limiter.connect(master);

      oscSub.start();
      oscMid1.start();
      oscMid2.start();
      oscChest.start();
      breathSrc.start();
      lfo.start();

      this.activeSources.push(oscSub, oscMid1, oscMid2, oscChest, breathSrc, lfo);
      this.activeNodes.push(
        subGain,
        mid1Gain,
        mid2Gain,
        chestGain,
        breathBand,
        breathGain,
        purrFilter,
        envGain,
        lfoDepth,
        purrBoost,
        limiter
      );
      return master;
    }

    // 'brown' — cozy low-rumble wind / room isolation
    const source = ctx.createBufferSource();
    source.buffer = this.createBrownNoiseBuffer(ctx);
    source.loop = true;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(480, ctx.currentTime);
    lowpass.Q.setValueAtTime(0.65, ctx.currentTime);

    const trimGain = ctx.createGain();
    trimGain.gain.setValueAtTime(0.85, ctx.currentTime);

    source.connect(lowpass);
    lowpass.connect(trimGain);
    trimGain.connect(master);

    source.start();

    this.activeSources.push(source);
    this.activeNodes.push(lowpass, trimGain);
    return master;
  }

  /**
   * Call inside a user click/tap handler to unlock AudioContext on iOS Safari / Android Chrome.
   */
  public unlockFromGesture(): void {
    this.ensureContext();
  }

  public start(sound: FocusAmbientSoundId, volumeNormalized?: number): void {
    if (typeof volumeNormalized === 'number' && Number.isFinite(volumeNormalized)) {
      this.volume = Math.max(0, Math.min(1, volumeNormalized));
    }

    if (sound === 'off') {
      this.stop();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    this.clearStopTimer();

    // If same sound is already playing, simply fade/adjust volume cleanly
    if (this.isPlaying && this.currentSound === sound && this.masterGain) {
      const now = ctx.currentTime;
      const target = Math.max(0.0001, this.volume * 0.65);
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(target, now + FADE_DURATION_SEC);
      return;
    }

    // Tear down previous graph immediately before fading in new sound
    this.teardownActiveGraph();

    const master = this.buildSoundGraph(ctx, sound);
    const now = ctx.currentTime;
    const target = Math.max(0.0001, this.volume * 0.65);
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(target, now + FADE_DURATION_SEC);

    this.currentSound = sound;
    this.isPlaying = true;
    this.updateMediaSession(sound, true);
  }

  public setVolume(volumeNormalized: number): void {
    const clamped = Math.max(0, Math.min(1, volumeNormalized));
    this.volume = clamped;
    if (!this.ctx || !this.masterGain || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    const target = Math.max(0.0001, clamped * 0.65);
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.08);
  }

  public stop(immediate = false): void {
    this.clearStopTimer();
    if (!this.ctx || !this.masterGain) {
      this.teardownActiveGraph();
      this.isPlaying = false;
      this.currentSound = 'off';
      this.updateMediaSession('off', false);
      return;
    }

    if (immediate) {
      this.teardownActiveGraph();
      this.isPlaying = false;
      this.currentSound = 'off';
      this.updateMediaSession('off', false);
      return;
    }

    const now = this.ctx.currentTime;
    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + FADE_DURATION_SEC);
    } catch {
      // Ignore Web Audio scheduling errors
    }

    this.isPlaying = false;
    this.currentSound = 'off';
    this.updateMediaSession('off', false);

    if (typeof window !== 'undefined') {
      this.stopTimer = window.setTimeout(() => {
        this.stopTimer = null;
        if (!this.isPlaying) {
          this.teardownActiveGraph();
        }
      }, Math.round((FADE_DURATION_SEC + 0.08) * 1000));
    }
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  /** Plays a soft gentle wooden chime via Web Audio API when focus completes. */
  public playCompletionChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 warm gentle triad
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
        gain.gain.linearRampToValueAtTime(0.11, now + idx * 0.14 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.95);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 1.0);
      });
    } catch {
      // Ignore chime errors
    }
  }

  /** Plays a soft tactile wooden marimba tick during the cat shuffle slot spin. */
  public playSlotTick(progressRatio = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const freq = 360 + Math.max(0, Math.min(1, progressRatio)) * 180;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.035);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    } catch {
      // Ignore Web Audio errors
    }
  }

  /** Plays a cozy two-note landing chime when the shuffled companion cat stops. */
  public playSlotLand(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const notes = [587.33, 880.0]; // D5 -> A5 gentle happy landing
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.085);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.085);
        gain.gain.linearRampToValueAtTime(0.08, now + idx * 0.085 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.45);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.085);
        osc.stop(now + idx * 0.085 + 0.5);
      });
    } catch {
      // Ignore Web Audio errors
    }
  }
}

export const focusAmbientAudio = new FocusAmbientAudioEngine();
