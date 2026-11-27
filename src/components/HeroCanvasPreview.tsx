import {useEffect, useRef} from 'react';
import {Play} from 'lucide-react';

interface HeroCanvasPreviewProps {
  onPlayClick: () => void;
}

export function HeroCanvasPreview({onPlayClick}: HeroCanvasPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let animationId = 0;
    let width = 640;
    let height = 460;

    const stars = Array.from({length: 72}, (_, i) => ({
      x: ((i * 173) % 1000) / 1000,
      y: ((i * 317) % 1000) / 1000,
      r: (i % 3) * 0.65 + 0.7,
      speed: (i % 4) * 0.08 + 0.05,
      alpha: 0.25 + (i % 5) * 0.14,
    }));

    const shards = Array.from({length: 6}, (_, i) => ({
      angle: (i / 6) * Math.PI * 2,
      radius: 105 + (i % 2) * 48,
      speed: 0.42 + (i % 3) * 0.14,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    let start = performance.now();

    const drawFrame = (now: number) => {
      const t = prefersReducedMotion ? 1.5 : (now - start) / 1000;
      const cx = width * 0.52;
      const cy = height * 0.48;

      // Deep cosmic obsidian sky
      const bgGrad = ctx.createRadialGradient(cx, cy, 24, cx, cy, Math.max(width, height) * 0.78);
      bgGrad.addColorStop(0, '#131d42');
      bgGrad.addColorStop(0.55, '#0b1024');
      bgGrad.addColorStop(1, '#070913');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle coordinate grid lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
      ctx.lineWidth = 1;
      const gridStep = 48;
      for (let gx = (width % gridStep) * 0.5; gx < width; gx += gridStep) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = (height % gridStep) * 0.5; gy < height; gy += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      // Drifting stars
      for (const s of stars) {
        const sx = ((s.x + t * s.speed * 0.04) % 1) * width;
        const sy = s.y * height;
        ctx.fillStyle = `rgba(226, 232, 240, ${s.alpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Elliptical orbital rings echoing SuperStudios swoosh
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.26);

      ctx.strokeStyle = 'rgba(96, 165, 250, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 156, 62, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(139, 92, 246, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 212, 92, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Core beacon star
      const pulse = 1 + Math.sin(t * 2.4) * 0.08;
      const coreGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 42 * pulse);
      coreGlow.addColorStop(0, 'rgba(147, 197, 253, 0.95)');
      coreGlow.addColorStop(0.35, 'rgba(99, 102, 241, 0.35)');
      coreGlow.addColorStop(1, 'rgba(99, 102, 241, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 42 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Orbiting starlight shards
      for (const shard of shards) {
        const a = shard.angle + t * shard.speed;
        const sx = cx + Math.cos(a) * shard.radius;
        const sy = cy + Math.sin(a) * shard.radius * 0.54;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(a + Math.PI * 0.25);
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(5, 0);
        ctx.lineTo(0, 7);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Autonomous interceptor gliding along figure-8 path
      const shipAngle = t * 0.95;
      const shipX = cx + Math.cos(shipAngle) * 135;
      const shipY = cy + Math.sin(shipAngle * 2) * 52;
      const nextX = cx + Math.cos(shipAngle + 0.05) * 135;
      const nextY = cy + Math.sin((shipAngle + 0.05) * 2) * 52;
      const heading = Math.atan2(nextY - shipY, nextX - shipX);

      // Engine trail
      for (let i = 1; i <= 10; i++) {
        const pt = shipAngle - i * 0.045;
        const tx = cx + Math.cos(pt) * 135;
        const ty = cy + Math.sin(pt * 2) * 52;
        ctx.fillStyle = `rgba(96, 165, 250, ${0.32 - i * 0.028})`;
        ctx.beginPath();
        ctx.arc(tx, ty, 3.2 - i * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }

      // Interceptor ship hull
      ctx.save();
      ctx.translate(shipX, shipY);
      ctx.rotate(heading);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, -8);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-10, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (!prefersReducedMotion) {
        animationId = requestAnimationFrame(drawFrame);
      }
    };

    animationId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative flex flex-col justify-end h-full min-h-[380px] lg:min-h-[480px] rounded-xl overflow-hidden border border-slate-800/80 bg-[#0b1024]">
      <canvas
        ref={canvasRef}
        aria-label="Live orbital physics preview of Starlight Drift"
        className="absolute inset-0 w-full h-full block"
      />
      <div className="relative z-10 p-6 pt-20 bg-gradient-to-t from-[#070913]/95 via-[#070913]/65 to-transparent flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-blue-300 tracking-wide">
            Flagship Title · Live Canvas Engine
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-white">
            Starlight Drift
          </h2>
          <p className="mt-1 text-sm text-slate-300 max-w-sm">
            Real-time orbital interceptor running directly in your browser.
          </p>
        </div>
        <button
          type="button"
          onClick={onPlayClick}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" aria-hidden="true" />
          <span>Play Demo</span>
        </button>
      </div>
    </div>
  );
}
