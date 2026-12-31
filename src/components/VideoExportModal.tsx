import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Music2,
  Square,
  X,
} from 'lucide-react';
import {
  VIDEO_PRESETS,
  exportSlideshowVideo,
  type VideoExportProgress,
  type VideoExportResult,
  type VideoPresetId,
} from '../services/videoExporter';
import { useScreenWakeLock } from '../hooks/useScreenWakeLock';
import type { MusicStateSnapshot } from '../services/musicEngine';
import type { ChapterSlice, DrivePhoto } from '../types/slideshow';

interface VideoExportModalProps {
  open: boolean;
  photos: DrivePhoto[];
  chapters: ChapterSlice[];
  musicState: MusicStateSnapshot;
  showCoupleOverlay: boolean;
  onClose: () => void;
}

function formatDuration(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const VideoExportModal: React.FC<VideoExportModalProps> = ({
  open,
  photos,
  chapters,
  musicState,
  showCoupleOverlay,
  onClose,
}) => {
  const [preset, setPreset] = useState<VideoPresetId>('1080p-landscape');
  const [secondsPerPhoto, setSecondsPerPhoto] = useState<number>(3);
  const [rangeMode, setRangeMode] = useState<'all' | 'highlights' | 'custom'>('all');
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(Math.min(30, photos.length || 30));
  const [includeMusic, setIncludeMusic] = useState(true);
  const [includeIntroOutro, setIncludeIntroOutro] = useState(true);

  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<VideoExportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VideoExportResult | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  useScreenWakeLock(isExporting);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const stopEarlyFlagRef = useRef(false);

  useEffect(() => {
    if (photos.length > 0) {
      setRangeEnd((prev) => Math.min(photos.length, Math.max(1, prev)));
    }
  }, [photos.length]);

  useEffect(() => {
    return () => {
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
      }
      abortControllerRef.current?.abort();
    };
  }, [downloadUrl]);

  const selectedPhotos = useMemo(() => {
    if (photos.length === 0) return [];
    if (rangeMode === 'all') return photos;
    if (rangeMode === 'highlights') return photos.slice(0, Math.min(30, photos.length));
    const s = Math.max(1, Math.min(photos.length, rangeStart));
    const e = Math.max(s, Math.min(photos.length, rangeEnd));
    return photos.slice(s - 1, e);
  }, [photos, rangeEnd, rangeMode, rangeStart]);

  const estimatedDurationSec = useMemo(() => {
    const introOutro = includeIntroOutro ? 6.5 : 0;
    return Math.round(selectedPhotos.length * secondsPerPhoto + introOutro);
  }, [includeIntroOutro, secondsPerPhoto, selectedPhotos.length]);

  const triggerDownload = (url: string, fileName: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleStartExport = async () => {
    if (selectedPhotos.length === 0 || isExporting) return;

    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    setError(null);
    setResult(null);
    setIsExporting(true);
    stopEarlyFlagRef.current = false;

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const exportRes = await exportSlideshowVideo(
        {
          preset,
          secondsPerPhoto,
          photos: selectedPhotos,
          chapters,
          musicPlaylist: musicState.playlist,
          includeMusic,
          includeIntroOutro,
          showCoupleOverlay,
          previewCanvas: previewCanvasRef.current,
          signal: controller.signal,
          onProgress: (info) => setProgress(info),
        },
        { shouldStopEarly: () => stopEarlyFlagRef.current }
      );

      const url = URL.createObjectURL(exportRes.blob);
      setDownloadUrl(url);
      setResult(exportRes);
      triggerDownload(url, exportRes.fileName);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Video export cancelled.');
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to export slideshow video in this browser.'
        );
      }
    } finally {
      setIsExporting(false);
      abortControllerRef.current = null;
    }
  };

  const handleCancel = () => {
    if (isExporting) {
      abortControllerRef.current?.abort();
    } else {
      onClose();
    }
  };

  const presetDims = VIDEO_PRESETS[preset];
  const previewW = preset === '1080p-portrait' ? 180 : 320;
  const previewH = preset === '1080p-portrait' ? 320 : 180;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-4"
          onClick={() => {
            if (!isExporting) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.25 }}
            onClick={(e) => e.stopPropagation()}
            className="luxury-glass luxury-scroll relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-3xl p-5 text-ivory-100 sm:p-7"
          >
            <div className="mb-5 flex items-center justify-between border-b border-champagne-300/20 pb-3.5">
              <div className="flex items-center gap-2.5">
                <Film className="h-6 w-6 text-champagne-300" />
                <div>
                  <h2 className="font-display text-xl font-semibold text-gold-foil sm:text-2xl">
                    Download Slideshow Video (With Music)
                  </h2>
                  <p className="text-xs text-champagne-200/75">
                    Renders your full romantic presentation + looped music into a downloadable video
                  </p>
                </div>
              </div>
              {!isExporting && (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full border border-champagne-300/25 p-2 text-champagne-200 transition hover:border-champagne-300/60 hover:text-white"
                  aria-label="Close video export"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {!isExporting && !result && (
              <div className="space-y-4">
                {/* Format / Orientation */}
                <div className="rounded-2xl border border-champagne-300/20 bg-velvet-950/60 p-4">
                  <label className="block text-xs font-medium uppercase tracking-wider text-champagne-200">
                    Video Resolution &amp; Format
                  </label>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    {(Object.keys(VIDEO_PRESETS) as VideoPresetId[]).map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPreset(id)}
                        className={`rounded-xl border p-2.5 text-left text-xs transition ${
                          preset === id
                            ? 'border-champagne-300 bg-champagne-400/20 text-ivory-50'
                            : 'border-champagne-300/15 bg-velvet-900/50 text-champagne-200/80 hover:border-champagne-300/40'
                        }`}
                      >
                        <div className="font-semibold">
                          {id === '1080p-landscape'
                            ? '1080p Full HD'
                            : id === '720p-landscape'
                              ? '720p Fast HD'
                              : '1080p Vertical'}
                        </div>
                        <div className="mt-0.5 text-[0.68rem] opacity-75">
                          {VIDEO_PRESETS[id].width}×{VIDEO_PRESETS[id].height}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Scope & Timing */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-champagne-300/20 bg-velvet-950/60 p-4">
                    <label className="block text-xs font-medium uppercase tracking-wider text-champagne-200">
                      Photos to Include
                    </label>
                    <div className="mt-2 space-y-1.5 text-xs">
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          checked={rangeMode === 'all'}
                          onChange={() => setRangeMode('all')}
                          className="accent-[#D9B05B]"
                        />
                        <span>All Photos ({photos.length} photos)</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          checked={rangeMode === 'highlights'}
                          onChange={() => setRangeMode('highlights')}
                          className="accent-[#D9B05B]"
                        />
                        <span>Highlights (First 30 photos)</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          checked={rangeMode === 'custom'}
                          onChange={() => setRangeMode('custom')}
                          className="accent-[#D9B05B]"
                        />
                        <span>Custom Photo Range</span>
                      </label>
                    </div>
                    {rangeMode === 'custom' && (
                      <div className="mt-2.5 flex items-center gap-2 text-xs">
                        <input
                          type="number"
                          min={1}
                          max={photos.length}
                          value={rangeStart}
                          onChange={(e) => setRangeStart(Number(e.target.value))}
                          className="w-20 rounded-lg border border-champagne-300/25 bg-velvet-900 px-2 py-1 text-ivory-50"
                        />
                        <span>to</span>
                        <input
                          type="number"
                          min={rangeStart}
                          max={photos.length}
                          value={rangeEnd}
                          onChange={(e) => setRangeEnd(Number(e.target.value))}
                          className="w-20 rounded-lg border border-champagne-300/25 bg-velvet-900 px-2 py-1 text-ivory-50"
                        />
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-champagne-300/20 bg-velvet-950/60 p-4">
                    <label className="block text-xs font-medium uppercase tracking-wider text-champagne-200">
                      Pace per Photo
                    </label>
                    <div className="mt-2 flex gap-2">
                      {[2.5, 4, 6].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setSecondsPerPhoto(sec)}
                          className={`flex-1 rounded-xl border py-2 text-xs font-medium transition ${
                            secondsPerPhoto === sec
                              ? 'border-champagne-300 bg-champagne-400/20 text-ivory-50'
                              : 'border-champagne-300/15 bg-velvet-900/50 text-champagne-200/80'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>

                    <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={includeIntroOutro}
                        onChange={(e) => setIncludeIntroOutro(e.target.checked)}
                        className="accent-[#D9B05B]"
                      />
                      <span>Include Welcome &amp; Together Forever Titles</span>
                    </label>
                  </div>
                </div>

                {/* Audio track summary */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-champagne-300/20 bg-velvet-950/60 p-4 text-xs">
                  <div className="flex items-center gap-2.5">
                    <Music2 className="h-4 w-4 text-champagne-300" />
                    <div>
                      <div className="font-medium text-champagne-100">
                        {musicState.playlist.length > 0
                          ? `Music Loop Included (${musicState.playlist.length} song${musicState.playlist.length > 1 ? 's' : ''}: ${musicState.currentTrackTitle})`
                          : 'Music Included: Romantic Piano & Strings'}
                      </div>
                      <div className="text-[0.7rem] text-champagne-200/65">
                        Estimated video length: {formatDuration(estimatedDurationSec)} &bull;{' '}
                        {presetDims.width}×{presetDims.height}
                      </div>
                    </div>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={includeMusic}
                      onChange={(e) => setIncludeMusic(e.target.checked)}
                      className="accent-[#D9B05B]"
                    />
                    <span>Include Audio</span>
                  </label>
                </div>

                {error && (
                  <p className="rounded-xl border border-rosegold-400/40 bg-rosegold-500/10 p-3 text-xs text-blush-100">
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-full border border-champagne-300/25 px-5 py-2.5 text-xs text-champagne-200 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={selectedPhotos.length === 0}
                    onClick={() => void handleStartExport()}
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#C9983B] via-[#E8CC8C] to-[#CA8B84] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-velvet-950 shadow-lg transition hover:brightness-105 disabled:opacity-45 sm:text-sm"
                  >
                    <Download className="h-4 w-4" />
                    <span>Render &amp; Download Video</span>
                  </button>
                </div>
              </div>
            )}

            {/* Live Rendering State */}
            {isExporting && (
              <div className="flex flex-col items-center space-y-4 py-2 text-center">
                <div className="overflow-hidden rounded-2xl border border-champagne-300/35 bg-black shadow-2xl">
                  <canvas
                    ref={previewCanvasRef}
                    width={previewW}
                    height={previewH}
                    className="block max-w-full"
                  />
                </div>

                <div className="w-full max-w-md space-y-2">
                  <div className="flex items-center justify-between text-xs text-champagne-200">
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-champagne-300" />
                      {progress?.message || 'Preparing…'}
                    </span>
                    <span className="tabular-nums font-semibold">
                      {progress?.percent ?? 0}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-velvet-900">
                    <div
                      className="h-full bg-gradient-to-r from-[#C9983B] via-[#F3E3BD] to-[#CA8B84] transition-all duration-300"
                      style={{ width: `${progress?.percent ?? 0}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[0.7rem] text-champagne-200/70 tabular-nums">
                    <span>Elapsed: {formatDuration(progress?.elapsedSec ?? 0)}</span>
                    <span>Remaining: ~{formatDuration(progress?.etaSec ?? 0)}</span>
                  </div>
                </div>

                <p className="text-[0.7rem] text-champagne-200/65">
                  Keep this tab open while recording. You can save the video at any point below.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      stopEarlyFlagRef.current = true;
                    }}
                    className="inline-flex items-center gap-2 rounded-full border border-champagne-300/50 bg-champagne-400/15 px-5 py-2.5 text-xs font-medium text-champagne-100 hover:bg-champagne-400/25"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Stop &amp; Save Video Now</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="rounded-full border border-rosegold-300/30 px-4 py-2.5 text-xs text-blush-200 hover:bg-rosegold-400/15"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Export Completed */}
            {!isExporting && result && downloadUrl && (
              <div className="flex flex-col items-center space-y-4 py-4 text-center">
                <CheckCircle2 className="h-12 w-12 text-emerald-300" />
                <div>
                  <h3 className="font-display text-2xl font-semibold text-gold-foil">
                    Your Engagement Video Is Ready!
                  </h3>
                  <p className="mt-1 text-xs text-champagne-200/80">
                    {result.renderedPhotos} photos &bull; {formatDuration(result.durationSec)} &bull;{' '}
                    {(result.blob.size / (1024 * 1024)).toFixed(1)} MB ({result.extension.toUpperCase()})
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => triggerDownload(downloadUrl, result.fileName)}
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#C9983B] via-[#E8CC8C] to-[#CA8B84] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-velvet-950 shadow-lg hover:brightness-105 sm:text-sm"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download Video ({result.extension.toUpperCase()})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setResult(null);
                      setProgress(null);
                    }}
                    className="rounded-full border border-champagne-300/30 px-5 py-3 text-xs text-champagne-100 hover:bg-champagne-300/10"
                  >
                    Export Another Version
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
