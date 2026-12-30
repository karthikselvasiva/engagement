import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AmbientParticles } from './components/AmbientParticles';
import { FinaleScreen } from './components/FinaleScreen';
import { SettingsModal } from './components/SettingsModal';
import { SlideshowStage } from './components/SlideshowStage';
import { VideoExportModal } from './components/VideoExportModal';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
} from './config/slideshowConfig';
import { DriveApiError, loadDrivePhotos } from './services/googleDrive';
import {
  EngagementMusicEngine,
  type MusicStateSnapshot,
  type MusicTrack,
} from './services/musicEngine';
import type {
  DriveLoadResult,
  ScreenStage,
  SlideshowSettings,
} from './types/slideshow';

function loadInitialSettings(): SlideshowSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SlideshowSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function App() {
  const [stage, setStage] = useState<ScreenStage>('welcome');
  const [slideshowRunKey, setSlideshowRunKey] = useState(0);
  const [settings, setSettings] = useState<SlideshowSettings>(loadInitialSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [videoExportOpen, setVideoExportOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [driveState, setDriveState] = useState<{
    loading: boolean;
    error: string | null;
    requiresOAuth?: boolean;
    result: DriveLoadResult | null;
  }>({
    loading: true,
    error: null,
    requiresOAuth: false,
    result: null,
  });

  const musicEngineRef = useRef<EngagementMusicEngine | null>(null);
  if (!musicEngineRef.current) {
    musicEngineRef.current = new EngagementMusicEngine();
  }

  const [musicState, setMusicState] = useState<MusicStateSnapshot>(() =>
    musicEngineRef.current!.getSnapshot()
  );

  // Subscribe to music engine & sync music URL
  useEffect(() => {
    const engine = musicEngineRef.current!;
    const unsubscribe = engine.subscribe(setMusicState);
    engine.setSourceUrl(settings.musicUrl);
    return () => {
      unsubscribe();
    };
  }, [settings.musicUrl]);

  useEffect(() => {
    const engine = musicEngineRef.current;
    return () => {
      engine?.dispose();
    };
  }, []);

  // Load Google Drive photos
  const fetchPhotos = useCallback(
    async (activeSettings: SlideshowSettings) => {
      setDriveState((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const result = await loadDrivePhotos({
          folderUrl: activeSettings.driveFolderUrl,
          apiKey: activeSettings.googleApiKey,
          oauthToken: activeSettings.googleOAuthToken,
        });
        setDriveState({
          loading: false,
          error: null,
          requiresOAuth: false,
          result,
        });
      } catch (err) {
        setDriveState({
          loading: false,
          error:
            err instanceof Error
              ? err.message
              : 'Unable to load engagement photos from Google Drive.',
          requiresOAuth: err instanceof DriveApiError ? err.requiresOAuth : false,
          result: null,
        });
      }
    },
    []
  );

  useEffect(() => {
    void fetchPhotos(settings);
    // Only run initial fetch on mount; subsequent reloads happen explicitly via Settings/Retry
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on unsupported browsers (e.g. iOS Safari)
    }
  }, []);

  const handleStartSlideshow = useCallback(() => {
    setSlideshowRunKey((k) => k + 1);
    setStage('slideshow');
    // Start romantic music inside the user-click gesture with gentle fade-in
    void musicEngineRef.current?.playWithFadeIn(2200);
  }, []);

  const handleReplay = useCallback(() => {
    setSlideshowRunKey((k) => k + 1);
    setStage('slideshow');
    if (!musicEngineRef.current?.getSnapshot().isPlaying) {
      void musicEngineRef.current?.playWithFadeIn(1800);
    }
  }, []);

  const handleApplySettings = useCallback(
    (next: SlideshowSettings, reloadDrive: boolean) => {
      setSettings(next);
      try {
        // Persist settings (avoid saving ephemeral blob: object URLs across reloads)
        const persistable: SlideshowSettings = {
          ...next,
          musicUrl: next.musicUrl.startsWith('blob:')
            ? DEFAULT_SETTINGS.musicUrl
            : next.musicUrl,
        };
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(persistable));
      } catch {
        // Ignore storage quota errors
      }
      musicEngineRef.current?.setSourceUrl(next.musicUrl);
      if (reloadDrive) {
        void fetchPhotos(next);
      }
    },
    [fetchPhotos]
  );

  const handleUploadTracks = useCallback((tracks: MusicTrack[]) => {
    musicEngineRef.current?.setUploadedTracks(tracks);
  }, []);

  const handleClearUploadedTracks = useCallback(() => {
    musicEngineRef.current?.clearUploadedTracks();
  }, []);

  const photos = driveState.result?.photos ?? [];
  const chapters = driveState.result?.chapters ?? [];

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-velvet-950 text-ivory-50">
      <AmbientParticles
        enabled={settings.enableAmbientParticles}
        intensity={stage === 'finale' ? 'celebration' : 'soft'}
      />

      <AnimatePresence mode="wait">
        {stage === 'welcome' && (
          <motion.div
            key="welcome"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75 }}
            className="h-full w-full"
          >
            <WelcomeScreen
              driveState={driveState}
              isFullscreen={isFullscreen}
              onStartSlideshow={handleStartSlideshow}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenVideoExport={() => {
                void musicEngineRef.current?.pauseWithFadeOut(400);
                setVideoExportOpen(true);
              }}
              onToggleFullscreen={toggleFullscreen}
              onRetryDrive={() => void fetchPhotos(settings)}
            />
          </motion.div>
        )}

        {stage === 'slideshow' && photos.length > 0 && (
          <motion.div
            key={`slideshow-${slideshowRunKey}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85 }}
            className="h-full w-full"
          >
            <SlideshowStage
              photos={photos}
              chapters={chapters}
              settings={settings}
              isFullscreen={isFullscreen}
              musicState={musicState}
              onToggleMusicPlay={() => void musicEngineRef.current?.togglePlay()}
              onSetMusicPlaying={(playing) => {
                if (playing) {
                  void musicEngineRef.current?.playWithFadeIn(900);
                } else {
                  void musicEngineRef.current?.pauseWithFadeOut(500);
                }
              }}
              onNextTrack={() => musicEngineRef.current?.nextTrack()}
              onToggleMute={() => musicEngineRef.current?.toggleMute()}
              onChangeVolume={(vol) => musicEngineRef.current?.setVolume(vol)}
              onToggleFullscreen={toggleFullscreen}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenVideoExport={() => {
                void musicEngineRef.current?.pauseWithFadeOut(400);
                setVideoExportOpen(true);
              }}
              onFinishSlideshow={() => setStage('finale')}
            />
          </motion.div>
        )}

        {stage === 'finale' && (
          <motion.div
            key="finale"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9 }}
            className="h-full w-full"
          >
            <FinaleScreen
              totalPhotos={photos.length}
              onReplay={handleReplay}
              onOpenVideoExport={() => {
                void musicEngineRef.current?.pauseWithFadeOut(400);
                setVideoExportOpen(true);
              }}
              onReturnWelcome={() => {
                void musicEngineRef.current?.pauseWithFadeOut(600);
                setStage('welcome');
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        driveResult={driveState.result}
        musicState={musicState}
        onClose={() => setSettingsOpen(false)}
        onApplySettings={handleApplySettings}
        onUploadTracks={handleUploadTracks}
        onClearUploadedTracks={handleClearUploadedTracks}
        onSelectTrack={(index) => musicEngineRef.current?.selectTrack(index)}
      />

      <VideoExportModal
        open={videoExportOpen}
        photos={photos}
        chapters={chapters}
        musicState={musicState}
        showCoupleOverlay={settings.showCoupleOverlay}
        onClose={() => setVideoExportOpen(false)}
      />
    </main>
  );
}

export default App;
