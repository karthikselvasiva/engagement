import React from 'react';
import { motion } from 'framer-motion';
import { Home, RotateCcw, Sparkles } from 'lucide-react';
import { CoupleSignature } from './CoupleSignature';
import { FloralCorner, GoldenDivider } from './FloralOrnaments';

interface FinaleScreenProps {
  totalPhotos: number;
  onReplay: () => void;
  onReturnWelcome: () => void;
}

export const FinaleScreen: React.FC<FinaleScreenProps> = ({
  totalPhotos,
  onReplay,
  onReturnWelcome,
}) => {
  return (
    <section className="relative flex h-[100dvh] w-full flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_center,_#371724_0%,_#1A0B11_55%,_#0D0508_100%)] px-4 py-8 sm:px-8">
      {/* Warm golden halo & romantic floral ring (centered inside static flex wrapper) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.6, ease: 'easeOut' }}
          className="h-[min(85vw,680px)] w-[min(85vw,680px)] rounded-full border border-champagne-300/20 bg-[radial-gradient(circle,_rgba(232,204,140,0.16)_0%,_rgba(223,149,165,0.08)_46%,_transparent_72%)] shadow-[0_0_90px_rgba(217,176,91,0.18)]"
        />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 70, repeat: Infinity, ease: 'linear' }}
          className="h-[min(74vw,560px)] w-[min(74vw,560px)] rounded-full border border-dashed border-champagne-300/20"
        />
      </div>

      <FloralCorner position="top-left" />
      <FloralCorner position="top-right" />
      <FloralCorner position="bottom-left" />
      <FloralCorner position="bottom-right" />

      <div className="relative z-20 flex max-w-4xl flex-col items-center text-center">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1 }}
          className="mb-4 inline-flex items-center gap-2 rounded-full border border-champagne-300/35 bg-velvet-900/60 px-4 py-1.5 backdrop-blur-md"
        >
          <Sparkles className="h-3.5 w-3.5 text-champagne-300" />
          <span className="text-[0.68rem] uppercase tracking-[0.26em] text-champagne-200 sm:text-xs">
            {totalPhotos} Memories Celebrated
          </span>
          <Sparkles className="h-3.5 w-3.5 text-champagne-300" />
        </motion.div>

        <motion.blockquote
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.15, delay: 0.2 }}
          className="max-w-3xl font-display text-[clamp(1.4rem,3.4vw,2.65rem)] font-medium italic leading-snug text-ivory-50 drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)]"
        >
          &ldquo;Every Love Story Is Beautiful, But Ours Is Our Favourite ❤️&rdquo;
        </motion.blockquote>

        <GoldenDivider className="my-5 sm:my-7" />

        <CoupleSignature variant="finale" separator="ampersand" />

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 1.05 }}
          className="mt-5 font-display text-[clamp(1.2rem,2.6vw,1.95rem)] font-semibold uppercase tracking-[0.34em] text-blush-200 drop-shadow-[0_0_20px_rgba(247,215,221,0.45)]"
        >
          Together Forever
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 1.3 }}
          className="mt-8 flex flex-wrap items-center justify-center gap-3.5 sm:mt-10"
        >
          <button
            type="button"
            onClick={onReplay}
            className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full border border-champagne-200/70 bg-gradient-to-r from-[#C9983B] via-[#E8CC8C] to-[#CA8B84] px-8 py-3.5 font-display text-[clamp(1rem,1.8vw,1.25rem)] font-semibold uppercase tracking-[0.14em] text-velvet-950 shadow-[0_12px_36px_rgba(217,176,91,0.36)] transition hover:scale-[1.03] hover:shadow-[0_14px_48px_rgba(232,204,140,0.55)]"
          >
            <RotateCcw className="h-4 w-4 transition-transform duration-500 group-hover:-rotate-180" />
            <span>Replay Slideshow</span>
          </button>

          <button
            type="button"
            onClick={onReturnWelcome}
            className="luxury-glass inline-flex items-center gap-2 rounded-full px-6 py-3.5 font-sans text-xs font-medium uppercase tracking-[0.16em] text-champagne-100 transition hover:border-champagne-300/60 hover:text-white sm:text-sm"
          >
            <Home className="h-4 w-4 text-champagne-300" />
            <span>Welcome Screen</span>
          </button>
        </motion.div>
      </div>
    </section>
  );
};
