import { isConfiguredMusicUrl } from '../config/slideshowConfig';

export type MusicSourceMode = 'custom-url' | 'ambient-synth';

interface MusicStateListener {
  (state: {
    isPlaying: boolean;
    isMuted: boolean;
    volume: number;
    mode: MusicSourceMode;
    error: string | null;
  }): void;
}

/**
 * Dual-mode romantic music controller:
 * - Plays the user's royalty-free / licensed audio URL when configured.
 * - Automatically falls back to a warm, gentle Web Audio API romantic piano & pad
 *   arrangement when the URL is still the placeholder or cannot be decoded, so
 *   the celebration always starts with soothing music on user click.
 */
export class EngagementMusicEngine {
  private audioEl: HTMLAudioElement | null = null;
  private audioUrl = '';
  private mode: MusicSourceMode = 'ambient-synth';
  private isPlaying = false;
  private isMuted = false;
  private volume = 0.65;
  private error: string | null = null;
  private fadeRaf: number | null = null;
  private listeners = new Set<MusicStateListener>();

  // Web Audio ambient piano + strings fallback state
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private synthTimer: number | null = null;
  private stepIndex = 0;

  subscribe(listener: MusicStateListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot() {
    return {
      isPlaying: this.isPlaying,
      isMuted: this.isMuted,
      volume: this.volume,
      mode: this.mode,
      error: this.error,
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => cb(snap));
  }

  setSourceUrl(url: string) {
    const normalized = url.trim();
    if (normalized === this.audioUrl) return;
    this.audioUrl = normalized;
    this.error = null;

    const wasPlaying = this.isPlaying;
    this.stopImmediate();

    if (isConfiguredMusicUrl(normalized)) {
      this.mode = 'custom-url';
      this.setupAudioElement(normalized);
      if (wasPlaying) {
        void this.playWithFadeIn();
      }
    } else {
      this.mode = 'ambient-synth';
      if (wasPlaying) {
        void this.playWithFadeIn();
      }
    }
    this.emit();
  }

  private setupAudioElement(url: string) {
    const audio = new Audio(url);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;
    audio.addEventListener('error', () => {
      this.error =
        'Could not load the configured audio URL. Switched to built-in romantic instrumental.';
      this.mode = 'ambient-synth';
      this.audioEl = null;
      if (this.isPlaying) {
        this.startAmbientSynth();
      }
      this.emit();
    });
    this.audioEl = audio;
  }

  async playWithFadeIn(durationMs = 2000) {
    this.cancelFade();
    this.isPlaying = true;
    this.error = null;

    if (this.mode === 'custom-url' && this.audioEl) {
      try {
        this.audioEl.volume = 0;
        await this.audioEl.play();
        const target = this.isMuted ? 0 : this.volume;
        this.fadeHtmlAudio(0, target, durationMs);
        this.emit();
        return;
      } catch {
        // Fallback smoothly to ambient synth if browser rejects external source
        this.mode = 'ambient-synth';
      }
    }

    this.startAmbientSynth(durationMs);
    this.emit();
  }

  async pauseWithFadeOut(durationMs = 900) {
    this.cancelFade();
    if (!this.isPlaying) return;
    this.isPlaying = false;

    if (this.mode === 'custom-url' && this.audioEl) {
      const startVol = this.audioEl.volume;
      this.fadeHtmlAudio(startVol, 0, durationMs, () => {
        this.audioEl?.pause();
      });
    } else if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + durationMs / 1000);
      window.setTimeout(() => {
        if (!this.isPlaying) {
          this.stopSynthScheduler();
        }
      }, durationMs + 50);
    }

    this.emit();
  }

  async togglePlay() {
    if (this.isPlaying) {
      await this.pauseWithFadeOut(700);
    } else {
      await this.playWithFadeIn(1400);
    }
  }

  setVolume(nextVolume: number) {
    this.volume = Math.max(0, Math.min(1, nextVolume));
    if (this.volume > 0 && this.isMuted) {
      this.isMuted = false;
    }
    this.applyCurrentGain();
    this.emit();
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    this.applyCurrentGain();
    this.emit();
  }

  private applyCurrentGain() {
    const effective = this.isMuted ? 0 : this.volume;
    if (this.mode === 'custom-url' && this.audioEl) {
      this.audioEl.volume = effective;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(
        this.isPlaying ? effective * 0.45 : 0,
        now,
        0.08
      );
    }
  }

  private fadeHtmlAudio(
    from: number,
    to: number,
    durationMs: number,
    onDone?: () => void
  ) {
    if (!this.audioEl) return;
    const start = performance.now();
    const tick = (now: number) => {
      if (!this.audioEl) return;
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 2);
      this.audioEl.volume = Math.max(0, Math.min(1, from + (to - from) * eased));
      if (progress < 1) {
        this.fadeRaf = requestAnimationFrame(tick);
      } else {
        this.fadeRaf = null;
        onDone?.();
      }
    };
    this.fadeRaf = requestAnimationFrame(tick);
  }

  private cancelFade() {
    if (this.fadeRaf !== null) {
      cancelAnimationFrame(this.fadeRaf);
      this.fadeRaf = null;
    }
  }

  private ensureAudioContext() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private startAmbientSynth(fadeInMs = 2000) {
    this.ensureAudioContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const targetGain = (this.isMuted ? 0 : this.volume) * 0.45;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(0.0001, now);
    this.masterGain.gain.linearRampToValueAtTime(
      Math.max(0.0001, targetGain),
      now + fadeInMs / 1000
    );

    if (this.synthTimer !== null) return;

    // Gentle romantic Fmaj7 -> C/E -> Dm9 -> Bbmaj7 -> Csus4 progression
    const progression = [
      { pad: [174.61, 261.63, 329.63], arp: [349.23, 440.0, 523.25, 659.25] }, // Fmaj7
      { pad: [164.81, 261.63, 392.0], arp: [329.63, 392.0, 523.25, 659.25] }, // C/E
      { pad: [146.83, 220.0, 329.63], arp: [293.66, 349.23, 440.0, 523.25] }, // Dm9
      { pad: [116.54, 220.0, 293.66], arp: [233.08, 349.23, 440.0, 587.33] }, // Bbmaj7
      { pad: [130.81, 261.63, 349.23], arp: [261.63, 349.23, 392.0, 523.25] }, // Csus4
      { pad: [130.81, 261.63, 329.63], arp: [261.63, 329.63, 392.0, 523.25] }, // C
    ];

    const triggerBar = () => {
      if (!this.isPlaying || !this.ctx || !this.masterGain) return;
      const chord = progression[this.stepIndex % progression.length];
      this.stepIndex += 1;

      const t0 = this.ctx.currentTime;
      // Warm velvet pad
      for (const freq of chord.pad) {
        this.playPadVoice(freq, t0, 4.2);
      }
      // Delicate harp/piano arpeggio notes
      chord.arp.forEach((freq, idx) => {
        this.playPianoPluck(freq, t0 + idx * 0.65, 2.8);
      });
      // Soft high bell shimmer on beat 3
      if (this.stepIndex % 2 === 0) {
        this.playPianoPluck(chord.arp[3] * 2, t0 + 2.6, 2.2, 0.04);
      }
    };

    triggerBar();
    this.synthTimer = window.setInterval(triggerBar, 4000);
  }

  private playPadVoice(freq: number, startTime: number, duration: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(0.09, startTime + 1.1);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private playPianoPluck(
    freq: number,
    startTime: number,
    duration: number,
    peak = 0.1
  ) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, startTime);
    filter.frequency.exponentialRampToValueAtTime(380, startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + duration);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(startTime);
    osc2.start(startTime);
    osc.stop(startTime + duration + 0.05);
    osc2.stop(startTime + duration + 0.05);
  }

  private stopSynthScheduler() {
    if (this.synthTimer !== null) {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  private stopImmediate() {
    this.cancelFade();
    this.stopSynthScheduler();
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
      this.audioEl = null;
    }
    this.isPlaying = false;
  }

  dispose() {
    this.stopImmediate();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
