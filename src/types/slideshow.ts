export type ScreenStage = 'welcome' | 'slideshow' | 'finale';

export type TransitionStyle =
  | 'crossfade'
  | 'zoomIn'
  | 'kenBurns'
  | 'slide'
  | 'flip3d'
  | 'blurDissolve'
  | 'fade';

export type FrameVariant =
  | 'champagneBevel'
  | 'rosegoldFiligree'
  | 'ivoryGallery'
  | 'botanicalHalo'
  | 'cinemaVelvet';

export interface DrivePhoto {
  id: string;
  name: string;
  mimeType: string;
  width?: number;
  height?: number;
  chapterTitle?: string;
  primaryUrl: string;
  fallbackUrls: string[];
}

export interface ChapterDefinition {
  id: string;
  title: string;
  subtitle: string;
}

export interface ChapterSlice {
  chapter: ChapterDefinition;
  startIndex: number;
  endIndex: number; // inclusive
  count: number;
}

export interface DriveLoadResult {
  photos: DrivePhoto[];
  source: 'api-v3-server' | 'api-v3-client';
  folderTitle: string;
  hasCategorizedFolders: boolean;
  chapters: ChapterSlice[];
  requiresOAuth?: boolean;
  notice?: string;
}

export interface SlideshowSettings {
  driveFolderUrl: string;
  googleApiKey: string;
  googleOAuthToken: string;
  musicUrl: string;
  slideDurationMs: number;
  showChapterInterludes: boolean;
  showCoupleOverlay: boolean;
  enable3DFlips: boolean;
  enableAmbientParticles: boolean;
  loopSlideshow: boolean;
}
