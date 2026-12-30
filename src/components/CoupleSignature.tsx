import React from 'react';
import { motion } from 'framer-motion';
import { BRIDE_NAME, GROOM_NAME } from '../config/slideshowConfig';

interface CoupleSignatureProps {
  variant?: 'hero' | 'ribbon' | 'finale';
  separator?: 'heart' | 'ampersand';
}

export const CoupleSignature: React.FC<CoupleSignatureProps> = ({
  variant = 'hero',
  separator = 'heart',
}) => {
  if (variant === 'ribbon') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none flex flex-col items-center text-center"
      >
        <div className="animate-gentle-float inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-4 py-1">
          <motion.span
            initial={{ clipPath: 'inset(0 100% 0 0)' }}
            animate={{ clipPath: 'inset(0 0% 0 0)' }}
            transition={{ duration: 1.15, ease: 'easeOut' }}
            className="font-script text-gold-foil text-[clamp(1.2rem,min(3.3vw,5.6dvh),2.7rem)] leading-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]"
          >
            {GROOM_NAME}
          </motion.span>

          <span
            aria-label="and"
            className="animate-heart-pulse inline-flex items-center justify-center text-[clamp(0.85rem,min(2vw,3.5dvh),1.45rem)]"
          >
            ❤️
          </span>

          <motion.span
            initial={{ clipPath: 'inset(0 100% 0 0)' }}
            animate={{ clipPath: 'inset(0 0% 0 0)' }}
            transition={{ duration: 1.25, delay: 0.2, ease: 'easeOut' }}
            className="font-script text-gold-foil text-[clamp(1.2rem,min(3.3vw,5.6dvh),2.7rem)] leading-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]"
          >
            {BRIDE_NAME}
          </motion.span>
        </div>

        {/* Animated golden underline */}
        <motion.div
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 1.1, delay: 0.35, ease: 'easeOut' }}
          className="mt-0.5 h-[1.5px] w-[min(70vw,300px)] origin-center bg-gradient-to-r from-transparent via-champagne-300 to-transparent shadow-[0_0_12px_rgba(217,176,91,0.6)]"
        />
      </motion.div>
    );
  }

  const isFinale = variant === 'finale';

  return (
    <div className="flex flex-col items-center text-center">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.1, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="animate-gentle-float flex flex-wrap items-center justify-center gap-x-3 gap-y-2 px-3 sm:gap-x-5"
      >
        <motion.span
          initial={{ clipPath: 'inset(0 100% 0 0)', opacity: 0.3 }}
          animate={{ clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
          transition={{ duration: 1.35, delay: 0.4, ease: [0.25, 1, 0.5, 1] }}
          className={`font-script text-gold-foil leading-none tracking-wide drop-shadow-[0_6px_28px_rgba(217,176,91,0.28)] ${
            isFinale
              ? 'text-[clamp(1.9rem,min(6vw,10dvh),5rem)]'
              : 'text-[clamp(2rem,min(6.4vw,10.5dvh),5.4rem)]'
          }`}
        >
          {GROOM_NAME}
        </motion.span>

        {separator === 'ampersand' ? (
          <motion.span
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, delay: 0.75 }}
            className="font-display text-[clamp(1.3rem,min(3.6vw,6dvh),3rem)] italic text-blush-200 drop-shadow-[0_0_16px_rgba(247,215,221,0.6)]"
          >
            &amp;
          </motion.span>
        ) : (
          <motion.span
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.7 }}
            className="animate-heart-pulse inline-flex items-center justify-center text-[clamp(1.25rem,min(3.4vw,5.5dvh),2.6rem)]"
          >
            ❤️
          </motion.span>
        )}

        <motion.span
          initial={{ clipPath: 'inset(0 100% 0 0)', opacity: 0.3 }}
          animate={{ clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
          transition={{ duration: 1.45, delay: 0.65, ease: [0.25, 1, 0.5, 1] }}
          className={`font-script text-gold-foil leading-none tracking-wide drop-shadow-[0_6px_28px_rgba(217,176,91,0.28)] ${
            isFinale
              ? 'text-[clamp(1.9rem,min(6vw,10dvh),5rem)]'
              : 'text-[clamp(2rem,min(6.4vw,10.5dvh),5.4rem)]'
          }`}
        >
          {BRIDE_NAME}
        </motion.span>
      </motion.div>

      {/* Animated golden flourish underline */}
      <motion.div
        initial={{ scaleX: 0, opacity: 0 }}
        animate={{ scaleX: 1, opacity: 1 }}
        transition={{ duration: 1.2, delay: 0.95, ease: 'easeOut' }}
        className="mt-3 flex items-center justify-center gap-2"
      >
        <span className="h-[1.5px] w-[clamp(5rem,20vw,15rem)] bg-gradient-to-r from-transparent via-champagne-300 to-champagne-200 shadow-[0_0_16px_rgba(232,204,140,0.6)]" />
        <span className="h-1.5 w-1.5 rotate-45 bg-champagne-200 shadow-[0_0_10px_#F3E3BD]" />
        <span className="h-[1.5px] w-[clamp(5rem,20vw,15rem)] bg-gradient-to-l from-transparent via-champagne-300 to-champagne-200 shadow-[0_0_16px_rgba(232,204,140,0.6)]" />
      </motion.div>
    </div>
  );
};
