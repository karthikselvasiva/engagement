import type { ChapterDefinition, SlideshowSettings } from '../types/slideshow';

export const BRIDE_NAME = 'Hemalatha';
export const GROOM_NAME = 'Karthikselvasiva';

export const DEFAULT_DRIVE_FOLDER_URL =
  import.meta.env.VITE_GOOGLE_DRIVE_FOLDER_URL ||
  'https://drive.google.com/drive/folders/1VR9QtyLx0zJvb_MxF8jE4Heb-boLVvVv?usp=sharing';

export const DEFAULT_DRIVE_FOLDER_ID = '1VR9QtyLx0zJvb_MxF8jE4Heb-boLVvVv';

/**
 * Replace this placeholder with your royalty-free or licensed romantic music file URL
 * (for example: '/music/engagement-theme.mp3' or 'https://cdn.example.com/romantic-piano.mp3').
 * You can also paste or select a music file anytime inside the in-app Settings drawer.
 */
export const MUSIC_FILE_PLACEHOLDER = '[PASTE ROYALTY-FREE OR LICENSED MUSIC FILE URL]';

export const DEFAULT_MUSIC_URL =
  import.meta.env.VITE_BACKGROUND_MUSIC_URL || MUSIC_FILE_PLACEHOLDER;

export const ROMANTIC_CHAPTERS: ChapterDefinition[] = [
  {
    id: 'beginning',
    title: 'Our Beautiful Beginning',
    subtitle: 'Where two paths gracefully became one',
  },
  {
    id: 'engagement',
    title: 'The Engagement Moments',
    subtitle: 'Promises sealed with joy, grace & golden light',
  },
  {
    id: 'memories',
    title: 'Beautiful Memories',
    subtitle: 'Laughter, glances & cherished family warmth',
  },
  {
    id: 'together',
    title: 'Together Forever',
    subtitle: 'Hand in hand through every cherished season',
  },
  {
    id: 'new-chapter',
    title: 'A New Chapter Begins',
    subtitle: 'Stepping into eternity with love & blessings',
  },
];

export const DEFAULT_SETTINGS: SlideshowSettings = {
  driveFolderUrl: DEFAULT_DRIVE_FOLDER_URL,
  googleApiKey: '',
  googleOAuthToken: '',
  musicUrl: DEFAULT_MUSIC_URL,
  slideDurationMs: 6000, // 6 seconds (within the 5-7s cinematic range)
  showChapterInterludes: true,
  showCoupleOverlay: true,
  enable3DFlips: true,
  enableAmbientParticles: true,
  loopSlideshow: false,
};

export const SETTINGS_STORAGE_KEY = 'kahe_engagement_slideshow_settings_v1';

export function isConfiguredMusicUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.length > 0 &&
    trimmed !== MUSIC_FILE_PLACEHOLDER &&
    !trimmed.includes('[PASTE')
  );
}
