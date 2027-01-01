/**
 * Web Audio API Ambient Sound Engine for Focus Timer.
 * Synthesizes three gentle, loop-free procedural ambient beds without external MP3s:
 *  - 'rain'  : Paul Kellet pink noise -> soft 800Hz lowpass filter
 *  - 'purr'  : Deep 25.5Hz organic cat purr (146–174Hz lowpass) with 3.8s inhale/exhale breath envelope & soft brown/pink breath noise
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

  /**
   * Creates a seamlessly looped control-rate AudioBuffer encoding a natural asymmetric
   * cat breathing envelope (~3.8s/cycle: 1.8s gentle inhale swell -> 2.0s soft exhale fade).
   * Two subtly varied breaths (7.6s total) prevent mechanical repetition and run click-free
   * on the native Web Audio thread even when backgrounded on mobile.
   */
  private createCatBreathEnvelopeBuffer(ctx: AudioContext): AudioBuffer {
    const cycles: Array<{ inhaleSec: number; exhaleSec: number; peak: number }> = [
      { inhaleSec: 1.8, exhaleSec: 2.0, peak: 0.96 },
      { inhaleSec: 1.75, exhaleSec: 2.05, peak: 0.9 },
    ];
    const totalSec = cycles.reduce((sum, c) => sum + c.inhaleSec + c.exhaleSec, 0);
    const sampleRate = ctx.sampleRate;
    const totalSamples = Math.floor(sampleRate * totalSec);
    const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
    const data = buffer.getChannelData(0);

    const floor = 0.24;
    let offset = 0;
    for (let ci = 0; ci < cycles.length; ci++) {
      const { inhaleSec, exhaleSec, peak } = cycles[ci];
      const inhaleSamples = Math.floor(sampleRate * inhaleSec);
      const exhaleSamples =
        ci === cycles.length - 1
          ? totalSamples - offset - inhaleSamples
          : Math.floor(sampleRate * exhaleSec);

      // Inhale: smooth S-curve rise from floor -> peak over ~1.8s
      for (let i = 0; i < inhaleSamples && offset < totalSamples; i++, offset++) {
        const u = i / Math.max(1, inhaleSamples);
        const eased = 0.5 - 0.5 * Math.cos(Math.PI * u);
        data[offset] = floor + (peak - floor) * eased;
      }

      // Exhale: smooth relaxed decay from peak -> floor over ~2.0s with gentle resting tail
      for (let i = 0; i < exhaleSamples && offset < totalSamples; i++, offset++) {
        const v = i / Math.max(1, exhaleSamples);
        const eased = Math.pow(0.5 + 0.5 * Math.cos(Math.PI * v), 1.15);
        data[offset] = floor + (peak - floor) * eased;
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
      const now = ctx.currentTime;

      // 1) Deep, velvety cat purr core (25.5Hz fundamental + soft chest harmonics, zero harsh sawtooth)
      const oscSub = ctx.createOscillator();
      oscSub.type = 'sine';
      oscSub.frequency.setValueAtTime(25.5, now);

      const oscHarm2 = ctx.createOscillator();
      oscHarm2.type = 'sine';
      oscHarm2.frequency.setValueAtTime(51.0, now);

      const oscHarm3 = ctx.createOscillator();
      oscHarm3.type = 'triangle';
      oscHarm3.frequency.setValueAtTime(76.5, now);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.56, now);

      const harm2Gain = ctx.createGain();
      harm2Gain.gain.setValueAtTime(0.28, now);

      const harm3Gain = ctx.createGain();
      harm3Gain.gain.setValueAtTime(0.08, now);

      // Slow micro pitch-drift LFO (keeps pitch organically within ~24.8–26.8Hz instead of static drone)
      const driftLfo = ctx.createOscillator();
      driftLfo.type = 'sine';
      driftLfo.frequency.setValueAtTime(0.13, now);

      const driftSubDepth = ctx.createGain();
      driftSubDepth.gain.setValueAtTime(0.55, now);

      const driftHarm2Depth = ctx.createGain();
      driftHarm2Depth.gain.setValueAtTime(1.1, now);

      driftLfo.connect(driftSubDepth);
      driftLfo.connect(driftHarm2Depth);
      driftSubDepth.connect(oscSub.frequency);
      driftHarm2Depth.connect(oscHarm2.frequency);

      // 2) Soft Brown + Pink Noise breath layers through gentle Band-pass filters
      const brownBreathSrc = ctx.createBufferSource();
      brownBreathSrc.buffer = this.createBrownNoiseBuffer(ctx);
      brownBreathSrc.loop = true;

      const brownBandpass = ctx.createBiquadFilter();
      brownBandpass.type = 'bandpass';
      brownBandpass.frequency.setValueAtTime(135, now);
      brownBandpass.Q.setValueAtTime(0.75, now);

      const brownBreathGain = ctx.createGain();
      brownBreathGain.gain.setValueAtTime(0.46, now);

      const pinkBreathSrc = ctx.createBufferSource();
      pinkBreathSrc.buffer = this.createPinkNoiseBuffer(ctx);
      pinkBreathSrc.loop = true;

      const pinkBandpass = ctx.createBiquadFilter();
      pinkBandpass.type = 'bandpass';
      pinkBandpass.frequency.setValueAtTime(240, now);
      pinkBandpass.Q.setValueAtTime(0.9, now);

      const pinkBreathGain = ctx.createGain();
      pinkBreathGain.gain.setValueAtTime(0.12, now);

      // 3) Subtle 25.5Hz laryngeal flutter modulating chest warmth & brown breath rumble
      const flutterGain = ctx.createGain();
      flutterGain.gain.setValueAtTime(0.78, now);

      const flutterLfo = ctx.createOscillator();
      flutterLfo.type = 'sine';
      flutterLfo.frequency.setValueAtTime(25.5, now);

      const flutterDepth = ctx.createGain();
      flutterDepth.gain.setValueAtTime(0.2, now);

      flutterLfo.connect(flutterDepth);
      flutterDepth.connect(flutterGain.gain);

      // 4) Cascaded warm Low-pass filter stage cutting harshness cleanly around 146–174Hz
      const purrLowpass1 = ctx.createBiquadFilter();
      purrLowpass1.type = 'lowpass';
      purrLowpass1.frequency.setValueAtTime(138, now);
      purrLowpass1.Q.setValueAtTime(0.65, now);

      const purrLowpass2 = ctx.createBiquadFilter();
      purrLowpass2.type = 'lowpass';
      purrLowpass2.frequency.setValueAtTime(175, now);
      purrLowpass2.Q.setValueAtTime(0.55, now);

      // 5) Slow asymmetric cat breathing envelope (~3.8s/cycle: 1.8s inhale rise, 2.0s exhale fade)
      const breathEnvSrc = ctx.createBufferSource();
      breathEnvSrc.buffer = this.createCatBreathEnvelopeBuffer(ctx);
      breathEnvSrc.loop = true;

      const envGain = ctx.createGain();
      envGain.gain.setValueAtTime(0, now);

      // Breath opens filter gently on inhale (146Hz -> 174Hz) and lifts pitch subtly (+0.7Hz)
      const filterBreathMod = ctx.createGain();
      filterBreathMod.gain.setValueAtTime(36, now);

      const pitchBreathSubMod = ctx.createGain();
      pitchBreathSubMod.gain.setValueAtTime(0.7, now);

      const pitchBreathHarm2Mod = ctx.createGain();
      pitchBreathHarm2Mod.gain.setValueAtTime(1.4, now);

      breathEnvSrc.connect(envGain.gain);
      breathEnvSrc.connect(filterBreathMod);
      filterBreathMod.connect(purrLowpass1.frequency);
      breathEnvSrc.connect(pitchBreathSubMod);
      pitchBreathSubMod.connect(oscSub.frequency);
      breathEnvSrc.connect(pitchBreathHarm2Mod);
      pitchBreathHarm2Mod.connect(oscHarm2.frequency);

      // 6) Balanced makeup gain + soft transparent limiter (prevents harsh clipping)
      const purrMakeup = ctx.createGain();
      purrMakeup.gain.setValueAtTime(2.2, now);

      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.setValueAtTime(-10, now);
      limiter.knee.setValueAtTime(16, now);
      limiter.ratio.setValueAtTime(3, now);
      limiter.attack.setValueAtTime(0.02, now);
      limiter.release.setValueAtTime(0.2, now);

      // Routing
      oscSub.connect(subGain);
      oscHarm2.connect(harm2Gain);
      oscHarm3.connect(harm3Gain);
      brownBreathSrc.connect(brownBandpass);
      brownBandpass.connect(brownBreathGain);

      subGain.connect(flutterGain);
      harm2Gain.connect(flutterGain);
      harm3Gain.connect(flutterGain);
      brownBreathGain.connect(flutterGain);

      flutterGain.connect(purrLowpass1);
      purrLowpass1.connect(purrLowpass2);
      purrLowpass2.connect(envGain);

      pinkBreathSrc.connect(pinkBandpass);
      pinkBandpass.connect(pinkBreathGain);
      pinkBreathGain.connect(envGain);

      envGain.connect(purrMakeup);
      purrMakeup.connect(limiter);
      limiter.connect(master);

      oscSub.start();
      oscHarm2.start();
      oscHarm3.start();
      driftLfo.start();
      flutterLfo.start();
      brownBreathSrc.start();
      pinkBreathSrc.start();
      breathEnvSrc.start();

      this.activeSources.push(
        oscSub,
        oscHarm2,
        oscHarm3,
        driftLfo,
        flutterLfo,
        brownBreathSrc,
        pinkBreathSrc,
        breathEnvSrc
      );
      this.activeNodes.push(
        subGain,
        harm2Gain,
        harm3Gain,
        driftSubDepth,
        driftHarm2Depth,
        brownBandpass,
        brownBreathGain,
        pinkBandpass,
        pinkBreathGain,
        flutterGain,
        flutterDepth,
        purrLowpass1,
        purrLowpass2,
        envGain,
        filterBreathMod,
        pitchBreathSubMod,
        pitchBreathHarm2Mod,
        purrMakeup,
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
