import React from 'react';
import { motion } from 'framer-motion';

interface FloralCornerProps {
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  className?: string;
}

const POSITION_CLASSES: Record<FloralCornerProps['position'], string> = {
  'top-left': 'top-0 left-0',
  'top-right': 'top-0 right-0 -scale-x-100',
  'bottom-left': 'bottom-0 left-0 -scale-y-100',
  'bottom-right': 'bottom-0 right-0 -scale-x-100 -scale-y-100',
};

export const FloralCorner: React.FC<FloralCornerProps> = ({
  position,
  className = '',
}) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute z-20 select-none ${POSITION_CLASSES[position]} ${className}`}
    >
      <motion.svg
        viewBox="0 0 260 260"
        className="floral-corner-svg h-24 w-24 opacity-75 sm:h-36 sm:w-36 md:h-44 md:w-44 lg:h-52 lg:w-52"
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 0.78, scale: 1 }}
        transition={{ duration: 1.4, ease: 'easeOut' }}
      >
        <defs>
          <linearGradient id="champagnePetal" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDF4E3" stopOpacity="0.9" />
            <stop offset="55%" stopColor="#E8CC8C" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#CA8B84" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id="blushRose" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FCECEF" stopOpacity="0.88" />
            <stop offset="60%" stopColor="#EEBAC5" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#B56E68" stopOpacity="0.5" />
          </linearGradient>
          <linearGradient id="goldStem" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F3E3BD" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#C9983B" stopOpacity="0.3" />
          </linearGradient>
        </defs>

        <g className="origin-top-left animate-floral-sway">
          {/* Sweeping botanical vines */}
          <path
            d="M8,8 C52,18 96,42 152,22 C185,10 218,16 244,8"
            fill="none"
            stroke="url(#goldStem)"
            strokeWidth="1.4"
          />
          <path
            d="M8,8 C18,56 40,104 20,160 C10,192 16,222 8,246"
            fill="none"
            stroke="url(#goldStem)"
            strokeWidth="1.4"
          />
          <path
            d="M14,14 C64,46 102,78 148,74"
            fill="none"
            stroke="url(#goldStem)"
            strokeWidth="1"
            strokeDasharray="3 4"
          />

          {/* Delicate leaves along top */}
          <path
            d="M88,28 C102,12 122,12 132,26 C116,38 98,38 88,28 Z"
            fill="url(#champagnePetal)"
            opacity="0.6"
          />
          <path
            d="M148,22 C164,8 184,12 190,26 C172,34 156,32 148,22 Z"
            fill="url(#champagnePetal)"
            opacity="0.48"
          />
          {/* Leaves along side */}
          <path
            d="M28,94 C12,108 12,128 26,138 C38,122 38,104 28,94 Z"
            fill="url(#champagnePetal)"
            opacity="0.58"
          />
          <path
            d="M22,154 C10,170 12,190 26,196 C34,178 32,162 22,154 Z"
            fill="url(#champagnePetal)"
            opacity="0.45"
          />

          {/* Hero corner rose bloom */}
          <g transform="translate(46, 46)">
            <ellipse
              cx="0"
              cy="-18"
              rx="14"
              ry="20"
              fill="url(#blushRose)"
              transform="rotate(-14)"
            />
            <ellipse
              cx="16"
              cy="-4"
              rx="14"
              ry="20"
              fill="url(#blushRose)"
              transform="rotate(42)"
            />
            <ellipse
              cx="-16"
              cy="-4"
              rx="14"
              ry="20"
              fill="url(#blushRose)"
              transform="rotate(-54)"
            />
            <ellipse
              cx="8"
              cy="14"
              rx="13"
              ry="18"
              fill="url(#champagnePetal)"
              transform="rotate(112)"
            />
            <ellipse
              cx="-10"
              cy="12"
              rx="13"
              ry="18"
              fill="url(#champagnePetal)"
              transform="rotate(-118)"
            />
            <circle cx="0" cy="0" r="8" fill="#F3E3BD" opacity="0.92" />
            <circle cx="0" cy="0" r="4" fill="#D9B05B" />
          </g>

          {/* Secondary blossom */}
          <g transform="translate(106, 48) scale(0.62)">
            <circle cx="0" cy="-12" r="11" fill="url(#champagnePetal)" />
            <circle cx="11" cy="-2" r="11" fill="url(#blushRose)" />
            <circle cx="-11" cy="-2" r="11" fill="url(#blushRose)" />
            <circle cx="6" cy="10" r="10" fill="url(#champagnePetal)" />
            <circle cx="-6" cy="10" r="10" fill="url(#champagnePetal)" />
            <circle cx="0" cy="0" r="5" fill="#FFF8EB" />
          </g>

          {/* Side blossom */}
          <g transform="translate(48, 108) scale(0.56)">
            <circle cx="0" cy="-12" r="11" fill="url(#blushRose)" />
            <circle cx="11" cy="-2" r="11" fill="url(#champagnePetal)" />
            <circle cx="-11" cy="-2" r="11" fill="url(#champagnePetal)" />
            <circle cx="6" cy="10" r="10" fill="url(#blushRose)" />
            <circle cx="-6" cy="10" r="10" fill="url(#blushRose)" />
            <circle cx="0" cy="0" r="5" fill="#F3E3BD" />
          </g>

          {/* Gold pearl accents */}
          <circle cx="78" cy="64" r="2.2" fill="#F3E3BD" opacity="0.85" />
          <circle cx="132" cy="36" r="1.8" fill="#E8CC8C" opacity="0.75" />
          <circle cx="38" cy="136" r="2" fill="#F3E3BD" opacity="0.8" />
          <circle cx="188" cy="16" r="1.6" fill="#FCECEF" opacity="0.75" />
        </g>
      </motion.svg>
    </div>
  );
};

export const GoldenDivider: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div
    aria-hidden="true"
    className={`flex items-center justify-center gap-3 ${className}`}
  >
    <span className="h-[1px] w-12 bg-gradient-to-r from-transparent via-champagne-300/70 to-champagne-300 sm:w-20" />
    <svg
      viewBox="0 0 36 20"
      className="h-4 w-7 text-champagne-200"
      fill="none"
    >
      <path
        d="M18 2C19.6 6.2 22.8 8.4 27 10C22.8 11.6 19.6 13.8 18 18C16.4 13.8 13.2 11.6 9 10C13.2 8.4 16.4 6.2 18 2Z"
        fill="currentColor"
        fillOpacity="0.85"
      />
      <circle cx="4" cy="10" r="1.5" fill="currentColor" fillOpacity="0.65" />
      <circle cx="32" cy="10" r="1.5" fill="currentColor" fillOpacity="0.65" />
    </svg>
    <span className="h-[1px] w-12 bg-gradient-to-l from-transparent via-champagne-300/70 to-champagne-300 sm:w-20" />
  </div>
);
