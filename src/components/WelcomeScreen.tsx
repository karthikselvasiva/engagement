import React from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Download,
  Loader2,
  Maximize2,
  Music,
  Play,
  Settings2,
  Sparkles,
} from 'lucide-react';
import { CoupleSignature } from './CoupleSignature';
import { FloralCorner, GoldenDivider } from './FloralOrnaments';
import type { DriveLoadResult } from '../types/slideshow';

interface WelcomeScreenProps {
  driveState: {
    loading: boolean;
    error: string | null;
    requiresOAuth?: boolean;
    result: DriveLoadResult | null;
  };
  isFullscreen: boolean;
  onStartSlideshow: () => void;
  onOpenSettings: () => void;
  onOpenVideoExport: () => void;
  onToggleFullscreen: () => void;
  onRetryDrive: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  driveState,
  isFullscreen,
  onStartSlideshow,
  onOpenSettings,
  onOpenVideoExport,
  onToggleFullscreen,
  onRetryDrive,
}) => {
  const photoCount = driveState.result?.photos.length ?? 0;
  const canStart = !driveState.loading && photoCount > 0;

  return (
    <section className="landscape-compact-shell luxury-scroll relative flex h-[100dvh] w-full flex-col items-center justify-center overflow-y-auto overflow-x-hidden bg-[radial-gradient(ellipse_at_top,_#341823_0%,_#1B0C12_52%,_#0F060A_100%)] px-4 py-6 sm:px-8">
      {/* Warm champagne & blush ambient spotlights */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[min(86vw,760px)] w-[min(86vw,760px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,_rgba(217,176,91,0.16)_0%,_rgba(202,139,132,0.08)_42%,_transparent_72%)] blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[min(90vw,640px)] -translate-x-1/2 rounded-full bg-blush-300/10 blur-3xl"
      />

      {/* Four animated floral corner ornaments */}
      <FloralCorner position="top-left" />
      <FloralCorner position="top-right" />
      <FloralCorner position="bottom-left" />
      <FloralCorner position="bottom-right" />

      {/* Subtle corner utility actions */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, delay: 0.4 }}
        className="absolute right-4 top-4 z-30 flex items-center gap-2 sm:right-6 sm:top-6"
      >
        {photoCount > 0 && (
          <button
            type="button"
            onClick={onOpenVideoExport}
            className="luxury-glass flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium tracking-wide text-champagne-100 transition hover:border-champagne-300/60 hover:text-white sm:px-3.5 sm:text-sm"
            title="Download Full Slideshow Video With Music"
          >
            <Download className="h-4 w-4 text-champagne-300" />
            <span className="hidden sm:inline">Download Video</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenSettings}
          className="luxury-glass flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium tracking-wide text-champagne-100 transition hover:border-champagne-300/60 hover:text-white sm:text-sm"
          title="Configure Google Drive & Music"
        >
          <Settings2 className="h-4 w-4 text-champagne-300" />
          <span className="hidden sm:inline">Drive &amp; Music</span>
        </button>
        <button
          type="button"
          onClick={onToggleFullscreen}
          className="luxury-glass flex h-9 w-9 items-center justify-center rounded-full text-champagne-100 transition hover:border-champagne-300/60 hover:text-white"
          title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          aria-label="Toggle Fullscreen"
        >
          <Maximize2 className="h-4 w-4 text-champagne-300" />
        </button>
      </motion.div>

      {/* Main invitation crest & content */}
      <div className="relative z-20 my-auto flex max-w-4xl flex-col items-center text-center">
        {/* Delicate ornamental crest */}
        <motion.div
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, ease: 'easeOut' }}
          className="landscape-compact-gap mb-3 inline-flex items-center gap-2 rounded-full border border-champagne-300/35 bg-velvet-900/55 px-4 py-1.5 backdrop-blur-md sm:mb-5"
        >
          <Sparkles className="h-3.5 w-3.5 text-champagne-300" />
          <span className="font-sans text-[0.65rem] uppercase tracking-[0.26em] text-champagne-200 sm:text-xs">
            A Luxury Cinematic Presentation
          </span>
          <Sparkles className="h-3.5 w-3.5 text-champagne-300" />
        </motion.div>

        {/* Opening headline */}
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.2, ease: 'easeOut' }}
          className="font-display text-[clamp(1.05rem,min(3vw,4.5dvh),2.1rem)] font-medium italic tracking-wide text-blush-100/95 drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)]"
        >
          &ldquo;Two Hearts, One Beautiful Beginning&rdquo;
        </motion.p>

        <GoldenDivider className="landscape-compact-gap my-3 sm:my-5" />

        {/* Couple Names with gold-foil brush reveal */}
        <CoupleSignature variant="hero" separator="heart" />

        {/* Subtitle */}
        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 1.05, ease: 'easeOut' }}
          className="landscape-compact-gap mt-4 font-display text-[clamp(1rem,min(2.7vw,4dvh),2rem)] font-semibold uppercase tracking-[0.24em] text-champagne-100/95 sm:mt-6"
        >
          Engagement Celebration
        </motion.h1>

        {/* Drive & photo readiness status */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.9, delay: 1.25 }}
          className="mt-5 min-h-[28px]"
        >
          {driveState.loading ? (
            <div className="inline-flex items-center gap-2 text-xs tracking-wider text-champagne-200/90 sm:text-sm">
              <Loader2 className="h-4 w-4 animate-spin text-champagne-300" />
              <span>Preparing engagement memories from Google Drive…</span>
            </div>
          ) : driveState.error ? (
            <div className="mx-auto flex max-w-lg flex-col items-center gap-2 rounded-2xl border border-rosegold-400/40 bg-velvet-900/80 px-4 py-3 text-xs text-blush-100 sm:text-sm">
              <div className="flex items-center gap-2 text-rosegold-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{driveState.error}</span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onRetryDrive}
                  className="rounded-full border border-champagne-300/40 px-3 py-1 text-xs text-champagne-100 hover:bg-champagne-400/15"
                >
                  Retry
                </button>
                {driveState.requiresOAuth ? (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="rounded-full bg-champagne-400/20 px-3 py-1 text-xs text-champagne-100 hover:bg-champagne-400/30"
                  >
                    Provide OAuth Token
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="rounded-full bg-champagne-400/20 px-3 py-1 text-xs text-champagne-100 hover:bg-champagne-400/30"
                  >
                    Drive Settings
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="font-sans text-xs tracking-[0.18em] text-champagne-200/80 sm:text-sm">
              {photoCount} Cherished Moments &bull;{' '}
              {driveState.result?.chapters.length ?? 5} Romantic Chapters
            </p>
          )}
        </motion.div>

        {/* Primary CTA: Start Slideshow */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 1.35 }}
          className="landscape-compact-gap mt-5 sm:mt-8"
        >
          <button
            type="button"
            disabled={!canStart}
            onClick={onStartSlideshow}
            className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full border border-champagne-200/70 bg-gradient-to-r from-[#C9983B] via-[#E8CC8C] to-[#CA8B84] px-7 py-3 font-display text-[clamp(0.95rem,min(2vw,3.8dvh),1.35rem)] font-semibold tracking-[0.12em] text-velvet-950 shadow-[0_12px_42px_rgba(217,176,91,0.38)] transition-all duration-300 hover:scale-[1.03] hover:shadow-[0_16px_54px_rgba(232,204,140,0.58)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:px-11 sm:py-[16px]"
          >
            {/* Light sweep effect */}
            <span
              aria-hidden="true"
              className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/45 to-transparent transition-transform duration-700 group-hover:translate-x-full"
            />
            <Play className="relative h-5 w-5 fill-velvet-950 text-velvet-950 transition-transform duration-300 group-hover:scale-110" />
            <span className="relative uppercase">Start Slideshow</span>
          </button>

          <p className="mt-3.5 flex items-center justify-center gap-1.5 text-[0.72rem] tracking-wider text-blush-200/75 sm:text-xs">
            <Music className="h-3.5 w-3.5 text-champagne-300/90" />
            <span>Romantic music begins automatically on start</span>
          </p>
        </motion.div>
      </div>
    </section>
  );
};
