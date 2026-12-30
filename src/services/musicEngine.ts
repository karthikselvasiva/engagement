import { LOCAL_MUSIC_PLAYLIST } from 'virtual:local-music';
import { isConfiguredMusicUrl } from '../config/slideshowConfig';

export type MusicSourceMode =
  | 'local-folder'
  | 'uploaded-files'
  | 'custom-url'
  | 'ambient-synth';

export interface MusicTrack {
  title: string;
  url: string;
}

export interface MusicStateSnapshot {
  isPlaying: boolean;
  isMuted: boolean;
  volume: number;
  mode: MusicSourceMode;
  playlist: MusicTrack[];
  currentTrackIndex: number;
  currentTrackTitle: string;
  error: string | null;
}

interface MusicStateListener {
  (state: MusicStateSnapshot): void;
}

/**
 * Multi-song romantic music playlist engine:
 * - Plays all songs from `public/music/` (or uploaded local files / custom URL) in
 *   sequence and loops continuously across every track.
 * - Falls back to a warm Web Audio API romantic piano & strings arrangement when
 *   no audio files or URL are provided yet.
 */
export class EngagementMusicEngine {
  private audioEl: HTMLAudioElement | null = null;
  private audioCleanup: (() => void) | null = null;
  private customUrl = '';
  private uploadedTracks: MusicTrack[] = [];
  private playlist: MusicTrack[] = [];
  private currentTrackIndex = 0;
  private failedTracksInCycle = 0;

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

  constructor() {
    this.rebuildPlaylist();
  }

  subscribe(listener: MusicStateListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): MusicStateSnapshot {
    const activeTrack = this.playlist[this.currentTrackIndex];
    return {
      isPlaying: this.isPlaying,
      isMuted: this.isMuted,
      volume: this.volume,
      mode: this.mode,
      playlist: this.playlist,
      currentTrackIndex: this.currentTrackIndex,
      currentTrackTitle:
        this.mode === 'ambient-synth'
          ? 'Romantic Piano & Strings (Built-In)'
          : activeTrack?.title || 'Engagement Soundtrack',
      error: this.error,
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => cb(snap));
  }

  private rebuildPlaylist() {
    if (this.uploadedTracks.length > 0) {
      this.mode = 'uploaded-files';
      this.playlist = [...this.uploadedTracks];
    } else if (isConfiguredMusicUrl(this.customUrl)) {
      this.mode = 'custom-url';
      this.playlist = [
        {
          title: 'Custom Engagement Track',
          url: this.customUrl.trim(),
        },
      ];
    } else if (LOCAL_MUSIC_PLAYLIST.length > 0) {
      this.mode = 'local-folder';
      this.playlist = LOCAL_MUSIC_PLAYLIST.map((t) => ({
        title: t.title,
        url: t.url,
      }));
    } else {
      this.mode = 'ambient-synth';
      this.playlist = [];
    }

    this.currentTrackIndex = 0;
    this.failedTracksInCycle = 0;
  }

  setSourceUrl(url: string) {
    const normalized = url.trim();
    if (normalized === this.customUrl) return;
    this.customUrl = normalized;
    this.error = null;

    const wasPlaying = this.isPlaying;
    this.stopImmediate();
    this.rebuildPlaylist();

    if (this.playlist.length > 0) {
      this.setupAudioElement(this.playlist[0].url);
    }
    if (wasPlaying) {
      void this.playWithFadeIn(1000);
    } else {
      this.emit();
    }
  }

  setUploadedTracks(tracks: MusicTrack[]) {
    const nextUrls = new Set(tracks.map((t) => t.url));
    for (const prev of this.uploadedTracks) {
      if (prev.url.startsWith('blob:') && !nextUrls.has(prev.url)) {
        URL.revokeObjectURL(prev.url);
      }
    }

    this.uploadedTracks = tracks;
    this.error = null;

    const wasPlaying = this.isPlaying;
    this.stopImmediate();
    this.rebuildPlaylist();

    if (this.playlist.length > 0) {
      this.setupAudioElement(this.playlist[0].url);
    }
    if (wasPlaying) {
      void this.playWithFadeIn(900);
    } else {
      this.emit();
    }
  }

  clearUploadedTracks() {
    this.setUploadedTracks([]);
  }

  private detachAudioElement() {
    if (this.audioCleanup) {
      this.audioCleanup();
      this.audioCleanup = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
      this.audioEl = null;
    }
  }

  private setupAudioElement(url: string) {
    this.detachAudioElement();

    let disposed = false;
    const audio = new Audio(url);
    audio.loop = false; // Handled by playlist loop so multi-song queues advance continuously
    audio.preload = 'auto';
    audio.volume = 0;

    const onEnded = () => {
      if (disposed || !this.isPlaying) return;
      this.failedTracksInCycle = 0;
      this.advancePlaylist(1, 700);
    };

    const onError = () => {
      if (disposed) return;
      this.failedTracksInCycle += 1;
      if (
        this.playlist.length > 1 &&
        this.failedTracksInCycle < this.playlist.length
      ) {
        this.advancePlaylist(1, 700);
        return;
      }

      this.error =
        'Could not play the configured audio file(s). Switched to built-in romantic instrumental.';
      this.detachAudioElement();
      this.mode = 'ambient-synth';
      if (this.isPlaying) {
        this.startAmbientSynth();
      }
      this.emit();
    };

    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    this.audioCleanup = () => {
      disposed = true;
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
    this.audioEl = audio;
  }

  private advancePlaylist(step: number, fadeInMs = 800) {
    if (this.playlist.length === 0) return;

    const len = this.playlist.length;
    this.currentTrackIndex = ((this.currentTrackIndex + step) % len + len) % len;

    if (len === 1 && this.audioEl) {
      this.audioEl.currentTime = 0;
      if (this.isPlaying) {
        void this.audioEl.play().catch(() => {});
      }
      this.emit();
      return;
    }

    const nextTrack = this.playlist[this.currentTrackIndex];
    this.setupAudioElement(nextTrack.url);
    if (this.isPlaying && this.audioEl) {
      void this.audioEl
        .play()
        .then(() => {
          const target = this.isMuted ? 0 : this.volume;
          this.fadeHtmlAudio(0, target, fadeInMs);
        })
        .catch(() => {});
    }
    this.emit();
  }

  nextTrack() {
    if (this.playlist.length <= 1) return;
    this.advancePlaylist(1, 650);
  }

  prevTrack() {
    if (this.playlist.length <= 1) return;
    this.advancePlaylist(-1, 650);
  }

  selectTrack(index: number) {
    if (index < 0 || index >= this.playlist.length) return;
    this.currentTrackIndex = index;
    const track = this.playlist[index];
    this.setupAudioElement(track.url);
    if (this.isPlaying && this.audioEl) {
      void this.audioEl
        .play()
        .then(() => {
          const target = this.isMuted ? 0 : this.volume;
          this.fadeHtmlAudio(0, target, 650);
        })
        .catch(() => {});
    }
    this.emit();
  }

  async playWithFadeIn(durationMs = 2000) {
    this.cancelFade();
    this.isPlaying = true;
    this.error = null;

    if (this.mode !== 'ambient-synth' && this.playlist.length > 0) {
      if (!this.audioEl) {
        this.setupAudioElement(this.playlist[this.currentTrackIndex].url);
      }
      if (this.audioEl) {
        try {
          this.audioEl.volume = 0;
          await this.audioEl.play();
          const target = this.isMuted ? 0 : this.volume;
          this.fadeHtmlAudio(0, target, durationMs);
          this.emit();
          return;
        } catch (err) {
          // Ignore transient AbortError when play() is interrupted by a quick pause/track switch
          if (err instanceof DOMException && err.name === 'AbortError') {
            this.emit();
            return;
          }
          this.mode = 'ambient-synth';
        }
      }
    }

    this.startAmbientSynth(durationMs);
    this.emit();
  }

  async pauseWithFadeOut(durationMs = 600) {
    this.cancelFade();
    if (!this.isPlaying) return;
    this.isPlaying = false;

    if (this.mode !== 'ambient-synth' && this.audioEl) {
      const startVol = this.audioEl.volume;
      const targetEl = this.audioEl;
      this.fadeHtmlAudio(startVol, 0, durationMs, () => {
        if (!this.isPlaying && this.audioEl === targetEl) {
          targetEl.pause();
        }
      });
    } else if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(
        0.0001,
        now + durationMs / 1000
      );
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
      await this.pauseWithFadeOut(500);
    } else {
      await this.playWithFadeIn(1000);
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
    if (this.mode !== 'ambient-synth' && this.audioEl) {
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
    const targetEl = this.audioEl;
    const start = performance.now();
    const tick = (now: number) => {
      if (this.audioEl !== targetEl) return;
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 2);
      targetEl.volume = Math.max(0, Math.min(1, from + (to - from) * eased));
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

    const progression = [
      { pad: [174.61, 261.63, 329.63], arp: [349.23, 440.0, 523.25, 659.25] },
      { pad: [164.81, 261.63, 392.0], arp: [329.63, 392.0, 523.25, 659.25] },
      { pad: [146.83, 220.0, 329.63], arp: [293.66, 349.23, 440.0, 523.25] },
      { pad: [116.54, 220.0, 293.66], arp: [233.08, 349.23, 440.0, 587.33] },
      { pad: [130.81, 261.63, 349.23], arp: [261.63, 349.23, 392.0, 523.25] },
      { pad: [130.81, 261.63, 329.63], arp: [261.63, 329.63, 392.0, 523.25] },
    ];

    const triggerBar = () => {
      if (!this.isPlaying || !this.ctx || !this.masterGain) return;
      const chord = progression[this.stepIndex % progression.length];
      this.stepIndex += 1;

      const t0 = this.ctx.currentTime;
      for (const freq of chord.pad) {
        this.playPadVoice(freq, t0, 4.2);
      }
      chord.arp.forEach((freq, idx) => {
        this.playPianoPluck(freq, t0 + idx * 0.65, 2.8);
      });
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
    this.detachAudioElement();
    this.isPlaying = false;
  }

  dispose() {
    this.stopImmediate();
    for (const track of this.uploadedTracks) {
      if (track.url.startsWith('blob:')) {
        URL.revokeObjectURL(track.url);
      }
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
