import { BRIDE_NAME, GROOM_NAME } from '../config/slideshowConfig';
import type { ChapterSlice, DrivePhoto } from '../types/slideshow';
import type { MusicTrack } from './musicEngine';

export type VideoPresetId = '1080p-landscape' | '720p-landscape' | '1080p-portrait';

export interface VideoExportOptions {
  preset: VideoPresetId;
  secondsPerPhoto: number;
  photos: DrivePhoto[];
  chapters: ChapterSlice[];
  musicPlaylist: MusicTrack[];
  includeMusic: boolean;
  includeIntroOutro: boolean;
  showCoupleOverlay: boolean;
  previewCanvas?: HTMLCanvasElement | null;
  signal?: AbortSignal;
  onProgress?: (info: VideoExportProgress) => void;
}

export interface VideoExportProgress {
  phase: 'preparing' | 'rendering' | 'finalizing';
  message: string;
  currentPhotoIndex: number;
  totalPhotos: number;
  percent: number;
  elapsedSec: number;
  etaSec: number;
}

export interface VideoExportResult {
  blob: Blob;
  mimeType: string;
  extension: 'mp4' | 'webm';
  fileName: string;
  durationSec: number;
  renderedPhotos: number;
}

interface PresetConfig {
  width: number;
  height: number;
  fps: number;
  videoBitsPerSecond: number;
  label: string;
}

export const VIDEO_PRESETS: Record<VideoPresetId, PresetConfig> = {
  '1080p-landscape': {
    width: 1920,
    height: 1080,
    fps: 30,
    videoBitsPerSecond: 6_500_000,
    label: 'Full HD 1080p (16:9 TV / Projector)',
  },
  '720p-landscape': {
    width: 1280,
    height: 720,
    fps: 30,
    videoBitsPerSecond: 4_000_000,
    label: 'HD 720p (Fast Export 16:9)',
  },
  '1080p-portrait': {
    width: 1080,
    height: 1920,
    fps: 30,
    videoBitsPerSecond: 6_000_000,
    label: 'Vertical 1080x1920 (Reels / Mobile)',
  },
};

export function pickSupportedRecorderFormat(): {
  mimeType: string;
  extension: 'mp4' | 'webm';
} {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video recording is not supported in this browser.');
  }

  const candidates: Array<{ mimeType: string; extension: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1,mp4a', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];

  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }

  return { mimeType: 'video/webm', extension: 'webm' };
}

async function fetchPhotoBitmap(photo: DrivePhoto): Promise<ImageBitmap | null> {
  const urls = [
    photo.primaryUrl,
    ...photo.fallbackUrls,
    `/api/drive/image?id=${encodeURIComponent(photo.id)}`,
  ];

  for (const url of urls) {
    try {
      const res = await fetch(url, { mode: 'cors' });
      if (!res.ok) continue;
      const blob = await res.blob();
      if (!blob.type.startsWith('image/')) continue;
      return await createImageBitmap(blob);
    } catch {
      // Try next fallback URL
    }
  }

  return null;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawSparkles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  alpha = 1
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const count = 34;
  for (let i = 0; i < count; i++) {
    const seed = i * 137.508;
    const x = ((Math.sin(seed) * 0.5 + 0.5) * width + timeSec * (12 + (i % 7) * 3)) % width;
    const y =
      ((Math.cos(seed * 1.3) * 0.5 + 0.5) * height - timeSec * (16 + (i % 5) * 4) + height * 10) %
      height;
    const twinkle = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(timeSec * 2.4 + i));
    const radius = 1.6 + (i % 4) * 0.9;

    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius * 3.2);
    grad.addColorStop(0, `rgba(248, 230, 184, ${twinkle})`);
    grad.addColorStop(1, 'rgba(248, 230, 184, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawVelvetBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
) {
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.44,
    width * 0.06,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78
  );
  grad.addColorStop(0, '#361925');
  grad.addColorStop(0.55, '#1B0C12');
  grad.addColorStop(1, '#0D0508');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

function drawGoldenDivider(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfSpan: number,
  alpha = 1
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const grad = ctx.createLinearGradient(cx - halfSpan, cy, cx + halfSpan, cy);
  grad.addColorStop(0, 'rgba(232, 204, 140, 0)');
  grad.addColorStop(0.5, 'rgba(243, 227, 189, 0.92)');
  grad.addColorStop(1, 'rgba(232, 204, 140, 0)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - halfSpan, cy);
  ctx.lineTo(cx + halfSpan, cy);
  ctx.stroke();

  ctx.fillStyle = '#F3E3BD';
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-4, -4, 8, 8);
  ctx.restore();
}

function drawTitleCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  alpha: number,
  kind: 'intro' | 'finale'
) {
  drawVelvetBackdrop(ctx, width, height);
  drawSparkles(ctx, width, height, timeSec, alpha);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const scale = Math.min(width, height) / 1080;
  const cx = width / 2;
  const cy = height / 2;

  // Outer golden border accent
  const pad = Math.round(36 * scale);
  ctx.strokeStyle = 'rgba(232, 204, 140, 0.28)';
  ctx.lineWidth = 1.5;
  drawRoundedRectPath(ctx, pad, pad, width - pad * 2, height - pad * 2, 24 * scale);
  ctx.stroke();

  // Gold foil gradient for couple names
  const nameGrad = ctx.createLinearGradient(cx - 320 * scale, cy, cx + 320 * scale, cy);
  nameGrad.addColorStop(0, '#C9983B');
  nameGrad.addColorStop(0.5, '#FFF4D8');
  nameGrad.addColorStop(1, '#DFAFA9');

  if (kind === 'intro') {
    ctx.fillStyle = '#F7D7DD';
    ctx.font = `italic 500 ${Math.round(38 * scale)}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText('"Two Hearts, One Beautiful Beginning"', cx, cy - 115 * scale);

    drawGoldenDivider(ctx, cx, cy - 62 * scale, 180 * scale, alpha);

    ctx.fillStyle = nameGrad;
    ctx.font = `400 ${Math.round(88 * scale)}px "Great Vibes", cursive, Georgia, serif`;
    ctx.fillText(`${GROOM_NAME}  ❤️  ${BRIDE_NAME}`, cx, cy + 16 * scale);

    drawGoldenDivider(ctx, cx, cy + 88 * scale, 220 * scale, alpha);

    ctx.fillStyle = '#F3E3BD';
    ctx.font = `600 ${Math.round(32 * scale)}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText('E N G A G E M E N T   C E L E B R A T I O N', cx, cy + 145 * scale);
  } else {
    ctx.fillStyle = '#FDF8F0';
    ctx.font = `italic 500 ${Math.round(38 * scale)}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(
      '"Every Love Story Is Beautiful, But Ours Is Our Favourite ❤️"',
      cx,
      cy - 115 * scale
    );

    drawGoldenDivider(ctx, cx, cy - 58 * scale, 180 * scale, alpha);

    ctx.fillStyle = nameGrad;
    ctx.font = `400 ${Math.round(82 * scale)}px "Great Vibes", cursive, Georgia, serif`;
    ctx.fillText(`${GROOM_NAME}  &  ${BRIDE_NAME}`, cx, cy + 18 * scale);

    drawGoldenDivider(ctx, cx, cy + 86 * scale, 220 * scale, alpha);

    ctx.fillStyle = '#F7D7DD';
    ctx.font = `600 ${Math.round(34 * scale)}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText('T O G E T H E R   F O R E V E R', cx, cy + 145 * scale);
  }

  ctx.restore();
}

function drawPhotoSlideLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bitmap: ImageBitmap | null,
  alpha: number,
  progress: number, // 0..1 across this slide
  chapterTitle: string,
  showCoupleRibbon: boolean
) {
  if (alpha <= 0.005) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  const scale = Math.min(width, height) / 1080;

  if (bitmap) {
    // 1. Soft blurred ambient aura background
    ctx.save();
    if (typeof ctx.filter === 'string') {
      ctx.filter = 'blur(34px) brightness(0.36) saturate(1.25)';
    }
    const bgScale = Math.max(width / bitmap.width, height / bitmap.height) * 1.08;
    const bgW = bitmap.width * bgScale;
    const bgH = bitmap.height * bgScale;
    ctx.drawImage(bitmap, (width - bgW) / 2, (height - bgH) / 2, bgW, bgH);
    ctx.restore();

    // Subtle dark radial vignette over blurred background
    const vig = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.2,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    vig.addColorStop(0, 'rgba(18, 8, 12, 0.12)');
    vig.addColorStop(1, 'rgba(12, 5, 8, 0.82)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    // 2. Calculate responsive centered frame bounds (never crops faces)
    const topMargin = Math.round(74 * scale);
    const bottomMargin = showCoupleRibbon
      ? Math.round(108 * scale)
      : Math.round(52 * scale);
    const sideMargin = Math.round(64 * scale);
    const framePad = Math.round(14 * scale);

    const availW = Math.max(200, width - sideMargin * 2 - framePad * 2);
    const availH = Math.max(
      200,
      height - topMargin - bottomMargin - framePad * 2
    );

    const imgAspect = bitmap.width / bitmap.height;
    let drawW = availW;
    let drawH = drawW / imgAspect;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * imgAspect;
    }

    const innerX = (width - drawW) / 2;
    const innerY = topMargin + (availH - drawH) / 2 + framePad;

    // Outer luxury champagne frame
    const outerX = innerX - framePad;
    const outerY = innerY - framePad;
    const outerW = drawW + framePad * 2;
    const outerH = drawH + framePad * 2;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 42 * scale;
    ctx.fillStyle = 'rgba(28, 13, 19, 0.94)';
    drawRoundedRectPath(ctx, outerX, outerY, outerW, outerH, 20 * scale);
    ctx.fill();
    ctx.restore();

    const borderGrad = ctx.createLinearGradient(
      outerX,
      outerY,
      outerX + outerW,
      outerY + outerH
    );
    borderGrad.addColorStop(0, 'rgba(243, 227, 189, 0.78)');
    borderGrad.addColorStop(0.5, 'rgba(217, 176, 91, 0.55)');
    borderGrad.addColorStop(1, 'rgba(223, 175, 169, 0.78)');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = Math.max(1.5, 2.2 * scale);
    drawRoundedRectPath(ctx, outerX, outerY, outerW, outerH, 20 * scale);
    ctx.stroke();

    // Inner clipped mat with gentle Ken Burns zoom (stays strictly inside frame)
    ctx.save();
    drawRoundedRectPath(ctx, innerX, innerY, drawW, drawH, 12 * scale);
    ctx.clip();

    const kenScale = 1 + progress * 0.04;
    const kbW = drawW * kenScale;
    const kbH = drawH * kenScale;
    const kbX = innerX - (kbW - drawW) / 2;
    const kbY = innerY - (kbH - drawH) / 2;
    ctx.drawImage(bitmap, kbX, kbY, kbW, kbH);
    ctx.restore();

    // Couple name ribbon cleanly below the frame
    if (showCoupleRibbon) {
      const ribbonY = outerY + outerH + Math.round(42 * scale);
      const ribbonGrad = ctx.createLinearGradient(
        width / 2 - 240 * scale,
        ribbonY,
        width / 2 + 240 * scale,
        ribbonY
      );
      ribbonGrad.addColorStop(0, '#C9983B');
      ribbonGrad.addColorStop(0.5, '#FFF4D8');
      ribbonGrad.addColorStop(1, '#DFAFA9');

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = ribbonGrad;
      ctx.font = `400 ${Math.round(46 * scale)}px "Great Vibes", cursive, Georgia, serif`;
      ctx.fillText(`${GROOM_NAME}  ❤️  ${BRIDE_NAME}`, width / 2, ribbonY);

      drawGoldenDivider(
        ctx,
        width / 2,
        ribbonY + Math.round(28 * scale),
        Math.round(140 * scale),
        alpha * 0.9
      );
    }
  }

  // Subtle chapter badge at top-left
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(243, 227, 189, 0.85)';
  ctx.font = `600 ${Math.round(24 * scale)}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillText(`✦  ${chapterTitle}`, Math.round(38 * scale), Math.round(36 * scale));

  ctx.restore();
}

async function setupExportAudio(
  audioCtx: AudioContext,
  dest: MediaStreamAudioDestinationNode,
  musicPlaylist: MusicTrack[],
  totalDurationSec: number
): Promise<() => void> {
  const masterGain = audioCtx.createGain();
  masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
  masterGain.gain.linearRampToValueAtTime(0.85, audioCtx.currentTime + 1.4);

  const fadeOutStart = Math.max(1.5, totalDurationSec - 2.4);
  masterGain.gain.setValueAtTime(0.85, audioCtx.currentTime + fadeOutStart);
  masterGain.gain.linearRampToValueAtTime(
    0.0001,
    audioCtx.currentTime + totalDurationSec
  );
  masterGain.connect(dest);

  const decodedBuffers: AudioBuffer[] = [];
  for (const track of musicPlaylist) {
    try {
      const response = await fetch(track.url);
      if (!response.ok) continue;
      const arr = await response.arrayBuffer();
      const buffer = await audioCtx.decodeAudioData(arr);
      decodedBuffers.push(buffer);
    } catch {
      // Skip track if unreadable
    }
  }

  const activeSources: AudioBufferSourceNode[] = [];
  let synthTimer: number | null = null;

  if (decodedBuffers.length > 0) {
    // Schedule all playlist songs sequentially in a continuous loop covering totalDurationSec
    let cursorTime = audioCtx.currentTime;
    const endTime = audioCtx.currentTime + totalDurationSec + 1;
    let idx = 0;

    while (cursorTime < endTime) {
      const buf = decodedBuffers[idx % decodedBuffers.length];
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(masterGain);
      src.start(cursorTime);
      const stopAt = Math.min(endTime, cursorTime + buf.duration);
      src.stop(stopAt);
      activeSources.push(src);

      cursorTime += buf.duration;
      idx += 1;
    }
  } else {
    // Fallback Web Audio romantic piano & strings directly into MediaStreamDestination
    const progression = [
      { pad: [174.61, 261.63, 329.63], arp: [349.23, 440.0, 523.25, 659.25] },
      { pad: [164.81, 261.63, 392.0], arp: [329.63, 392.0, 523.25, 659.25] },
      { pad: [146.83, 220.0, 329.63], arp: [293.66, 349.23, 440.0, 523.25] },
      { pad: [116.54, 220.0, 293.66], arp: [233.08, 349.23, 440.0, 587.33] },
    ];
    let step = 0;

    const triggerBar = () => {
      const chord = progression[step % progression.length];
      step += 1;
      const t0 = audioCtx.currentTime;
      for (const freq of chord.pad) {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.06, t0 + 1.0);
        g.gain.exponentialRampToValueAtTime(0.0005, t0 + 4.1);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(t0);
        osc.stop(t0 + 4.15);
      }
      chord.arp.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0 + i * 0.65);
        g.gain.setValueAtTime(0.0001, t0 + i * 0.65);
        g.gain.linearRampToValueAtTime(0.08, t0 + i * 0.65 + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0005, t0 + i * 0.65 + 2.6);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(t0 + i * 0.65);
        osc.stop(t0 + i * 0.65 + 2.65);
      });
    };

    triggerBar();
    synthTimer = window.setInterval(triggerBar, 4000);
  }

  return () => {
    if (synthTimer !== null) clearInterval(synthTimer);
    for (const s of activeSources) {
      try {
        s.stop();
      } catch {
        // already stopped
      }
    }
  };
}

export async function exportSlideshowVideo(
  options: VideoExportOptions,
  stopEarlyController?: { shouldStopEarly: () => boolean }
): Promise<VideoExportResult> {
  const {
    preset,
    secondsPerPhoto,
    photos,
    chapters,
    musicPlaylist,
    includeMusic,
    includeIntroOutro,
    showCoupleOverlay,
    previewCanvas,
    signal,
    onProgress,
  } = options;

  if (photos.length === 0) {
    throw new Error('No photos available to export.');
  }

  const presetCfg = VIDEO_PRESETS[preset];
  const { mimeType, extension } = pickSupportedRecorderFormat();

  const canvas = document.createElement('canvas');
  canvas.width = presetCfg.width;
  canvas.height = presetCfg.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize 2D canvas context for video export.');
  }

  const introSec = includeIntroOutro ? 3.0 : 0;
  const finaleSec = includeIntroOutro ? 3.5 : 0;
  const crossfadeSec = Math.min(0.75, secondsPerPhoto * 0.35);
  const totalPhotosSec = photos.length * secondsPerPhoto;
  const totalDurationSec = introSec + totalPhotosSec + finaleSec;

  onProgress?.({
    phase: 'preparing',
    message: includeMusic
      ? 'Decoding background music & preparing HD canvas…'
      : 'Preparing HD video canvas…',
    currentPhotoIndex: 0,
    totalPhotos: photos.length,
    percent: 1,
    elapsedSec: 0,
    etaSec: Math.round(totalDurationSec),
  });

  // Setup Web Audio stream when music is included
  let audioCtx: AudioContext | null = null;
  let stopAudioFn: (() => void) | null = null;
  const canvasStream = canvas.captureStream(presetCfg.fps);
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  if (includeMusic) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    const dest = audioCtx.createMediaStreamDestination();
    stopAudioFn = await setupExportAudio(
      audioCtx,
      dest,
      musicPlaylist,
      totalDurationSec
    );
    combinedTracks.push(...dest.stream.getAudioTracks());
  }

  const combinedStream = new MediaStream(combinedTracks);
  const chunks: Blob[] = [];
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: presetCfg.videoBitsPerSecond,
  });

  const recorderStopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  // Preload first 2 photos before starting recorder
  const bitmapCache = new Map<number, ImageBitmap | null>();
  const loadingInFlight = new Map<number, Promise<ImageBitmap | null>>();

  const ensureBitmap = (idx: number): Promise<ImageBitmap | null> => {
    if (idx < 0 || idx >= photos.length) return Promise.resolve(null);
    if (bitmapCache.has(idx)) return Promise.resolve(bitmapCache.get(idx) ?? null);
    const existing = loadingInFlight.get(idx);
    if (existing) return existing;

    const p = fetchPhotoBitmap(photos[idx]).then((bmp) => {
      bitmapCache.set(idx, bmp);
      loadingInFlight.delete(idx);
      return bmp;
    });
    loadingInFlight.set(idx, p);
    return p;
  };

  await ensureBitmap(0);
  void ensureBitmap(1);
  void ensureBitmap(2);

  if (signal?.aborted) {
    stopAudioFn?.();
    if (audioCtx) void audioCtx.close();
    throw new DOMException('Export cancelled', 'AbortError');
  }

  recorder.start(1000);
  const startWallMs = performance.now();
  const frameIntervalMs = 1000 / presetCfg.fps;
  let lastRenderedSlide = -1;
  let previewTick = 0;

  try {
    while (true) {
      if (signal?.aborted) {
        throw new DOMException('Export cancelled', 'AbortError');
      }
      if (stopEarlyController?.shouldStopEarly()) {
        break;
      }

      const elapsedSec = (performance.now() - startWallMs) / 1000;
      if (elapsedSec >= totalDurationSec) {
        break;
      }

      // Draw frame based on elapsedSec
      if (elapsedSec < introSec) {
        const fadeIn = Math.min(1, elapsedSec / 0.8);
        const fadeOut = Math.min(1, (introSec - elapsedSec) / 0.6);
        drawTitleCard(
          ctx,
          presetCfg.width,
          presetCfg.height,
          elapsedSec,
          Math.min(fadeIn, fadeOut),
          'intro'
        );
      } else if (elapsedSec < introSec + totalPhotosSec) {
        const photoTime = elapsedSec - introSec;
        const slideIdx = Math.min(
          photos.length - 1,
          Math.floor(photoTime / secondsPerPhoto)
        );
        const timeInSlide = photoTime - slideIdx * secondsPerPhoto;
        const progress = Math.min(1, timeInSlide / secondsPerPhoto);

        if (slideIdx !== lastRenderedSlide) {
          lastRenderedSlide = slideIdx;
          // Evict old bitmaps to keep memory flat across all 276 photos
          for (const [k, bmp] of bitmapCache.entries()) {
            if (k < slideIdx - 1) {
              bmp?.close();
              bitmapCache.delete(k);
            }
          }
          void ensureBitmap(slideIdx + 1);
          void ensureBitmap(slideIdx + 2);
          void ensureBitmap(slideIdx + 3);
        }

        // Ensure current bitmap is ready if network was slow
        let curBitmap = bitmapCache.get(slideIdx) ?? null;
        if (curBitmap === null && !bitmapCache.has(slideIdx)) {
          curBitmap = await ensureBitmap(slideIdx);
        }

        const prevBitmap =
          slideIdx > 0 ? (bitmapCache.get(slideIdx - 1) ?? null) : null;

        drawVelvetBackdrop(ctx, presetCfg.width, presetCfg.height);

        const chapterForSlide =
          chapters.find(
            (c) => slideIdx >= c.startIndex && slideIdx <= c.endIndex
          )?.chapter.title || 'Engagement Celebration';

        const showRibbon =
          showCoupleOverlay && (slideIdx === 0 || slideIdx % 3 === 0);

        if (slideIdx > 0 && timeInSlide < crossfadeSec && prevBitmap) {
          const t = timeInSlide / crossfadeSec;
          const prevChapter =
            chapters.find(
              (c) => slideIdx - 1 >= c.startIndex && slideIdx - 1 <= c.endIndex
            )?.chapter.title || chapterForSlide;
          drawPhotoSlideLayer(
            ctx,
            presetCfg.width,
            presetCfg.height,
            prevBitmap,
            1 - t,
            1,
            prevChapter,
            showCoupleOverlay && (slideIdx - 1 === 0 || (slideIdx - 1) % 3 === 0)
          );
          drawPhotoSlideLayer(
            ctx,
            presetCfg.width,
            presetCfg.height,
            curBitmap,
            t,
            progress,
            chapterForSlide,
            showRibbon
          );
        } else {
          drawPhotoSlideLayer(
            ctx,
            presetCfg.width,
            presetCfg.height,
            curBitmap,
            1,
            progress,
            chapterForSlide,
            showRibbon
          );
        }

        drawSparkles(ctx, presetCfg.width, presetCfg.height, elapsedSec, 0.72);
      } else {
        const finaleTime = elapsedSec - (introSec + totalPhotosSec);
        const fadeIn = Math.min(1, finaleTime / 0.8);
        const fadeOut = Math.min(1, (finaleSec - finaleTime) / 0.7);
        drawTitleCard(
          ctx,
          presetCfg.width,
          presetCfg.height,
          elapsedSec,
          Math.min(fadeIn, fadeOut),
          'finale'
        );
      }

      // Mirror into modal live preview canvas every 2nd frame
      previewTick += 1;
      if (previewCanvas && previewTick % 2 === 0) {
        const pCtx = previewCanvas.getContext('2d');
        if (pCtx) {
          pCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
          pCtx.drawImage(
            canvas,
            0,
            0,
            previewCanvas.width,
            previewCanvas.height
          );
        }
      }

      const activePhotoNumber = Math.min(
        photos.length,
        Math.max(0, lastRenderedSlide + 1)
      );
      onProgress?.({
        phase: 'rendering',
        message:
          elapsedSec < introSec
            ? 'Rendering opening celebration title…'
            : elapsedSec < introSec + totalPhotosSec
              ? `Recording photo ${activePhotoNumber} of ${photos.length} with music…`
              : 'Rendering Together Forever finale…',
        currentPhotoIndex: activePhotoNumber,
        totalPhotos: photos.length,
        percent: Math.min(99, Math.round((elapsedSec / totalDurationSec) * 100)),
        elapsedSec: Math.round(elapsedSec),
        etaSec: Math.max(0, Math.round(totalDurationSec - elapsedSec)),
      });

      await new Promise((r) => window.setTimeout(r, frameIntervalMs));
    }

    onProgress?.({
      phase: 'finalizing',
      message: 'Finalizing video & audio track…',
      currentPhotoIndex: Math.max(0, lastRenderedSlide + 1),
      totalPhotos: photos.length,
      percent: 99,
      elapsedSec: Math.round((performance.now() - startWallMs) / 1000),
      etaSec: 0,
    });

    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    await recorderStopped;
  } finally {
    stopAudioFn?.();
    if (audioCtx) {
      void audioCtx.close();
    }
    for (const bmp of bitmapCache.values()) {
      bmp?.close();
    }
    bitmapCache.clear();
    canvasStream.getTracks().forEach((t) => t.stop());
  }

  const blob = new Blob(chunks, { type: mimeType });
  const fileName = `Karthikselvasiva-Hemalatha-Engagement.${extension}`;

  return {
    blob,
    mimeType,
    extension,
    fileName,
    durationSec: Math.round((performance.now() - startWallMs) / 1000),
    renderedPhotos: Math.max(1, lastRenderedSlide + 1),
  };
}
