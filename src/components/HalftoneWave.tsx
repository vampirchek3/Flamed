import React, { useEffect, useRef } from 'react';

interface HalftoneWaveProps {
  isPlaying: boolean;
}

/**
 * Original Flamed ambient sound aura visualizer (responds to active theme accent color).
 */
export const HalftoneWave: React.FC<HalftoneWaveProps> = ({ isPlaying }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let t = 0;

    const width = 420;
    const height = 250;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const bars = 26;
    const render = () => {
      t += isPlaying ? 0.055 : 0.018;
      ctx.clearRect(0, 0, width, height);

      const seedRgb =
        getComputedStyle(document.documentElement)
          .getPropertyValue('--md-seed-rgb')
          .trim() || '255, 106, 61';

      const gap = width / bars;
      const centerY = height / 2;

      for (let i = 0; i < bars; i++) {
        const norm = i / (bars - 1);
        const envelope = Math.sin(norm * Math.PI);
        const wave =
          Math.sin(t * 1.4 + i * 0.45) * 0.5 +
          Math.cos(t * 0.9 - i * 0.28) * 0.35 +
          0.35;
        const barH = Math.max(10, envelope * wave * (isPlaying ? 155 : 78));
        const x = i * gap + gap * 0.25;
        const barW = Math.max(4, gap * 0.46);
        const y = centerY - barH / 2;

        const grad = ctx.createLinearGradient(0, y, 0, y + barH);
        grad.addColorStop(0, `rgba(${seedRgb}, ${(0.25 + envelope * 0.55).toFixed(2)})`);
        grad.addColorStop(0.5, `rgba(${seedRgb}, ${(0.55 + envelope * 0.4).toFixed(2)})`);
        grad.addColorStop(1, `rgba(${seedRgb}, ${(0.18 + envelope * 0.35).toFixed(2)})`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, barW / 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  return (
    <canvas
      ref={canvasRef}
      className="halftone-wave-canvas"
      style={{ width: 420, height: 250 }}
      aria-hidden="true"
    />
  );
};
