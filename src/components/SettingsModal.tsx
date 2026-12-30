import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  FolderOpen,
  KeyRound,
  Music,
  RefreshCw,
  Sliders,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_DRIVE_FOLDER_URL,
  MUSIC_FILE_PLACEHOLDER,
} from '../config/slideshowConfig';
import type {
  MusicStateSnapshot,
  MusicTrack,
} from '../services/musicEngine';
import type { DriveLoadResult, SlideshowSettings } from '../types/slideshow';

interface SettingsModalProps {
  open: boolean;
  settings: SlideshowSettings;
  driveResult: DriveLoadResult | null;
  musicState: MusicStateSnapshot;
  onClose: () => void;
  onApplySettings: (next: SlideshowSettings, reloadDrive: boolean) => void;
  onUploadTracks: (tracks: MusicTrack[]) => void;
  onClearUploadedTracks: () => void;
  onSelectTrack: (index: number) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  driveResult,
  musicState,
  onClose,
  onApplySettings,
  onUploadTracks,
  onClearUploadedTracks,
  onSelectTrack,
}) => {
  const [draft, setDraft] = useState<SlideshowSettings>(settings);

  useEffect(() => {
    if (open) {
      setDraft(settings);
    }
  }, [open, settings]);

  const handleLocalAudioFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const uploaded: MusicTrack[] = Array.from(fileList).map((file) => ({
      title: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim(),
      url: URL.createObjectURL(file),
    }));
    onUploadTracks(uploaded);
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const driveChanged =
      draft.driveFolderUrl.trim() !== settings.driveFolderUrl.trim() ||
      draft.googleApiKey.trim() !== settings.googleApiKey.trim() ||
      draft.googleOAuthToken.trim() !== settings.googleOAuthToken.trim();
    onApplySettings(draft, driveChanged);
    onClose();
  };

  const sourceLabel =
    driveResult?.source === 'api-v3-server'
      ? 'Google Drive API v3 (Secure Server)'
      : 'Google Drive API v3 (Direct)';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.25 }}
            className="luxury-glass luxury-scroll relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6 text-ivory-100 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between border-b border-champagne-300/20 pb-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-gold-foil sm:text-3xl">
                  Celebration Studio Settings
                </h2>
                <p className="mt-0.5 text-xs text-champagne-200/75">
                  Configure Google Drive access, romantic soundtrack &amp; cinematic pacing
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-champagne-300/25 p-2 text-champagne-200 transition hover:border-champagne-300/60 hover:text-white"
                aria-label="Close settings"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Google Drive Integration */}
              <div className="rounded-2xl border border-champagne-300/20 bg-velvet-950/60 p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-champagne-200">
                    <FolderOpen className="h-4 w-4 text-champagne-300" />
                    <h3 className="font-display text-lg font-semibold">
                      Google Drive Photo Source
                    </h3>
                  </div>
                  {driveResult && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[0.7rem] text-emerald-200">
                      <CheckCircle2 className="h-3 w-3" />
                      {sourceLabel} &bull; {driveResult.photos.length} photos
                    </span>
                  )}
                </div>

                <label className="block text-xs font-medium text-champagne-200/90">
                  Google Drive Folder URL or Folder ID
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={draft.driveFolderUrl}
                    onChange={(e) =>
                      setDraft({ ...draft, driveFolderUrl: e.target.value })
                    }
                    placeholder={DEFAULT_DRIVE_FOLDER_URL}
                    className="w-full rounded-xl border border-champagne-300/25 bg-velvet-900/90 px-3.5 py-2 text-xs text-ivory-50 placeholder:text-champagne-200/35 focus:border-champagne-300 focus:outline-none sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        driveFolderUrl: DEFAULT_DRIVE_FOLDER_URL,
                      })
                    }
                    className="shrink-0 rounded-xl border border-champagne-300/25 px-3 py-2 text-xs text-champagne-200 hover:bg-champagne-400/10"
                    title="Reset to default folder"
                  >
                    Default
                  </button>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-medium text-champagne-200/85">
                      <KeyRound className="h-3.5 w-3.5 text-champagne-300" />
                      Google Drive API Key (Optional)
                    </label>
                    <input
                      type="password"
                      value={draft.googleApiKey}
                      onChange={(e) =>
                        setDraft({ ...draft, googleApiKey: e.target.value })
                      }
                      placeholder="AIzaSy... (for Drive API v3)"
                      className="mt-1.5 w-full rounded-xl border border-champagne-300/20 bg-velvet-900/90 px-3 py-2 text-xs text-ivory-50 placeholder:text-champagne-200/35 focus:border-champagne-300 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-medium text-champagne-200/85">
                      <KeyRound className="h-3.5 w-3.5 text-rosegold-300" />
                      OAuth Access Token (Private Folders)
                    </label>
                    <input
                      type="password"
                      value={draft.googleOAuthToken}
                      onChange={(e) =>
                        setDraft({ ...draft, googleOAuthToken: e.target.value })
                      }
                      placeholder="ya29.... (optional Bearer token)"
                      className="mt-1.5 w-full rounded-xl border border-champagne-300/20 bg-velvet-900/90 px-3 py-2 text-xs text-ivory-50 placeholder:text-champagne-200/35 focus:border-champagne-300 focus:outline-none"
                    />
                  </div>
                </div>
                <p className="mt-2.5 text-[0.7rem] leading-relaxed text-champagne-200/65">
                  Public folders use Google Drive API v3 securely via the server
                  <code className="text-champagne-200"> GOOGLE_DRIVE_API_KEY </code>
                  in <code className="text-champagne-200">.env.local</code>. Only provide an
                  OAuth Bearer Token if Google Drive returns an authentication error for a
                  private folder.
                </p>
              </div>

              {/* Background Music */}
              <div className="rounded-2xl border border-champagne-300/20 bg-velvet-950/60 p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-champagne-200">
                    <Music className="h-4 w-4 text-champagne-300" />
                    <h3 className="font-display text-lg font-semibold">
                      Background Music Playlist (Continuous Loop)
                    </h3>
                  </div>
                  <span className="rounded-full border border-champagne-300/30 bg-champagne-400/10 px-2.5 py-0.5 text-[0.7rem] text-champagne-200">
                    {musicState.mode === 'uploaded-files'
                      ? `Uploaded (${musicState.playlist.length} songs)`
                      : musicState.mode === 'local-folder'
                        ? `Folder Playlist (${musicState.playlist.length} songs)`
                        : musicState.mode === 'custom-url'
                          ? 'Custom Audio URL'
                          : 'Built-In Romantic Piano & Strings'}
                  </span>
                </div>

                <p className="mb-3 text-[0.72rem] leading-relaxed text-champagne-200/75">
                  Drop any number of <code className="text-champagne-100">.mp3</code>,{' '}
                  <code className="text-champagne-100">.m4a</code>, or{' '}
                  <code className="text-champagne-100">.wav</code> songs into{' '}
                  <code className="text-champagne-100">public/music/</code> (for local &amp;
                  Vercel deployment), or upload multiple songs below. All songs play one after
                  another and loop continuously.
                </p>

                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-champagne-300/40 bg-champagne-400/15 px-3.5 py-2 text-xs font-medium text-champagne-100 transition hover:border-champagne-300/70">
                    <Upload className="h-3.5 w-3.5 text-champagne-300" />
                    <span>Upload Songs (Multiple)</span>
                    <input
                      type="file"
                      accept="audio/*"
                      multiple
                      onChange={handleLocalAudioFiles}
                      className="hidden"
                    />
                  </label>

                  {musicState.mode === 'uploaded-files' && (
                    <button
                      type="button"
                      onClick={onClearUploadedTracks}
                      className="rounded-xl border border-rosegold-300/35 px-3 py-2 text-xs text-blush-200 hover:bg-rosegold-400/15"
                    >
                      Clear Uploaded Songs
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onClearUploadedTracks();
                      setDraft({ ...draft, musicUrl: MUSIC_FILE_PLACEHOLDER });
                    }}
                    className="rounded-xl border border-champagne-300/20 px-3 py-2 text-xs text-champagne-200/80 hover:text-white"
                  >
                    Reset to Folder / Instrumental
                  </button>
                </div>

                {musicState.playlist.length > 0 && (
                  <div className="luxury-scroll mt-3 max-h-32 space-y-1.5 overflow-y-auto rounded-xl border border-champagne-300/15 bg-velvet-900/60 p-2.5">
                    {musicState.playlist.map((track, idx) => {
                      const active = idx === musicState.currentTrackIndex;
                      return (
                        <button
                          key={`${track.url}-${idx}`}
                          type="button"
                          onClick={() => onSelectTrack(idx)}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                            active
                              ? 'bg-champagne-400/20 text-champagne-100'
                              : 'text-champagne-200/75 hover:bg-champagne-300/10'
                          }`}
                        >
                          <span className="truncate">
                            {idx + 1}. {track.title}
                          </span>
                          {active && (
                            <span className="ml-2 shrink-0 text-[0.65rem] uppercase tracking-wider text-champagne-300">
                              {musicState.isPlaying ? 'Playing' : 'Selected'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                <label className="mt-3.5 block text-xs font-medium text-champagne-200/90">
                  Or Single Music URL (.mp3, .m4a, .wav)
                </label>
                <input
                  type="text"
                  value={draft.musicUrl}
                  onChange={(e) => setDraft({ ...draft, musicUrl: e.target.value })}
                  placeholder={MUSIC_FILE_PLACEHOLDER}
                  className="mt-1.5 w-full rounded-xl border border-champagne-300/25 bg-velvet-900/90 px-3.5 py-2 text-xs text-ivory-50 placeholder:text-champagne-200/40 focus:border-champagne-300 focus:outline-none sm:text-sm"
                />

                {musicState.error && (
                  <p className="mt-2 text-xs text-rosegold-200">{musicState.error}</p>
                )}
              </div>

              {/* Slideshow Presentation Options */}
              <div className="rounded-2xl border border-champagne-300/20 bg-velvet-950/60 p-4 sm:p-5">
                <div className="mb-3 flex items-center gap-2 text-champagne-200">
                  <Sliders className="h-4 w-4 text-champagne-300" />
                  <h3 className="font-display text-lg font-semibold">
                    Cinematic Pacing &amp; Visuals
                  </h3>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-champagne-200">
                    <span>Photo Display Duration</span>
                    <span className="font-semibold text-champagne-100">
                      {(draft.slideDurationMs / 1000).toFixed(1)} seconds
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4500}
                    max={10000}
                    step={500}
                    value={draft.slideDurationMs}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        slideDurationMs: Number(e.target.value),
                      })
                    }
                    className="luxury-slider mt-2 w-full"
                  />
                  <div className="mt-1 flex justify-between text-[0.65rem] text-champagne-200/55">
                    <span>4.5s (Quick)</span>
                    <span>6.0s (Recommended)</span>
                    <span>10s (Slow)</span>
                  </div>
                </div>

                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {[
                    {
                      key: 'showChapterInterludes' as const,
                      label: 'Show Chapter Title Interludes',
                    },
                    {
                      key: 'showCoupleOverlay' as const,
                      label: 'Groom & Bride Ribbon on Selected Frames',
                    },
                    {
                      key: 'enable3DFlips' as const,
                      label: 'Occasional 3D Album Flip Transitions',
                    },
                    {
                      key: 'enableAmbientParticles' as const,
                      label: 'Gold Sparkles & Floating Hearts',
                    },
                    {
                      key: 'loopSlideshow' as const,
                      label: 'Auto-Loop Continuously (LED Wall Mode)',
                    },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between rounded-xl border border-champagne-300/15 bg-velvet-900/50 px-3 py-2.5 text-xs text-ivory-100"
                    >
                      <span>{item.label}</span>
                      <input
                        type="checkbox"
                        checked={draft[item.key]}
                        onChange={(e) =>
                          setDraft({ ...draft, [item.key]: e.target.checked })
                        }
                        className="h-4 w-4 accent-[#D9B05B]"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onApplySettings(draft, true);
                    onClose();
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-champagne-300/35 px-4 py-2.5 text-xs font-medium text-champagne-100 hover:bg-champagne-300/10"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Save &amp; Sync Drive
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-gradient-to-r from-[#C9983B] via-[#E8CC8C] to-[#CA8B84] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-velvet-950 shadow-lg transition hover:brightness-105 sm:text-sm"
                >
                  Apply Settings
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
