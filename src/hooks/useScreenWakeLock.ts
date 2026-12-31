import { useEffect, useRef, useState } from 'react';

export function useScreenWakeLock(enabled: boolean): boolean {
  const [isAwake, setIsAwake] = useState(false);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);
  const fallbackVideoRef = useRef<HTMLVideoElement | null>(null);
  const fallbackStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!enabled) {
      setIsAwake(false);
      return;
    }

    let cancelled = false;

    const stopFallbackVideo = () => {
      if (fallbackVideoRef.current) {
        fallbackVideoRef.current.pause();
        fallbackVideoRef.current.srcObject = null;
        fallbackVideoRef.current.remove();
        fallbackVideoRef.current = null;
      }
      if (fallbackStreamRef.current) {
        fallbackStreamRef.current.getTracks().forEach((t) => t.stop());
        fallbackStreamRef.current = null;
      }
    };

    const startFallbackVideo = async () => {
      if (fallbackVideoRef.current) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 2;
        canvas.height = 2;
        const ctx = canvas.getContext('2d');
        ctx?.fillRect(0, 0, 2, 2);

        if (typeof canvas.captureStream !== 'function') return;
        const stream = canvas.captureStream(1);
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.loop = true;
        video.setAttribute('aria-hidden', 'true');
        video.style.position = 'fixed';
        video.style.width = '1px';
        video.style.height = '1px';
        video.style.opacity = '0.001';
        video.style.pointerEvents = 'none';
        video.style.bottom = '0';
        video.style.right = '0';
        video.srcObject = stream;
        document.body.appendChild(video);

        await video.play();
        if (cancelled) {
          video.pause();
          video.srcObject = null;
          video.remove();
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        fallbackStreamRef.current = stream;
        fallbackVideoRef.current = video;
        setIsAwake(true);
      } catch {
        stopFallbackVideo();
      }
    };

    const releaseWakeLock = async () => {
      if (sentinelRef.current) {
        try {
          if (!sentinelRef.current.released) {
            await sentinelRef.current.release();
          }
        } catch {
          // Ignore release failures
        }
        sentinelRef.current = null;
      }
      stopFallbackVideo();
    };

    const acquireWakeLock = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;

      if ('wakeLock' in navigator && navigator.wakeLock) {
        try {
          if (sentinelRef.current && !sentinelRef.current.released) {
            setIsAwake(true);
            return;
          }
          const sentinel = await navigator.wakeLock.request('screen');
          if (cancelled) {
            await sentinel.release().catch(() => {});
            return;
          }
          sentinelRef.current = sentinel;
          setIsAwake(true);
          sentinel.addEventListener('release', () => {
            if (sentinelRef.current === sentinel) {
              sentinelRef.current = null;
              if (!cancelled && document.visibilityState !== 'visible') {
                setIsAwake(false);
              }
            }
          });
          return;
        } catch {
          // Fall through to silent video fallback if Wake Lock request fails
        }
      }

      await startFallbackVideo();
    };

    void acquireWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !cancelled) {
        void acquireWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
      void releaseWakeLock();
      setIsAwake(false);
    };
  }, [enabled]);

  return isAwake;
}
