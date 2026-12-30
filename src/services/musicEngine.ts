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
 * - Reuses a single unlocked HTMLAudioElement across track transitions so browsers
 *   never block automatic song-to-song playback (`01 -> 02 -> ... -> N -> 01`).
 * - Uses timer-based volume fades so background tabs never stall fades at volume 0.
 * - Falls back to a built-in Web Audio API romantic piano & strings arrangement
 *   only when no audio files/URL are configured or all tracks fail to load.
 */
export class EngagementMusicEngine {
  private audioEl: HTMLAudioElement | null = null;
  private loadToken = 0;
  private activeExpectedUrl = '';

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
  private fadeTimer: number | null = null;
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

  private ensureAudioElement(): HTMLAudioElement {
    if (this.audioEl) return this.audioEl;

    const audio = new Audio();
    audio.loop = false; // Playlist loop handled cleanly in onEnded for multi-song rotation
    audio.preload = 'auto';
    audio.volume = 0;

    audio.addEventListener('ended', () => {
      if (!this.isPlaying || !this.activeExpectedUrl || !audio.ended) return;
      this.failedTracksInCycle = 0;
      void this.advancePlaylist(1, 600);
    });

    audio.addEventListener('error', () => {
      if (!this.activeExpectedUrl || !audio.getAttribute('src')) return;
      if (audio.error?.code === MediaError.MEDIA_ERR_ABORTED) return;
      if (this.playlist.length === 0) return;

      this.failedTracksInCycle += 1;
      if (
        this.playlist.length > 1 &&
        this.failedTracksInCycle < this.playlist.length
      ) {
        void this.advancePlaylist(1, 600);
        return;
      }

      this.error =
        'Could not play the configured audio file(s). Switched to built-in romantic instrumental.';
      this.mode = 'ambient-synth';
      this.stopHtmlAudioOnly();
      if (this.isPlaying) {
        this.startAmbientSynth();
      }
      this.emit();
    });

    this.audioEl = audio;
    return audio;
  }

  private loadTrackIntoElement(url: string): HTMLAudioElement {
    const audio = this.ensureAudioElement();
    this.loadToken += 1;
    this.activeExpectedUrl = url;
    audio.pause();
    audio.src = url;
    audio.currentTime = 0;
    audio.load();
    return audio;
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
      this.loadTrackIntoElement(this.playlist[0].url);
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
      this.loadTrackIntoElement(this.playlist[0].url);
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

  private async playTrackAtCurrentIndex(fadeInMs: number) {
    if (this.playlist.length === 0) return;

    const track = this.playlist[this.currentTrackIndex];
    const token = ++this.loadToken;
    const audio = this.ensureAudioElement();

    if (this.playlist.length === 1 && audio.getAttribute('src') === track.url) {
      audio.currentTime = 0;
    } else {
      this.activeExpectedUrl = track.url;
      audio.pause();
      audio.src = track.url;
      audio.currentTime = 0;
      audio.load();
    }

    const targetVolume = this.isMuted ? 0 : this.volume;
    audio.volume = fadeInMs > 0 ? 0 : targetVolume;

    try {
      await audio.play();
      if (token !== this.loadToken || !this.isPlaying) return;
      if (fadeInMs > 0) {
        this.fadeHtmlAudio(0, targetVolume, fadeInMs);
      } else {
        audio.volume = targetVolume;
      }
    } catch (err) {
      if (token !== this.loadToken) return;
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      // If a track fails to decode/load, advance to the next song in loop
      this.failedTracksInCycle += 1;
      if (
        this.playlist.length > 1 &&
        this.failedTracksInCycle < this.playlist.length
      ) {
        await this.advancePlaylist(1, fadeInMs);
        return;
      }
      this.error =
        'Browser paused autoplay or could not decode audio. Click Music or Resume to play.';
      this.emit();
    }
  }

  private async advancePlaylist(step: number, fadeInMs = 600) {
    if (this.playlist.length === 0) return;

    const len = this.playlist.length;
    this.currentTrackIndex = ((this.currentTrackIndex + step) % len + len) % len;
    this.emit();

    if (this.isPlaying) {
      await this.playTrackAtCurrentIndex(fadeInMs);
    } else {
      this.loadTrackIntoElement(this.playlist[this.currentTrackIndex].url);
    }
  }

  nextTrack() {
    if (this.playlist.length <= 1) return;
    void this.advancePlaylist(1, 500);
  }

  prevTrack() {
    if (this.playlist.length <= 1) return;
    void this.advancePlaylist(-1, 500);
  }

  selectTrack(index: number) {
    if (index < 0 || index >= this.playlist.length) return;
    this.currentTrackIndex = index;
    this.failedTracksInCycle = 0;
    this.emit();

    if (this.isPlaying) {
      void this.playTrackAtCurrentIndex(500);
    } else {
      this.loadTrackIntoElement(this.playlist[this.currentTrackIndex].url);
    }
  }

  async playWithFadeIn(durationMs = 1500) {
    this.cancelFade();
    this.isPlaying = true;
    this.error = null;

    if (this.mode !== 'ambient-synth' && this.playlist.length > 0) {
      this.emit();
      const audio = this.ensureAudioElement();
      const expectedTrack = this.playlist[this.currentTrackIndex];
      const targetVolume = this.isMuted ? 0 : this.volume;

      // Resume current paused audio seamlessly from its position if same track is already loaded
      if (audio.src && audio.paused && audio.currentTime > 0 && !audio.ended) {
        try {
          audio.volume = 0;
          await audio.play();
          if (this.isPlaying) {
            this.fadeHtmlAudio(0, targetVolume, durationMs);
          }
          return;
        } catch {
          // Fall through to full track load
        }
      }

      if (!audio.src && expectedTrack) {
        this.loadTrackIntoElement(expectedTrack.url);
      }

      await this.playTrackAtCurrentIndex(durationMs);
      return;
    }

    this.startAmbientSynth(durationMs);
    this.emit();
  }

  async pauseWithFadeOut(durationMs = 500) {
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
      await this.playWithFadeIn(900);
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

  /**
   * Timer-based volume fade so background/unfocused browser tabs never freeze
   * volume at 0 (unlike requestAnimationFrame).
   */
  private fadeHtmlAudio(
    from: number,
    to: number,
    durationMs: number,
    onDone?: () => void
  ) {
    this.cancelFade();
    if (!this.audioEl) return;
    const targetEl = this.audioEl;
    const safeDuration = Math.max(50, durationMs);
    const start = performance.now();

    this.fadeTimer = window.setInterval(() => {
      if (this.audioEl !== targetEl) {
        this.cancelFade();
        return;
      }
      const progress = Math.min(1, (performance.now() - start) / safeDuration);
      const eased = 1 - Math.pow(1 - progress, 2);
      targetEl.volume = Math.max(0, Math.min(1, from + (to - from) * eased));
      if (progress >= 1) {
        this.cancelFade();
        onDone?.();
      }
    }, 30);
  }

  private cancelFade() {
    if (this.fadeTimer !== null) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private ensureAudioContext() {
    if (!this.ctx || this.ctx.state === 'closed') {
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

  private stopHtmlAudioOnly() {
    this.activeExpectedUrl = '';
    this.loadToken += 1;
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
    }
  }

  private stopImmediate() {
    this.cancelFade();
    this.stopSynthScheduler();
    this.stopHtmlAudioOnly();
    this.isPlaying = false;
  }

  dispose() {
    this.stopImmediate();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
