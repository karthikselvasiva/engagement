import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  kind: 'gold' | 'sparkle' | 'heart';
  hueColor: string;
}

interface AmbientParticlesProps {
  enabled?: boolean;
  intensity?: 'soft' | 'celebration';
}

export const AmbientParticles: React.FC<AmbientParticlesProps> = ({
  enabled = true,
  intensity = 'soft',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReduced) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const baseCount = intensity === 'celebration' ? 68 : 42;
    const scaledCount = Math.min(
      95,
      Math.max(22, Math.round((width * height) / 38000) + baseCount / 2)
    );

    const palette = [
      'rgba(243, 227, 189, ', // champagne
      'rgba(217, 176, 91, ', // gold
      'rgba(247, 215, 221, ', // blush
      'rgba(223, 175, 169, ', // rose gold
    ];

    const particles: Particle[] = Array.from({ length: scaledCount }, (_, i) => {
      const mod = i % 10;
      const kind: Particle['kind'] =
        mod === 0 ? 'heart' : mod <= 3 ? 'sparkle' : 'gold';
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.28,
        vy: -(0.18 + Math.random() * 0.42),
        size:
          kind === 'heart'
            ? 5 + Math.random() * 5
            : kind === 'sparkle'
              ? 2 + Math.random() * 2.5
              : 1.5 + Math.random() * 3.5,
        alpha: 0.25 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        kind,
        hueColor: palette[i % palette.length],
      };
    });

    let rafId = 0;

    const drawHeart = (
      x: number,
      y: number,
      size: number,
      fillStyle: string
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(size / 16, size / 16);
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.bezierCurveTo(0, 0, -8, 0, -8, 5);
      ctx.bezierCurveTo(-8, 9, 0, 13, 0, 16);
      ctx.bezierCurveTo(0, 13, 8, 9, 8, 5);
      ctx.bezierCurveTo(8, 0, 0, 0, 0, 4);
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
      ctx.restore();
    };

    const drawSparkle = (
      x: number,
      y: number,
      size: number,
      fillStyle: string
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = fillStyle;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(size * 0.25, size * 0.25, 0, size * 1.9);
        ctx.quadraticCurveTo(-size * 0.25, size * 0.25, 0, 0);
      }
      ctx.fill();
      ctx.restore();
    };

    const render = (time: number) => {
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.x += p.vx + Math.sin(time * 0.0006 + p.phase) * 0.14;
        p.y += p.vy;

        if (p.y < -24) {
          p.y = height + 20;
          p.x = Math.random() * width;
        }
        if (p.x < -24) p.x = width + 20;
        if (p.x > width + 24) p.x = -20;

        const twinkle =
          0.55 + 0.45 * Math.sin(time * 0.0022 + p.phase);
        const currentAlpha = Math.max(0.05, Math.min(0.85, p.alpha * twinkle));

        if (p.kind === 'heart') {
          drawHeart(
            p.x,
            p.y,
            p.size,
            `rgba(247, 196, 206, ${currentAlpha * 0.65})`
          );
        } else if (p.kind === 'sparkle') {
          drawSparkle(
            p.x,
            p.y,
            p.size,
            `rgba(255, 245, 214, ${currentAlpha})`
          );
        } else {
          const grad = ctx.createRadialGradient(
            p.x,
            p.y,
            0,
            p.x,
            p.y,
            p.size * 2.4
          );
          grad.addColorStop(0, `${p.hueColor}${currentAlpha})`);
          grad.addColorStop(1, `${p.hueColor}0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [enabled, intensity]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 h-full w-full"
    />
  );
};
