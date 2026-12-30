import { useEffect, useState } from 'react';

export interface ViewportMetrics {
  width: number;
  height: number;
  isLandscape: boolean;
  isShortLandscape: boolean;
  isMobile: boolean;
}

function readViewport(): ViewportMetrics {
  const vv = typeof window !== 'undefined' ? window.visualViewport : null;
  const width = Math.round(vv?.width || (typeof window !== 'undefined' ? window.innerWidth : 1280));
  const height = Math.round(vv?.height || (typeof window !== 'undefined' ? window.innerHeight : 720));
  const isLandscape = width > height;
  return {
    width,
    height,
    isLandscape,
    isShortLandscape: isLandscape && height <= 540,
    isMobile: width < 640 || (isLandscape && height <= 540),
  };
}

export function useViewport(): ViewportMetrics {
  const [metrics, setMetrics] = useState<ViewportMetrics>(readViewport);

  useEffect(() => {
    const update = () => setMetrics(readViewport());

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, []);

  return metrics;
}
