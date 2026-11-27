import {useCallback, useEffect, useRef, useState} from 'react';
import {Pause, Play, RotateCcw, Volume2, VolumeX, Zap} from 'lucide-react';
import {soundFx} from '../utils/soundFx';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type Difficulty = 'Standard' | 'Hyperdrive';

interface Star {
  x: number;
  y: number;
  r: number;
  speed: number;
}

interface Shard {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  pulsePhase: number;
}

interface Drone {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rot: number;
  rotSpeed: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

const BEST_SCORE_KEY = 'superstudios_starlight_best_v1';

interface StarlightDriftGameProps {
  customTitle?: string;
}

export function StarlightDriftGame({customTitle}: StarlightDriftGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<Difficulty>('Standard');
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [wave, setWave] = useState(1);
  const [hull, setHull] = useState(100);
  const [crystalsCollected, setCrystalsCollected] = useState(0);
  const [pulseReady, setPulseReady] = useState(true);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(BEST_SCORE_KEY);
      return saved ? parseInt(saved, 10) || 0 : 0;
    } catch {
      return 0;
    }
  });

  // Mutable simulation state inside ref for 60fps loop without React re-render lag
  const simRef = useRef({
    width: 960,
    height: 500,
    playerX: 480,
    playerY: 250,
    playerVx: 0,
    playerVy: 0,
    heading: 0,
    invulnTimer: 0,
    pulseCooldown: 0,
    comboTimer: 0,
    combo: 1,
    score: 0,
    wave: 1,
    hull: 100,
    crystals: 0,
    waveProgress: 0,
    spawnTimer: 0,
    nextId: 1,
    keys: new Set<string>(),
    pointerActive: false,
    pointerX: 480,
    pointerY: 250,
    stars: [] as Star[],
    shards: [] as Shard[],
    drones: [] as Drone[],
    particles: [] as Particle[],
    shockwaves: [] as Shockwave[],
  });

  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;

  const difficultyRef = useRef<Difficulty>(difficulty);
  difficultyRef.current = difficulty;

  const bestScoreRef = useRef<number>(bestScore);
  bestScoreRef.current = bestScore;

  const initStars = useCallback((w: number, h: number) => {
    const stars: Star[] = [];
    for (let i = 0; i < 85; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.4 + 0.5,
        speed: Math.random() * 26 + 10,
      });
    }
    simRef.current.stars = stars;
  }, []);

  const spawnShard = useCallback(() => {
    const s = simRef.current;
    const pad = 42;
    s.shards.push({
      id: s.nextId++,
      x: pad + Math.random() * Math.max(100, s.width - pad * 2),
      y: pad + Math.random() * Math.max(100, s.height - pad * 2),
      vx: (Math.random() - 0.5) * 28,
      vy: (Math.random() - 0.5) * 28,
      radius: 10,
      pulsePhase: Math.random() * Math.PI * 2,
    });
  }, []);

  const spawnDrone = useCallback(() => {
    const s = simRef.current;
    const edge = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) {
      x = Math.random() * s.width;
      y = -24;
    } else if (edge === 1) {
      x = s.width + 24;
      y = Math.random() * s.height;
    } else if (edge === 2) {
      x = Math.random() * s.width;
      y = s.height + 24;
    } else {
      x = -24;
      y = Math.random() * s.height;
    }

    const angleToPlayer = Math.atan2(s.playerY - y, s.playerX - x) + (Math.random() - 0.5) * 0.55;
    const diffMult = difficultyRef.current === 'Hyperdrive' ? 1.32 : 1.0;
    const speed = (75 + Math.min(s.wave * 11, 140) + Math.random() * 35) * diffMult;

    s.drones.push({
      id: s.nextId++,
      x,
      y,
      vx: Math.cos(angleToPlayer) * speed,
      vy: Math.sin(angleToPlayer) * speed,
      radius: 13 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 3.2,
    });
  }, []);

  const triggerPulse = useCallback(() => {
    const s = simRef.current;
    if (gameStateRef.current !== 'PLAYING' || s.pulseCooldown > 0) return;

    s.pulseCooldown = 4.0;
    setPulseReady(false);
    soundFx.playPulse();

    const maxR = 165;
    s.shockwaves.push({
      x: s.playerX,
      y: s.playerY,
      radius: 18,
      maxRadius: maxR,
      alpha: 1,
    });

    // Shatter drones within blast radius
    const remaining: Drone[] = [];
    let destroyed = 0;
    for (const d of s.drones) {
      const dist = Math.hypot(d.x - s.playerX, d.y - s.playerY);
      if (dist <= maxR + d.radius) {
        destroyed++;
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 60 + Math.random() * 140;
          s.particles.push({
            x: d.x,
            y: d.y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: 0.45,
            maxLife: 0.45,
            color: '#a78bfa',
            size: 2.5,
          });
        }
      } else {
        remaining.push(d);
      }
    }
    s.drones = remaining;

    if (destroyed > 0) {
      soundFx.playDestroy();
      s.score += destroyed * 45 * s.combo;
      setScore(s.score);
    }
  }, []);

  const startNewGame = useCallback(() => {
    const s = simRef.current;
    s.playerX = s.width * 0.5;
    s.playerY = s.height * 0.5;
    s.playerVx = 0;
    s.playerVy = 0;
    s.heading = 0;
    s.invulnTimer = 1.2;
    s.pulseCooldown = 0;
    s.comboTimer = 0;
    s.combo = 1;
    s.score = 0;
    s.wave = 1;
    s.hull = 100;
    s.crystals = 0;
    s.waveProgress = 0;
    s.spawnTimer = 0.6;
    s.shards = [];
    s.drones = [];
    s.particles = [];
    s.shockwaves = [];

    for (let i = 0; i < 4; i++) spawnShard();
    for (let i = 0; i < 3; i++) spawnDrone();

    setScore(0);
    setCombo(1);
    setWave(1);
    setHull(100);
    setCrystalsCollected(0);
    setPulseReady(true);
    setGameState('PLAYING');
    soundFx.playWaveClear();
  }, [spawnDrone, spawnShard]);

  const toggleSound = () => {
    const next = !soundEnabled;
    soundFx.enabled = next;
    setSoundEnabled(next);
  };

  // Keyboard bindings
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      return Boolean(
        el &&
          (el.tagName === 'INPUT' ||
            el.tagName === 'TEXTAREA' ||
            el.tagName === 'SELECT' ||
            el.isContentEditable)
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        if (gameStateRef.current === 'PLAYING') {
          e.preventDefault();
        }
      }
      simRef.current.keys.add(e.key.toLowerCase());
      if (e.key === ' ' && gameStateRef.current === 'PLAYING') {
        triggerPulse();
      }
      if (e.key === 'Escape') {
        if (gameStateRef.current === 'PLAYING') setGameState('PAUSED');
        else if (gameStateRef.current === 'PAUSED') setGameState('PLAYING');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      simRef.current.keys.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [triggerPulse]);

  // Main Canvas Resize + Game Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      simRef.current.width = rect.width;
      simRef.current.height = rect.height;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (simRef.current.stars.length === 0) {
        initStars(rect.width, rect.height);
      }
    };

    resize();
    window.addEventListener('resize', resize);

    let lastTime = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const s = simRef.current;

      // Update starfield even on title menu
      for (const star of s.stars) {
        star.x -= star.speed * dt;
        if (star.x < 0) {
          star.x = s.width;
          star.y = Math.random() * s.height;
        }
      }

      if (gameStateRef.current === 'PLAYING') {
        // Movement input
        let ax = 0;
        let ay = 0;
        if (s.keys.has('w') || s.keys.has('arrowup')) ay -= 1;
        if (s.keys.has('s') || s.keys.has('arrowdown')) ay += 1;
        if (s.keys.has('a') || s.keys.has('arrowleft')) ax -= 1;
        if (s.keys.has('d') || s.keys.has('arrowright')) ax += 1;

        const accel = 1350;
        if (ax !== 0 || ay !== 0) {
          const mag = Math.hypot(ax, ay);
          s.playerVx += (ax / mag) * accel * dt;
          s.playerVy += (ay / mag) * accel * dt;
        } else if (s.pointerActive) {
          const dx = s.pointerX - s.playerX;
          const dy = s.pointerY - s.playerY;
          const dist = Math.hypot(dx, dy);
          if (dist > 10) {
            const pull = Math.min(1, dist / 90);
            s.playerVx += (dx / dist) * accel * pull * dt;
            s.playerVy += (dy / dist) * accel * pull * dt;
          }
        }

        // Exponential drag for tight arcade feel
        const damping = Math.exp(-5.4 * dt);
        s.playerVx *= damping;
        s.playerVy *= damping;

        s.playerX += s.playerVx * dt;
        s.playerY += s.playerVy * dt;

        // Soft arena bounds
        const margin = 20;
        if (s.playerX < margin) {
          s.playerX = margin;
          s.playerVx = Math.max(0, s.playerVx);
        } else if (s.playerX > s.width - margin) {
          s.playerX = s.width - margin;
          s.playerVx = Math.min(0, s.playerVx);
        }
        if (s.playerY < margin) {
          s.playerY = margin;
          s.playerVy = Math.max(0, s.playerVy);
        } else if (s.playerY > s.height - margin) {
          s.playerY = s.height - margin;
          s.playerVy = Math.min(0, s.playerVy);
        }

        if (Math.hypot(s.playerVx, s.playerVy) > 15) {
          s.heading = Math.atan2(s.playerVy, s.playerVx);
        }

        // Cooldowns
        if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
        if (s.pulseCooldown > 0) {
          s.pulseCooldown = Math.max(0, s.pulseCooldown - dt);
          if (s.pulseCooldown === 0) setPulseReady(true);
        }
        if (s.comboTimer > 0) {
          s.comboTimer -= dt;
          if (s.comboTimer <= 0 && s.combo > 1) {
            s.combo = 1;
            setCombo(1);
          }
        }

        // Shards update & pickup
        for (let i = s.shards.length - 1; i >= 0; i--) {
          const sh = s.shards[i];
          sh.x += sh.vx * dt;
          sh.y += sh.vy * dt;
          sh.pulsePhase += dt * 4;
          if (sh.x < 28 || sh.x > s.width - 28) sh.vx *= -1;
          if (sh.y < 28 || sh.y > s.height - 28) sh.vy *= -1;

          if (Math.hypot(sh.x - s.playerX, sh.y - s.playerY) < sh.radius + 17) {
            s.shards.splice(i, 1);
            s.crystals += 1;
            s.waveProgress += 1;
            s.combo = Math.min(8, s.combo + 1);
            s.comboTimer = 4.2;
            s.score += 100 * s.combo;

            setScore(s.score);
            setCombo(s.combo);
            setCrystalsCollected(s.crystals);
            soundFx.playPickup(s.combo);

            for (let p = 0; p < 8; p++) {
              const pa = Math.random() * Math.PI * 2;
              const psp = 45 + Math.random() * 90;
              s.particles.push({
                x: sh.x,
                y: sh.y,
                vx: Math.cos(pa) * psp,
                vy: Math.sin(pa) * psp,
                life: 0.35,
                maxLife: 0.35,
                color: '#60a5fa',
                size: 2.2,
              });
            }

            if (s.waveProgress >= 5 + s.wave * 2) {
              s.wave += 1;
              s.waveProgress = 0;
              s.hull = Math.min(100, s.hull + 15);
              setWave(s.wave);
              setHull(s.hull);
              soundFx.playWaveClear();
            }
            spawnShard();
          }
        }

        // Maintain shards
        while (s.shards.length < 4) spawnShard();

        // Spawn drones based on wave & difficulty
        s.spawnTimer -= dt;
        const maxDrones =
          (difficultyRef.current === 'Hyperdrive' ? 6 : 4) + Math.min(s.wave * 2, 10);
        if (s.spawnTimer <= 0 && s.drones.length < maxDrones) {
          spawnDrone();
          s.spawnTimer = Math.max(0.42, 1.45 - s.wave * 0.1);
        }

        // Drones update & collision
        for (let i = s.drones.length - 1; i >= 0; i--) {
          const d = s.drones[i];
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.rot += d.rotSpeed * dt;

          // Remove far out-of-bounds drones
          if (d.x < -70 || d.x > s.width + 70 || d.y < -70 || d.y > s.height + 70) {
            s.drones.splice(i, 1);
            continue;
          }

          if (
            s.invulnTimer <= 0 &&
            Math.hypot(d.x - s.playerX, d.y - s.playerY) < d.radius + 11
          ) {
            s.drones.splice(i, 1);
            s.hull = Math.max(0, s.hull - 25);
            s.combo = 1;
            s.comboTimer = 0;
            s.invulnTimer = 1.0;

            setHull(s.hull);
            setCombo(1);
            soundFx.playHit();

            for (let p = 0; p < 14; p++) {
              const pa = Math.random() * Math.PI * 2;
              const psp = 70 + Math.random() * 140;
              s.particles.push({
                x: s.playerX,
                y: s.playerY,
                vx: Math.cos(pa) * psp,
                vy: Math.sin(pa) * psp,
                life: 0.45,
                maxLife: 0.45,
                color: '#f87171',
                size: 2.8,
              });
            }

            if (s.hull <= 0) {
              if (s.score > bestScoreRef.current) {
                setBestScore(s.score);
                try {
                  localStorage.setItem(BEST_SCORE_KEY, String(s.score));
                } catch {
                  // Ignore storage failure
                }
              }
              setGameState('GAME_OVER');
            }
          }
        }
      }

      // Particles & shockwaves update
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }

      for (let i = s.shockwaves.length - 1; i >= 0; i--) {
        const sw = s.shockwaves[i];
        sw.radius += 420 * dt;
        sw.alpha = Math.max(0, 1 - sw.radius / sw.maxRadius);
        if (sw.radius >= sw.maxRadius) s.shockwaves.splice(i, 1);
      }

      // Render Arena
      const bg = ctx.createRadialGradient(
        s.width * 0.5,
        s.height * 0.5,
        30,
        s.width * 0.5,
        s.height * 0.5,
        s.width * 0.72
      );
      bg.addColorStop(0, '#101836');
      bg.addColorStop(1, '#070a17');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s.width, s.height);

      // Subtle arena grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
      ctx.lineWidth = 1;
      for (let gx = 48; gx < s.width; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, s.height);
        ctx.stroke();
      }
      for (let gy = 48; gy < s.height; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(s.width, gy);
        ctx.stroke();
      }

      // Stars
      for (const star of s.stars) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shockwaves
      for (const sw of s.shockwaves) {
        ctx.strokeStyle = `rgba(96, 165, 250, ${sw.alpha * 0.85})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Shards
      for (const sh of s.shards) {
        const scale = 1 + Math.sin(sh.pulsePhase) * 0.14;
        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.scale(scale, scale);

        ctx.fillStyle = 'rgba(96, 165, 250, 0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#93c5fd';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(7, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(-7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Drones
      for (const d of s.drones) {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        ctx.fillStyle = '#311b3f';
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const angle = (k / 6) * Math.PI * 2;
          const r = k % 2 === 0 ? d.radius : d.radius * 0.68;
          const px = Math.cos(angle) * r;
          const py = Math.sin(angle) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Particles
      for (const pt of s.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Player Interceptor
      if (gameStateRef.current !== 'TITLE_MENU') {
        const blink = s.invulnTimer > 0 && Math.floor(s.invulnTimer * 14) % 2 === 0;
        if (!blink) {
          ctx.save();
          ctx.translate(s.playerX, s.playerY);
          ctx.rotate(s.heading);

          // Thruster glow
          ctx.fillStyle = 'rgba(96, 165, 250, 0.45)';
          ctx.beginPath();
          ctx.arc(-11, 0, 7, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#f8fafc';
          ctx.strokeStyle = '#3b82f6';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(16, 0);
          ctx.lineTo(-11, -10);
          ctx.lineTo(-6, 0);
          ctx.lineTo(-11, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [initStars, spawnDrone, spawnShard]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || gameState !== 'PLAYING') return;
    const rect = canvas.getBoundingClientRect();
    simRef.current.pointerActive = true;
    simRef.current.pointerX = e.clientX - rect.left;
    simRef.current.pointerY = e.clientY - rect.top;
  };

  const handlePointerLeave = () => {
    simRef.current.pointerActive = false;
  };

  const hullStatusLabel = hull > 50 ? 'STABLE' : hull > 25 ? 'CAUTION' : 'CRITICAL';
  const hullBarColor =
    hull > 50 ? 'bg-blue-500' : hull > 25 ? 'bg-amber-500' : 'bg-rose-500';

  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#0d1224] overflow-hidden">
      {/* Tidy Top HUD outside playfield */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-slate-800/80 bg-[#0a0f1f] flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <div>
            <span className="text-xs text-slate-400 block">Score</span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {score.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Multiplier</span>
            <span className="font-mono font-semibold text-blue-300 tabular-nums">
              {combo}x
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Wave</span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {wave}
            </span>
          </div>
          <div className="min-w-[150px]">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-slate-400">Hull</span>
              <span className="font-mono text-slate-200 tabular-nums">
                {hull}/100 · {hullStatusLabel}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full ${hullBarColor} transition-all duration-150`}
                style={{width: `${hull}%`}}
              />
            </div>
          </div>
          <div className="hidden sm:block">
            <span className="text-xs text-slate-400 block">Best</span>
            <span className="font-mono font-semibold text-slate-200 tabular-nums">
              {bestScore.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {gameState === 'PLAYING' && (
            <button
              type="button"
              onClick={triggerPulse}
              disabled={!pulseReady}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                pulseReady
                  ? 'bg-blue-600 hover:bg-blue-500 text-white'
                  : 'bg-slate-800/80 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{pulseReady ? 'Shockwave (Space)' : 'Recharging'}</span>
            </button>
          )}
          {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
            <button
              type="button"
              onClick={() =>
                setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'))
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700/80 bg-slate-900/70 hover:bg-slate-800 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {gameState === 'PLAYING' ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Resume</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="inline-flex items-center justify-center p-2 rounded-lg border border-slate-700/80 bg-slate-900/70 hover:bg-slate-800 text-slate-300 transition-colors cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Playfield Canvas + State Overlays */}
      <div className="relative w-full h-[420px] sm:h-[490px] bg-[#070a17]">
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onPointerDown={(e) => {
            handlePointerMove(e);
          }}
          className="w-full h-full block touch-none cursor-crosshair"
        />

        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#070913]/78 backdrop-blur-[2px]">
            <div className="max-w-md w-full rounded-xl border border-slate-800 bg-[#0d1224] p-7 text-center">
              <p className="text-xs font-mono text-blue-300">
                SuperStudios Simulation · Web Build
              </p>
              <h3 className="mt-2 font-display text-2xl font-bold text-white">
                {customTitle ?? 'Starlight Drift'}
              </h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Collect luminous star shards to build your multiplier, avoid interceptor drones, and unleash a shockwave burst when surrounded.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3 text-left text-xs text-slate-300 bg-[#080c1a] p-3.5 rounded-lg border border-slate-800/80">
                <div>
                  <span className="text-slate-400 block">Steer</span>
                  <span className="font-mono text-white">WASD / Arrows / Pointer</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Shockwave</span>
                  <span className="font-mono text-white">Spacebar / HUD Button</span>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-center gap-2">
                {(['Standard', 'Hyperdrive'] as Difficulty[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setDifficulty(mode)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      difficulty === mode
                        ? 'bg-slate-100 text-slate-900'
                        : 'bg-slate-800/70 text-slate-300 hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={startNewGame}
                className="mt-6 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Start Game</span>
              </button>
            </div>
          </div>
        )}

        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#070913]/80 backdrop-blur-[2px]">
            <div className="max-w-sm w-full rounded-xl border border-slate-800 bg-[#0d1224] p-6 text-center">
              <h3 className="font-display text-xl font-bold text-white">Game Paused</h3>
              <p className="mt-1.5 text-sm text-slate-300">
                Wave {wave} · Score {score.toLocaleString()}
              </p>
              <div className="mt-5 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setGameState('PLAYING')}
                  className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="px-4 py-2.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Restart
                </button>
              </div>
            </div>
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#070913]/85 backdrop-blur-[2px]">
            <div className="max-w-md w-full rounded-xl border border-slate-800 bg-[#0d1224] p-7 text-center">
              <p className="text-xs font-mono text-rose-400">Hull Depleted · Run Complete</p>
              <h3 className="mt-2 font-display text-2xl font-bold text-white">
                Final Score: <span className="tabular-nums">{score.toLocaleString()}</span>
              </h3>
              <div className="mt-4 grid grid-cols-3 gap-3 text-left bg-[#080c1a] p-4 rounded-lg border border-slate-800/80">
                <div>
                  <span className="text-xs text-slate-400 block">Wave</span>
                  <span className="font-mono font-semibold text-white tabular-nums">{wave}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Shards</span>
                  <span className="font-mono font-semibold text-blue-300 tabular-nums">
                    {crystalsCollected}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Best</span>
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {bestScore.toLocaleString()}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={startNewGame}
                className="mt-6 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Play Again</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
