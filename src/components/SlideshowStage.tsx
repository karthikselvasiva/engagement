import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Flag,
  Loader2,
  Maximize2,
  Minimize2,
  Music2,
  Pause,
  Play,
  Settings2,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CoupleSignature } from './CoupleSignature';
import { FloralCorner, GoldenDivider } from './FloralOrnaments';
import { useScreenWakeLock } from '../hooks/useScreenWakeLock';
import { useViewport } from '../hooks/useViewport';
import type { MusicStateSnapshot } from '../services/musicEngine';
import type {
  ChapterSlice,
  DrivePhoto,
  FrameVariant,
  SlideshowSettings,
  TransitionStyle,
} from '../types/slideshow';

interface SlideshowStageProps {
  photos: DrivePhoto[];
  chapters: ChapterSlice[];
  settings: SlideshowSettings;
  isFullscreen: boolean;
  musicState: MusicStateSnapshot;
  onToggleMusicPlay: () => void;
  onSetMusicPlaying: (playing: boolean) => void;
  onNextTrack: () => void;
  onToggleMute: () => void;
  onChangeVolume: (vol: number) => void;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
  onOpenVideoExport: () => void;
  onFinishSlideshow: () => void;
}

const TRANSITION_SEQUENCE: TransitionStyle[] = [
  'crossfade',
  'kenBurns',
  'zoomIn',
  'slide',
  'blurDissolve',
  'fade',
  'flip3d',
];

const FRAME_VARIANTS: FrameVariant[] = [
  'champagneBevel',
  'rosegoldFiligree',
  'ivoryGallery',
  'botanicalHalo',
  'cinemaVelvet',
];

const FRAME_STYLES: Record<
  FrameVariant,
  {
    outerClass: string;
    innerClass: string;
  }
> = {
  champagneBevel: {
    outerClass:
      'border border-[#E8CC8C]/60 bg-gradient-to-br from-[#2B1720]/90 via-[#190C11]/95 to-[#2D1820]/90 shadow-[0_24px_80px_rgba(0,0,0,0.78),0_0_50px_rgba(217,176,91,0.22)]',
    innerClass: 'border border-[#F3E3BD]/35 bg-[#12080C]',
  },
  rosegoldFiligree: {
    outerClass:
      'border border-[#DFAFA9]/65 bg-gradient-to-br from-[#301821]/90 via-[#1A0D13]/95 to-[#261119]/90 shadow-[0_24px_80px_rgba(0,0,0,0.78),0_0_50px_rgba(202,139,132,0.24)]',
    innerClass: 'border border-[#F0D4D0]/35 bg-[#12080C]',
  },
  ivoryGallery: {
    outerClass:
      'border border-[#F7EDE0]/55 bg-gradient-to-br from-[#F7EDE0]/14 via-[#26141B]/95 to-[#F3E3BD]/14 shadow-[0_26px_80px_rgba(0,0,0,0.78),0_0_40px_rgba(253,248,240,0.16)]',
    innerClass: 'border border-[#FFF8EB]/30 bg-[#14090E]',
  },
  botanicalHalo: {
    outerClass:
      'border border-[#E8CC8C]/50 bg-gradient-to-b from-[#2A1520]/90 to-[#160A0F]/95 shadow-[0_24px_80px_rgba(0,0,0,0.78),0_0_55px_rgba(223,149,165,0.22)]',
    innerClass: 'border border-[#EEBAC5]/30 bg-[#12080C]',
  },
  cinemaVelvet: {
    outerClass:
      'border border-[#C9983B]/55 bg-[#170B10]/95 shadow-[0_28px_90px_rgba(0,0,0,0.85),0_0_55px_rgba(217,176,91,0.18)]',
    innerClass: 'border border-[#D9B05B]/30 bg-black/80',
  },
};

function getTransitionVariants(style: TransitionStyle, direction: number) {
  switch (style) {
    case 'zoomIn':
      return {
        initial: { opacity: 0, scale: 0.93 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 1.03 },
      };
    case 'slide':
      return {
        initial: { opacity: 0, x: direction >= 0 ? '5%' : '-5%', scale: 0.985 },
        animate: { opacity: 1, x: '0%', scale: 1 },
        exit: { opacity: 0, x: direction >= 0 ? '-5%' : '5%', scale: 0.985 },
      };
    case 'flip3d':
      return {
        initial: {
          opacity: 0,
          rotateY: direction >= 0 ? 16 : -16,
          scale: 0.95,
        },
        animate: { opacity: 1, rotateY: 0, scale: 1 },
        exit: {
          opacity: 0,
          rotateY: direction >= 0 ? -16 : 16,
          scale: 0.95,
        },
      };
    case 'blurDissolve':
      return {
        initial: { opacity: 0, filter: 'blur(12px)', scale: 1.015 },
        animate: { opacity: 1, filter: 'blur(0px)', scale: 1 },
        exit: { opacity: 0, filter: 'blur(10px)', scale: 0.985 },
      };
    case 'fade':
      return {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
      };
    case 'kenBurns':
    case 'crossfade':
    default:
      return {
        initial: { opacity: 0, scale: 0.98 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 1.01 },
      };
  }
}

export const SlideshowStage: React.FC<SlideshowStageProps> = ({
  photos,
  chapters,
  settings,
  isFullscreen,
  musicState,
  onToggleMusicPlay,
  onSetMusicPlaying,
  onNextTrack,
  onToggleMute,
  onChangeVolume,
  onToggleFullscreen,
  onOpenSettings,
  onOpenVideoExport,
  onFinishSlideshow,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isPaused, setIsPaused] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [presentationLockedHide, setPresentationLockedHide] = useState(false);
  const [chaptersDrawerOpen, setChaptersDrawerOpen] = useState(false);

  // Per-photo URL fallback & natural dimensions tracking
  const [fallbackStep, setFallbackStep] = useState(0);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailedAll, setImageFailedAll] = useState(false);
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(
    null
  );

  // Chapter interlude overlay (used on chapters 2..5 so photo #1 opens immediately)
  const [interludeChapter, setInterludeChapter] = useState<ChapterSlice | null>(
    null
  );
  const shownChaptersRef = useRef<Set<string>>(new Set());
  const hideTimerRef = useRef<number | null>(null);
  const touchStartX = useRef<number | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const currentPhoto = photos[currentIndex];
  const viewport = useViewport();
  const isScreenAwake = useScreenWakeLock(!isPaused);

  const toggleSlideshowPause = useCallback(() => {
    const nextPaused = !isPaused;
    setIsPaused(nextPaused);
    onSetMusicPlaying(!nextPaused);
    setControlsVisible(true);
  }, [isPaused, onSetMusicPlaying]);

  const currentChapter = useMemo(() => {
    return (
      chapters.find(
        (c) => currentIndex >= c.startIndex && currentIndex <= c.endIndex
      ) ?? chapters[0]
    );
  }, [chapters, currentIndex]);

  // Reset per-slide load state when index changes, pre-seeding aspect ratio from Drive metadata
  useEffect(() => {
    setFallbackStep(0);
    setImageFailedAll(false);
    if (currentPhoto?.width && currentPhoto?.height) {
      setDimensions({ w: currentPhoto.width, h: currentPhoto.height });
    } else {
      setDimensions(null);
    }
    // Check if preloaded image is already cached by the browser
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setDimensions({ w: el.naturalWidth, h: el.naturalHeight });
      setImageLoaded(true);
    } else {
      setImageLoaded(false);
    }
  }, [currentIndex, currentPhoto]);

  // Preload upcoming 3 photos for seamless cinema transitions
  useEffect(() => {
    if (photos.length === 0) return;
    const preloaded: HTMLImageElement[] = [];
    for (let offset = 1; offset <= 3; offset++) {
      const idx = currentIndex + offset;
      if (idx < photos.length) {
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.src = photos[idx].primaryUrl;
        preloaded.push(img);
      }
    }
    return () => {
      preloaded.forEach((img) => {
        img.src = '';
      });
    };
  }, [currentIndex, photos]);

  // Trigger brief poetic chapter title card when transitioning into chapters 2+
  useEffect(() => {
    if (!settings.showChapterInterludes || !currentChapter) {
      setInterludeChapter(null);
      return;
    }
    // Mark chapter 1 as seen without blocking photo #1 on start
    if (currentIndex === 0) {
      shownChaptersRef.current.add(currentChapter.chapter.id);
      setInterludeChapter(null);
      return;
    }
    if (
      currentIndex === currentChapter.startIndex &&
      !shownChaptersRef.current.has(currentChapter.chapter.id)
    ) {
      shownChaptersRef.current.add(currentChapter.chapter.id);
      setInterludeChapter(currentChapter);
      const timer = window.setTimeout(() => {
        setInterludeChapter(null);
      }, 2400);
      return () => clearTimeout(timer);
    }
  }, [currentChapter, currentIndex, settings.showChapterInterludes]);

  const goToNext = useCallback(() => {
    setDirection(1);
    setInterludeChapter(null);
    setCurrentIndex((prev) => {
      if (prev + 1 < photos.length) {
        return prev + 1;
      }
      if (settings.loopSlideshow) {
        shownChaptersRef.current.clear();
        return 0;
      }
      window.setTimeout(onFinishSlideshow, 80);
      return prev;
    });
  }, [onFinishSlideshow, photos.length, settings.loopSlideshow]);

  const goToPrev = useCallback(() => {
    setDirection(-1);
    setInterludeChapter(null);
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : 0));
  }, []);

  const jumpToIndex = useCallback(
    (targetIndex: number) => {
      setDirection(targetIndex >= currentIndex ? 1 : -1);
      setInterludeChapter(null);
      setCurrentIndex(Math.max(0, Math.min(photos.length - 1, targetIndex)));
      setChaptersDrawerOpen(false);
    },
    [currentIndex, photos.length]
  );

  // Auto-advance timer
  useEffect(() => {
    if (isPaused || photos.length === 0 || chaptersDrawerOpen) return;
    if (interludeChapter) return;

    const delay = imageFailedAll ? 2200 : settings.slideDurationMs;
    const timer = window.setTimeout(() => {
      goToNext();
    }, delay);

    return () => clearTimeout(timer);
  }, [
    chaptersDrawerOpen,
    currentIndex,
    goToNext,
    imageFailedAll,
    interludeChapter,
    isPaused,
    photos.length,
    settings.slideDurationMs,
  ]);

  // Auto-hide UI controls in presentation mode
  const revealControls = useCallback(() => {
    if (presentationLockedHide) return;
    setControlsVisible(true);
    if (hideTimerRef.current !== null) {
      clearTimeout(hideTimerRef.current);
    }
    if (!isPaused && !chaptersDrawerOpen) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 3600);
    }
  }, [chaptersDrawerOpen, isPaused, presentationLockedHide]);

  useEffect(() => {
    revealControls();
    return () => {
      if (hideTimerRef.current !== null) {
        clearTimeout(hideTimerRef.current);
      }
    };
  }, [revealControls]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        toggleSlideshowPause();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToPrev();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        onToggleFullscreen();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        onToggleMute();
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setPresentationLockedHide((locked) => {
          const next = !locked;
          setControlsVisible(!next);
          return next;
        });
      } else if (e.key === 'Escape') {
        setChaptersDrawerOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goToNext, goToPrev, onToggleFullscreen, onToggleMute, toggleSlideshowPause]);

  if (!currentPhoto) return null;

  const activeUrl =
    fallbackStep === 0
      ? currentPhoto.primaryUrl
      : currentPhoto.fallbackUrls[fallbackStep - 1] ?? currentPhoto.primaryUrl;

  const handleImageError = () => {
    if (fallbackStep < currentPhoto.fallbackUrls.length) {
      setFallbackStep((s) => s + 1);
    } else {
      setImageFailedAll(true);
      setImageLoaded(true);
    }
  };

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      setDimensions({ w: img.naturalWidth, h: img.naturalHeight });
    }
    setImageLoaded(true);
  };

  let transitionStyle =
    TRANSITION_SEQUENCE[currentIndex % TRANSITION_SEQUENCE.length];
  if (
    transitionStyle === 'flip3d' &&
    (!settings.enable3DFlips || currentIndex % 6 !== 5)
  ) {
    transitionStyle = 'kenBurns';
  }
  const transitionVariants = getTransitionVariants(transitionStyle, direction);

  const frameVariant = FRAME_VARIANTS[currentIndex % FRAME_VARIANTS.length];
  const frameTheme = FRAME_STYLES[frameVariant];

  const showCoupleOnThisFrame =
    settings.showCoupleOverlay &&
    !interludeChapter &&
    (currentIndex === currentChapter?.startIndex || currentIndex % 3 === 0);

  const aspectRatio = dimensions ? dimensions.w / dimensions.h : 4 / 3;

  const kenBurnsActive = transitionStyle === 'kenBurns';
  const overallProgress = ((currentIndex + 1) / photos.length) * 100;

  // Dynamic orientation-aware frame sizing (adapts cleanly to Portrait/Landscape on Mobile, Tablet, Laptop, TV)
  const outerPadPx = viewport.isShortLandscape
    ? 10
    : viewport.width < 640
      ? 14
      : 28;
  const topReserve = controlsVisible
    ? viewport.isShortLandscape
      ? 48
      : 68
    : 12;
  const bottomReserve = controlsVisible
    ? viewport.isShortLandscape
      ? 52
      : 74
    : 12;
  const ribbonReserve = showCoupleOnThisFrame
    ? viewport.isShortLandscape
      ? 38
      : 64
    : 0;

  const sideMargin = viewport.isShortLandscape
    ? 28
    : viewport.width < 640
      ? 20
      : 72;
  const availW = Math.max(180, viewport.width - sideMargin - outerPadPx);
  const availH = Math.max(
    110,
    viewport.height - topReserve - bottomReserve - ribbonReserve - outerPadPx - 10
  );

  let fittedW = availW;
  let fittedH = fittedW / aspectRatio;
  if (fittedH > availH) {
    fittedH = availH;
    fittedW = fittedH * aspectRatio;
  }
  fittedW = Math.round(fittedW);
  fittedH = Math.round(fittedH);

  return (
    <section
      onMouseMove={revealControls}
      onClick={() => {
        if (presentationLockedHide) {
          setPresentationLockedHide(false);
          setControlsVisible(true);
        } else {
          revealControls();
        }
      }}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
        const delta = endX - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(delta) > 55) {
          if (delta < 0) goToNext();
          else goToPrev();
        }
      }}
      className={`relative flex h-[100dvh] w-full flex-col overflow-hidden bg-velvet-950 select-none ${
        !controlsVisible ? 'cursor-none' : ''
      }`}
    >
      {/* Ambient full-bleed blurred photo aura */}
      <AnimatePresence mode="sync">
        <motion.div
          key={`bg-${currentPhoto.id}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.42 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.1, ease: 'easeInOut' }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {!imageFailedAll && (
            <img
              src={activeUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full scale-110 object-cover blur-[44px] brightness-[0.38] saturate-125"
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Cinema vignette */}
      <div
        aria-hidden="true"
        className="cinema-vignette pointer-events-none absolute inset-0 z-0"
      />

      {/* Corner florals */}
      <FloralCorner position="top-left" className="opacity-55" />
      <FloralCorner position="top-right" className="opacity-55" />
      <FloralCorner position="bottom-left" className="opacity-55" />
      <FloralCorner position="bottom-right" className="opacity-55" />

      {/* Top HUD bar (z-40 so chapter interludes never blur or obscure controls) */}
      <AnimatePresence>
        {controlsVisible && (
          <motion.header
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3 }}
            onClick={(e) => e.stopPropagation()}
            className={`pointer-events-none absolute inset-x-0 top-0 z-40 flex items-center justify-between gap-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] ${
              viewport.isShortLandscape ? 'py-2' : 'py-2.5 sm:px-6 sm:py-4'
            }`}
          >
            <div
              className="luxury-glass pointer-events-auto flex min-w-0 max-w-[50vw] items-center gap-1.5 rounded-full px-2.5 py-1 sm:max-w-md sm:gap-2.5 sm:px-4 sm:py-2"
              title={
                isScreenAwake
                  ? 'Screen Wake Lock active (screen stays on during slideshow)'
                  : undefined
              }
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-champagne-300" />
              <span className="truncate font-display text-xs font-semibold tracking-wide text-champagne-100 sm:text-base">
                {currentChapter?.chapter.title || 'Engagement Celebration'}
              </span>
              <span className="shrink-0 text-champagne-300/50">|</span>
              <span className="shrink-0 text-[0.68rem] tabular-nums tracking-wider text-champagne-200/85 sm:text-xs">
                {currentIndex + 1}/{photos.length}
              </span>
            </div>

            <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => setChaptersDrawerOpen((o) => !o)}
                className="luxury-glass flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-champagne-100 transition hover:border-champagne-300/60 sm:h-9 sm:px-3"
                title="Chapters"
              >
                <BookOpen className="h-3.5 w-3.5 text-champagne-300" />
                <span className="hidden md:inline">Chapters</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPresentationLockedHide(true);
                  setControlsVisible(false);
                }}
                className="luxury-glass flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-champagne-100 transition hover:border-champagne-300/60 sm:h-9 sm:px-3"
                title="Hide Controls for Projector/TV (Press H or Tap to restore)"
              >
                <EyeOff className="h-3.5 w-3.5 text-champagne-300" />
                <span className="hidden lg:inline">Presentation Mode</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsPaused(true);
                  onOpenVideoExport();
                }}
                className="luxury-glass flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-champagne-100 transition hover:border-champagne-300/60 sm:h-9 sm:px-3"
                title="Download Full Slideshow Video With Music"
                aria-label="Download slideshow video"
              >
                <Download className="h-3.5 w-3.5 text-champagne-300" />
                <span className="hidden md:inline">Video</span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="luxury-glass flex h-8 w-8 items-center justify-center rounded-full text-champagne-100 transition hover:border-champagne-300/60 sm:h-9 sm:w-9"
                title="Settings"
                aria-label="Open settings"
              >
                <Settings2 className="h-3.5 w-3.5 text-champagne-300 sm:h-4 sm:w-4" />
              </button>

              <button
                type="button"
                onClick={onFinishSlideshow}
                className="luxury-glass flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-blush-200 transition hover:border-rosegold-300/60 sm:h-9 sm:px-3"
                title="View Final Celebration Screen"
              >
                <Flag className="h-3.5 w-3.5 text-rosegold-300" />
                <span className="hidden sm:inline">Finale</span>
              </button>

              <button
                type="button"
                onClick={onToggleFullscreen}
                className="luxury-glass flex h-8 w-8 items-center justify-center rounded-full text-champagne-100 transition hover:border-champagne-300/60 sm:h-9 sm:w-9"
                title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
                aria-label="Toggle Fullscreen"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5 text-champagne-300 sm:h-4 sm:w-4" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5 text-champagne-300 sm:h-4 sm:w-4" />
                )}
              </button>
            </div>
          </motion.header>
        )}
      </AnimatePresence>

      {/* Main Centered Responsive Photo Stage (absolute layers allow silky crossfade with zero jump) */}
      <div
        className="relative z-20 flex-1 w-full"
        style={{ perspective: '1600px' }}
      >
        <AnimatePresence mode="sync">
          <motion.div
            key={currentPhoto.id}
            variants={transitionVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 flex flex-col items-center justify-center px-2 sm:px-6"
            style={{
              paddingTop: topReserve,
              paddingBottom: bottomReserve,
            }}
          >
            {/* Adaptive Luxury Frame */}
            <div
              className={`relative flex items-center justify-center rounded-xl transition-all duration-300 sm:rounded-[24px] ${frameTheme.outerClass}`}
              style={{
                padding: outerPadPx / 2,
              }}
            >
              {/* Delicate metallic corner brackets */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-2 top-2 h-2.5 w-2.5 border-l border-t border-champagne-200/70 sm:left-3.5 sm:top-3.5 sm:h-4 sm:w-4"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-2 top-2 h-2.5 w-2.5 border-r border-t border-champagne-200/70 sm:right-3.5 sm:top-3.5 sm:h-4 sm:w-4"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 left-2 h-2.5 w-2.5 border-b border-l border-champagne-200/70 sm:bottom-3.5 sm:left-3.5 sm:h-4 sm:w-4"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b border-r border-champagne-200/70 sm:bottom-3.5 sm:right-3.5 sm:h-4 sm:w-4"
              />

              {/* Inner gallery mat sized dynamically to exact viewport & orientation */}
              <div
                className={`relative flex items-center justify-center overflow-hidden rounded-lg sm:rounded-2xl ${frameTheme.innerClass}`}
                style={{
                  width: fittedW,
                  height: fittedH,
                }}
              >
                {/* Graceful loading shimmer */}
                {!imageLoaded && !imageFailedAll && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-velvet-950/90 p-4">
                    <Loader2 className="h-6 w-6 animate-spin text-champagne-300 sm:h-7 sm:w-7" />
                    <span className="font-display text-xs italic tracking-wider text-champagne-200/80 sm:text-sm">
                      Unveiling moment…
                    </span>
                  </div>
                )}

                {imageFailedAll ? (
                  <div className="flex flex-col items-center justify-center gap-2 px-6 py-8 text-center">
                    <Sparkles className="h-5 w-5 text-champagne-300/70" />
                    <p className="font-display text-base italic text-champagne-100 sm:text-lg">
                      {currentPhoto.name}
                    </p>
                    <p className="text-xs text-champagne-200/65">
                      Moment temporarily unavailable &bull; advancing softly…
                    </p>
                  </div>
                ) : (
                  <motion.img
                    ref={imgRef}
                    key={activeUrl}
                    src={activeUrl}
                    alt={`Karthikselvasiva and Hemalatha engagement moment ${currentIndex + 1}`}
                    referrerPolicy="no-referrer"
                    onLoad={handleImageLoad}
                    onError={handleImageError}
                    initial={
                      kenBurnsActive
                        ? { scale: 1.0, x: '-0.7%', y: '0%' }
                        : { scale: 1 }
                    }
                    animate={
                      kenBurnsActive
                        ? { scale: 1.045, x: '0.7%', y: '-0.4%' }
                        : { scale: 1 }
                    }
                    transition={{
                      duration: settings.slideDurationMs / 1000 + 0.6,
                      ease: 'easeInOut',
                    }}
                    className={`block h-full w-full object-contain transition-opacity duration-300 ${
                      imageLoaded ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                )}
              </div>
            </div>

            {/* Groom & Bride Ribbon positioned cleanly BELOW frame */}
            <AnimatePresence>
              {showCoupleOnThisFrame && (
                <div className={viewport.isShortLandscape ? 'mt-1' : 'mt-2 sm:mt-3'}>
                  <CoupleSignature variant="ribbon" />
                </div>
              )}
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Poetic Chapter Title Interlude Overlay (z-30, below z-40 HUD controls) */}
      <AnimatePresence>
        {interludeChapter && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55 }}
            className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-velvet-950/78 px-6 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 1.02 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="flex max-w-2xl flex-col items-center text-center"
            >
              <span className="text-[0.7rem] uppercase tracking-[0.34em] text-champagne-300/90 sm:text-xs">
                Chapter
              </span>
              <h2 className="mt-2 font-display text-[clamp(2rem,4.8vw,3.8rem)] font-semibold italic text-gold-foil drop-shadow-[0_6px_28px_rgba(0,0,0,0.7)]">
                {interludeChapter.chapter.title}
              </h2>
              <GoldenDivider className="my-4" />
              <p className="font-display text-[clamp(1rem,2.2vw,1.45rem)] italic text-blush-100/90">
                {interludeChapter.chapter.subtitle}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chapters Quick-Jump Drawer (z-50) */}
      <AnimatePresence>
        {chaptersDrawerOpen && (
          <motion.aside
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.25 }}
            onClick={(e) => e.stopPropagation()}
            className="luxury-glass luxury-scroll absolute right-3 top-14 z-50 max-h-[70dvh] w-[min(90vw,340px)] overflow-y-auto rounded-2xl p-3.5 sm:right-6 sm:top-16 sm:p-4"
          >
            <div className="mb-3 flex items-center justify-between border-b border-champagne-300/20 pb-2">
              <span className="font-display text-lg font-semibold text-champagne-100">
                Story Chapters
              </span>
              <span className="text-xs text-champagne-200/70">
                {photos.length} Photos
              </span>
            </div>
            <div className="space-y-2">
              {chapters.map((slice, idx) => {
                const active =
                  currentIndex >= slice.startIndex &&
                  currentIndex <= slice.endIndex;
                return (
                  <button
                    key={slice.chapter.id}
                    type="button"
                    onClick={() => jumpToIndex(slice.startIndex)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-champagne-300/70 bg-champagne-400/15'
                        : 'border-champagne-300/15 bg-velvet-950/45 hover:border-champagne-300/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[0.65rem] uppercase tracking-[0.2em] text-champagne-300">
                        Part {idx + 1}
                      </span>
                      <span className="text-[0.68rem] text-champagne-200/75">
                        #{slice.startIndex + 1}–{slice.endIndex + 1}
                      </span>
                    </div>
                    <p className="mt-0.5 font-display text-base font-semibold text-ivory-50">
                      {slice.chapter.title}
                    </p>
                    <p className="text-[0.7rem] text-champagne-200/70">
                      {slice.chapter.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Bottom Floating Control Pill (centered inside static inset-x-0 flex wrapper so Framer Motion y-translate never shifts it horizontally) */}
      <AnimatePresence>
        {controlsVisible && (
          <div
            className={`pointer-events-none absolute inset-x-0 z-40 flex justify-center px-2 pb-[env(safe-area-inset-bottom)] ${
              viewport.isShortLandscape ? 'bottom-1.5' : 'bottom-3 sm:bottom-5'
            }`}
          >
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 14 }}
              transition={{ duration: 0.3 }}
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-auto max-w-[calc(100vw-1rem)]"
            >
              <div className="luxury-glass flex items-center justify-center gap-0.5 rounded-full px-2 py-1 sm:gap-2 sm:px-4 sm:py-2">
                {/* Slideshow transport */}
                <button
                  type="button"
                  onClick={goToPrev}
                  disabled={currentIndex === 0}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-champagne-100 transition hover:bg-champagne-300/15 disabled:opacity-35 sm:h-9 sm:w-9"
                  title="Previous Photo (Left Arrow)"
                  aria-label="Previous photo"
                >
                  <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                </button>

                <button
                  type="button"
                  onClick={toggleSlideshowPause}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#E8CC8C] to-[#C9983B] text-velvet-950 shadow-[0_0_18px_rgba(217,176,91,0.45)] transition hover:scale-105 sm:h-10 sm:w-10"
                  title={
                    isPaused
                      ? 'Resume Slideshow (Space)'
                      : 'Pause Slideshow (Space)'
                  }
                  aria-label={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
                >
                  {isPaused ? (
                    <Play className="ml-0.5 h-4 w-4 fill-velvet-950" />
                  ) : (
                    <Pause className="h-4 w-4 fill-velvet-950" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={goToNext}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-champagne-100 transition hover:bg-champagne-300/15"
                  title="Next Photo (Right Arrow)"
                  aria-label="Next photo"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>

                <span
                  aria-hidden="true"
                  className="mx-1 h-5 w-[1px] shrink-0 bg-champagne-300/25"
                />

                {/* Background music controls */}
                <button
                  type="button"
                  onClick={onToggleMusicPlay}
                  className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs transition hover:bg-champagne-300/15 ${
                    musicState.isPlaying
                      ? 'text-champagne-100'
                      : 'text-champagne-200/60'
                  }`}
                  title={
                    musicState.playlist.length > 1
                      ? `${musicState.isPlaying ? 'Pause' : 'Play'} Music (${musicState.currentTrackIndex + 1}/${musicState.playlist.length}: ${musicState.currentTrackTitle})`
                      : `${musicState.isPlaying ? 'Pause' : 'Play'} Music (${musicState.currentTrackTitle})`
                  }
                  aria-label={musicState.isPlaying ? 'Pause Music' : 'Play Music'}
                >
                  <Music2
                    className={`h-3.5 w-3.5 ${
                      musicState.isPlaying
                        ? 'text-champagne-300'
                        : 'text-champagne-200/50'
                    }`}
                  />
                  <span className="hidden sm:inline">
                    {musicState.isPlaying
                      ? musicState.playlist.length > 1
                        ? `Song ${musicState.currentTrackIndex + 1}/${musicState.playlist.length}`
                        : 'Music On'
                      : 'Music Off'}
                  </span>
                </button>

                {musicState.playlist.length > 1 && (
                  <button
                    type="button"
                    onClick={onNextTrack}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-champagne-100 transition hover:bg-champagne-300/15"
                    title="Next Song"
                    aria-label="Next song"
                  >
                    <SkipForward className="h-3.5 w-3.5 text-champagne-300" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={onToggleMute}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-champagne-100 transition hover:bg-champagne-300/15"
                  title={musicState.isMuted ? 'Unmute (M)' : 'Mute (M)'}
                  aria-label={musicState.isMuted ? 'Unmute music' : 'Mute music'}
                >
                  {musicState.isMuted || musicState.volume === 0 ? (
                    <VolumeX className="h-4 w-4 text-rosegold-300" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-champagne-300" />
                  )}
                </button>

                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={musicState.isMuted ? 0 : musicState.volume}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  aria-label="Music volume"
                  className="luxury-slider hidden w-20 sm:block"
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Restore controls hint button when presentation mode locked */}
      {presentationLockedHide && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPresentationLockedHide(false);
            setControlsVisible(true);
          }}
          aria-label="Show controls"
          title="Show Controls (H)"
          className="fixed bottom-3 right-3 z-40 flex h-8 w-8 items-center justify-center rounded-full bg-black/20 text-champagne-200/30 opacity-0 transition hover:opacity-100"
        >
          <Eye className="h-4 w-4" />
        </button>
      )}

      {/* Subtle golden progress hairline */}
      {controlsVisible && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 z-40 h-[2px] bg-champagne-300/10"
        >
          <div
            className="h-full bg-gradient-to-r from-[#C9983B] via-[#F3E3BD] to-[#CA8B84] transition-all duration-500"
            style={{ width: `${overallProgress}%` }}
          />
        </div>
      )}
    </section>
  );
};
