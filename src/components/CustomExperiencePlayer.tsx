import {useCallback, useEffect, useRef, useState} from 'react';
import {Coins, Compass, Flashlight, Play, RotateCcw, Shield, Sparkles, TrendingUp, Zap} from 'lucide-react';
import type {GameTheme, StudioGame} from '../data/games';
import {soundFx} from '../utils/soundFx';
import {ShootoutGame} from './ShootoutGame';
import {StarlightDriftGame} from './StarlightDriftGame';
import {SuperDoomGame} from './SuperDoomGame';

interface CustomExperiencePlayerProps {
  game: StudioGame;
  playerUsername?: string;
  playerAvatarId?: string;
  playerRole?: 'owner' | 'player';
  playerTags?: string[];
  ownedPasses?: string[];
  shootoutCash?: number;
  shootoutOwnedWeapons?: string[];
  shootoutEquippedWeapon?: string;
  onSaveShootoutState?: (cash: number, owned: string[], equipped: string) => void;
  onEarnSuperbs?: (amount: number) => void;
}

const THEME_ACCENTS: Record<GameTheme, {primary: string; border: string; glow: string}> = {
  'Cosmic Blue': {primary: '#3b82f6', border: 'border-blue-500/40', glow: '#131d42'},
  'Crimson Dusk': {primary: '#f43f5e', border: 'border-rose-500/40', glow: '#2b101d'},
  'Emerald Wilds': {primary: '#10b981', border: 'border-emerald-500/40', glow: '#0c261d'},
  'Royal Violet': {primary: '#8b5cf6', border: 'border-violet-500/40', glow: '#1f133b'},
};

export function CustomExperiencePlayer({
  game,
  playerUsername,
  playerAvatarId,
  playerRole,
  playerTags,
  ownedPasses,
  shootoutCash,
  shootoutOwnedWeapons,
  shootoutEquippedWeapon,
  onSaveShootoutState,
  onEarnSuperbs,
}: CustomExperiencePlayerProps) {
  if (game.id === 'shootout') {
    return (
      <ShootoutGame
        playerUsername={playerUsername}
        playerAvatarId={playerAvatarId}
        playerRole={playerRole}
        playerTags={playerTags}
        ownedPasses={ownedPasses}
        initialCash={shootoutCash}
        initialOwnedWeapons={shootoutOwnedWeapons}
        initialEquippedWeapon={shootoutEquippedWeapon}
        onSaveShootoutState={onSaveShootoutState}
        onEarnSuperbs={onEarnSuperbs}
      />
    );
  }
  if (game.id === 'super-doom') {
    return (
      <SuperDoomGame
        playerUsername={playerUsername}
        playerRole={playerRole}
        playerTags={playerTags}
        ownedPasses={ownedPasses}
        onEarnSuperbs={onEarnSuperbs}
      />
    );
  }
  if (game.genre === 'Simulation') {
    return <StarlightDriftGame customTitle={game.title} />;
  }
  if (game.genre === 'Tycoon') {
    return <TycoonExperience game={game} />;
  }
  if (game.genre === 'Horror') {
    return <HorrorExperience game={game} />;
  }
  return <RoleplayExperience game={game} />;
}

/* ============================================================================
 * TYCOON PLAYABLE ENGINE
 * ========================================================================== */
interface Facility {
  id: string;
  name: string;
  baseCost: number;
  incomePerLevel: number;
  level: number;
}

function TycoonExperience({game}: {game: StudioGame}) {
  const config = game.config ?? {
    theme: 'Cosmic Blue',
    pace: 'Balanced',
    modifier: 'Bonus Starting Capital',
  };
  const startingCash = config.modifier.includes('Capital') ? 1500 : 500;
  const tickMs = config.pace === 'Intense' ? 750 : config.pace === 'Relaxed' ? 1400 : 1000;
  const contractBonusMult = config.modifier.includes('Double') ? 2 : 1;

  const [cash, setCash] = useState(startingCash);
  const [totalEarned, setTotalEarned] = useState(startingCash);
  const [contractCooldown, setContractCooldown] = useState(0);
  const [facilities, setFacilities] = useState<Facility[]>([
    {id: 'pad', name: 'Starter Dock Pad', baseCost: 120, incomePerLevel: 18, level: 1},
    {id: 'depot', name: 'Cargo Depot', baseCost: 420, incomePerLevel: 55, level: 0},
    {id: 'refinery', name: 'Fuel Refinery', baseCost: 1200, incomePerLevel: 145, level: 0},
    {id: 'spire', name: 'Orbital Trade Spire', baseCost: 3400, incomePerLevel: 420, level: 0},
  ]);

  const incomePerTick = facilities.reduce((sum, f) => sum + f.level * f.incomePerLevel, 0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCash((c) => c + incomePerTick);
      setTotalEarned((t) => t + incomePerTick);
      setContractCooldown((cd) => Math.max(0, cd - 1));
    }, tickMs);
    return () => window.clearInterval(id);
  }, [incomePerTick, tickMs]);

  const getCost = (f: Facility) => Math.round(f.baseCost * Math.pow(1.42, f.level));

  const buyFacility = (id: string) => {
    const target = facilities.find((f) => f.id === id);
    if (!target) return;
    const cost = getCost(target);
    if (cash < cost) return;
    setCash((c) => c - cost);
    setFacilities((prev) =>
      prev.map((f) => (f.id === id ? {...f, level: f.level + 1} : f))
    );
    soundFx.playPickup(target.level + 1);
  };

  const runContract = () => {
    if (contractCooldown > 0) return;
    const payout = Math.round((80 + incomePerTick * 2.5) * contractBonusMult);
    setCash((c) => c + payout);
    setTotalEarned((t) => t + payout);
    setContractCooldown(3);
    soundFx.playWaveClear();
  };

  const resetTycoon = () => {
    setCash(startingCash);
    setTotalEarned(startingCash);
    setContractCooldown(0);
    setFacilities([
      {id: 'pad', name: 'Starter Dock Pad', baseCost: 120, incomePerLevel: 18, level: 1},
      {id: 'depot', name: 'Cargo Depot', baseCost: 420, incomePerLevel: 55, level: 0},
      {id: 'refinery', name: 'Fuel Refinery', baseCost: 1200, incomePerLevel: 145, level: 0},
      {id: 'spire', name: 'Orbital Trade Spire', baseCost: 3400, incomePerLevel: 420, level: 0},
    ]);
  };

  const milestone = totalEarned >= 25000 ? 25000 : totalEarned >= 5000 ? 25000 : 5000;
  const progressPct = Math.min(100, Math.round((totalEarned / milestone) * 100));

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1224] overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-800/80 bg-[#0a0f1f] flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <span className="text-xs text-slate-400 block">Treasury</span>
            <span className="font-mono text-xl font-bold text-white tabular-nums">
              ${cash.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Income / Cycle</span>
            <span className="font-mono text-lg font-semibold text-blue-300 tabular-nums">
              +${incomePerTick.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Empire Value</span>
            <span className="font-mono text-lg font-semibold text-slate-200 tabular-nums">
              ${totalEarned.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={runContract}
            disabled={contractCooldown > 0}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              contractCooldown === 0
                ? 'bg-blue-600 hover:bg-blue-500 text-white'
                : 'bg-slate-800 text-slate-400 cursor-not-allowed'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {contractCooldown === 0
                ? 'Dispatch Shipment'
                : `Ready in ${contractCooldown}s`}
            </span>
          </button>
          <button
            type="button"
            onClick={resetTycoon}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            {game.title} · {config.theme} · {config.pace} Pace · {config.modifier}
          </span>
          <span className="font-mono text-slate-300 tabular-nums">
            Next Milestone: ${milestone.toLocaleString()} ({progressPct}%)
          </span>
        </div>

        <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-blue-500 transition-all duration-200"
            style={{width: `${progressPct}%`}}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {facilities.map((fac) => {
            const cost = getCost(fac);
            const canAfford = cash >= cost;
            return (
              <div
                key={fac.id}
                className="p-4 rounded-xl border border-slate-800/90 bg-[#10162c] flex items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Coins className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                    <span className="font-mono tabular-nums">Level {fac.level}</span>
                    <span>·</span>
                    <span className="font-mono text-blue-300 tabular-nums">
                      +${fac.incomePerLevel}/cycle
                    </span>
                  </div>
                  <h4 className="mt-1 font-display text-base font-semibold text-white">
                    {fac.name}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => buyFacility(fac.id)}
                  disabled={!canAfford}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    canAfford
                      ? 'bg-blue-600 hover:bg-blue-500 text-white'
                      : 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  Upgrade (${cost.toLocaleString()})
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * HORROR SURVIVAL PLAYABLE ENGINE
 * ========================================================================== */
type HorrorState = 'MENU' | 'PLAYING' | 'ESCAPED' | 'CAUGHT';

function HorrorExperience({game}: {game: StudioGame}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const config = game.config ?? {
    theme: 'Crimson Dusk',
    pace: 'Balanced',
    modifier: 'Wide Flashlight Beam',
  };
  const accent = THEME_ACCENTS[config.theme];

  const [state, setState] = useState<HorrorState>('MENU');
  const [fusesCollected, setFusesCollected] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  const stateRef = useRef<HorrorState>(state);
  stateRef.current = state;

  const simRef = useRef({
    w: 840,
    h: 440,
    px: 80,
    py: 220,
    aimAngle: 0,
    pointerActive: false,
    pointerX: 200,
    pointerY: 220,
    keys: new Set<string>(),
    fuses: [] as Array<{x: number; y: number; collected: boolean}>,
    stalkers: [] as Array<{x: number; y: number; vx: number; vy: number}>,
    exitX: 770,
    exitY: 220,
    startTime: 0,
  });

  const startHorror = useCallback(() => {
    const s = simRef.current;
    s.px = 70;
    s.py = s.h * 0.5;
    s.exitX = s.w - 60;
    s.exitY = s.h * 0.5;
    s.startTime = performance.now();

    s.fuses = [
      {x: s.w * 0.28, y: s.h * 0.22, collected: false},
      {x: s.w * 0.45, y: s.h * 0.78, collected: false},
      {x: s.w * 0.58, y: s.h * 0.28, collected: false},
      {x: s.w * 0.72, y: s.h * 0.72, collected: false},
      {x: s.w * 0.84, y: s.h * 0.22, collected: false},
    ];

    const speedMult = config.pace === 'Intense' ? 1.35 : config.pace === 'Relaxed' ? 0.75 : 1;
    s.stalkers = [
      {x: s.w * 0.42, y: s.h * 0.4, vx: 95 * speedMult, vy: 78 * speedMult},
      {x: s.w * 0.68, y: s.h * 0.55, vx: -85 * speedMult, vy: 92 * speedMult},
      {x: s.w * 0.82, y: s.h * 0.3, vx: -75 * speedMult, vy: -82 * speedMult},
    ];

    setFusesCollected(0);
    setElapsedSec(0);
    setState('PLAYING');
  }, [config.pace]);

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

    const down = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && stateRef.current === 'PLAYING') {
        e.preventDefault();
      }
      simRef.current.keys.add(e.key.toLowerCase());
    };
    const up = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      simRef.current.keys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      simRef.current.w = rect.width;
      simRef.current.h = rect.height;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const s = simRef.current;

      if (stateRef.current === 'PLAYING') {
        let mx = 0;
        let my = 0;
        if (s.keys.has('w') || s.keys.has('arrowup')) my -= 1;
        if (s.keys.has('s') || s.keys.has('arrowdown')) my += 1;
        if (s.keys.has('a') || s.keys.has('arrowleft')) mx -= 1;
        if (s.keys.has('d') || s.keys.has('arrowright')) mx += 1;

        const moveSpeed = config.modifier.includes('Sprint') ? 255 : 200;
        if (mx !== 0 || my !== 0) {
          const mag = Math.hypot(mx, my);
          s.px += (mx / mag) * moveSpeed * dt;
          s.py += (my / mag) * moveSpeed * dt;
          if (!s.pointerActive) s.aimAngle = Math.atan2(my, mx);
        } else if (s.pointerActive) {
          const dx = s.pointerX - s.px;
          const dy = s.pointerY - s.py;
          const dist = Math.hypot(dx, dy);
          s.aimAngle = Math.atan2(dy, dx);
          if (dist > 14) {
            s.px += (dx / dist) * moveSpeed * dt;
            s.py += (dy / dist) * moveSpeed * dt;
          }
        }

        s.px = Math.max(20, Math.min(s.w - 20, s.px));
        s.py = Math.max(20, Math.min(s.h - 20, s.py));

        // Collect fuses
        let count = 0;
        for (const f of s.fuses) {
          if (!f.collected && Math.hypot(f.x - s.px, f.y - s.py) < 22) {
            f.collected = true;
            soundFx.playPickup(2);
          }
          if (f.collected) count++;
        }
        setFusesCollected(count);
        setElapsedSec(Math.floor((now - s.startTime) / 1000));

        // Check exit hatch
        if (count === s.fuses.length && Math.hypot(s.exitX - s.px, s.exitY - s.py) < 28) {
          soundFx.playWaveClear();
          setState('ESCAPED');
        }

        // Move stalkers
        for (const st of s.stalkers) {
          st.x += st.vx * dt;
          st.y += st.vy * dt;
          if (st.x < 24 || st.x > s.w - 24) st.vx *= -1;
          if (st.y < 24 || st.y > s.h - 24) st.vy *= -1;

          if (Math.hypot(st.x - s.px, st.y - s.py) < 22) {
            soundFx.playHit();
            setState('CAUGHT');
          }
        }
      }

      // Draw dark facility floor
      ctx.fillStyle = '#06070d';
      ctx.fillRect(0, 0, s.w, s.h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < s.w; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, s.h);
        ctx.stroke();
      }
      for (let gy = 40; gy < s.h; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(s.w, gy);
        ctx.stroke();
      }

      // Flashlight cone
      const coneSpread = config.modifier.includes('Wide') ? 0.56 : 0.38;
      const coneReach = config.modifier.includes('Wide') ? 270 : 210;
      const coneGrad = ctx.createRadialGradient(s.px, s.py, 10, s.px, s.py, coneReach);
      coneGrad.addColorStop(0, 'rgba(248, 250, 252, 0.34)');
      coneGrad.addColorStop(0.6, 'rgba(148, 163, 184, 0.12)');
      coneGrad.addColorStop(1, 'rgba(6, 7, 13, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(s.px, s.py);
      ctx.arc(s.px, s.py, coneReach, s.aimAngle - coneSpread, s.aimAngle + coneSpread);
      ctx.closePath();
      ctx.fill();

      // Fuses (subtle pulse even in dark)
      for (const f of s.fuses) {
        if (f.collected) continue;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(f.x, f.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      // Exit hatch
      const allCollected = s.fuses.every((f) => f.collected);
      ctx.strokeStyle = allCollected ? '#10b981' : '#475569';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(s.exitX - 18, s.exitY - 18, 36, 36);
      ctx.fillStyle = allCollected ? 'rgba(16, 185, 129, 0.25)' : 'rgba(71, 85, 105, 0.15)';
      ctx.fillRect(s.exitX - 18, s.exitY - 18, 36, 36);

      // Stalkers (glowing eyes)
      for (const st of s.stalkers) {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
        ctx.beginPath();
        ctx.arc(st.x, st.y, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(st.x - 4, st.y - 2, 2.5, 0, Math.PI * 2);
        ctx.arc(st.x + 4, st.y - 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = accent.primary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.px, s.py, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [accent.primary, config.modifier]);

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1224] overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-800/80 bg-[#0a0f1f] flex flex-wrap items-center justify-between gap-4 text-sm">
        <div className="flex items-center gap-6">
          <div>
            <span className="text-xs text-slate-400 block">Fuses Recovered</span>
            <span className="font-mono font-semibold text-amber-300 tabular-nums">
              {fusesCollected} / 5
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Exit Status</span>
            <span className="font-mono font-semibold text-white">
              {fusesCollected === 5 ? 'UNLOCKED (RIGHT)' : 'LOCKED'}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Time</span>
            <span className="font-mono font-semibold text-slate-200 tabular-nums">
              {elapsedSec}s
            </span>
          </div>
        </div>
        <span className="text-xs text-slate-400">
          WASD / Arrows or Pointer to move &amp; aim beam
        </span>
      </div>

      <div className="relative h-[420px] bg-[#06070d]">
        <canvas
          ref={canvasRef}
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            simRef.current.pointerActive = true;
            simRef.current.pointerX = e.clientX - rect.left;
            simRef.current.pointerY = e.clientY - rect.top;
          }}
          onPointerLeave={() => {
            simRef.current.pointerActive = false;
          }}
          className="w-full h-full block touch-none cursor-crosshair"
        />

        {state === 'MENU' && (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#06070d]/82">
            <div className="max-w-md w-full rounded-xl border border-slate-800 bg-[#0d1224] p-6 text-center">
              <Flashlight className="w-7 h-7 text-rose-400 mx-auto" aria-hidden="true" />
              <h3 className="mt-2 font-display text-2xl font-bold text-white">{game.title}</h3>
              <p className="mt-2 text-sm text-slate-300">
                Collect all 5 yellow emergency fuses in the dark, avoid the red stalkers, and reach the green exit hatch on the right.
              </p>
              <button
                type="button"
                onClick={startHorror}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Enter Sector</span>
              </button>
            </div>
          </div>
        )}

        {(state === 'ESCAPED' || state === 'CAUGHT') && (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#06070d]/85">
            <div className="max-w-sm w-full rounded-xl border border-slate-800 bg-[#0d1224] p-6 text-center">
              <h3 className="font-display text-2xl font-bold text-white">
                {state === 'ESCAPED' ? 'You Escaped!' : 'Signal Lost'}
              </h3>
              <p className="mt-2 text-sm text-slate-300">
                {state === 'ESCAPED'
                  ? `All 5 fuses restored in ${elapsedSec} seconds.`
                  : `Caught by an anomaly after recovering ${fusesCollected} of 5 fuses.`}
              </p>
              <button
                type="button"
                onClick={startHorror}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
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

/* ============================================================================
 * ROLEPLAY BRANCHING ENGINE
 * ========================================================================== */
interface RoleplayChoice {
  label: string;
  goldDelta: number;
  hpDelta: number;
  renownDelta: number;
  outcome: string;
  nextStep: number;
}

function RoleplayExperience({game}: {game: StudioGame}) {
  const config = game.config ?? {
    theme: 'Royal Violet',
    pace: 'Balanced',
    modifier: 'Guild Favor Boost',
  };

  const [role, setRole] = useState<'Scout' | 'Artificer' | 'Envoy' | null>(null);
  const [step, setStep] = useState(0);
  const [hp, setHp] = useState(100);
  const [gold, setGold] = useState(50);
  const [renown, setRenown] = useState(config.modifier.includes('Favor') ? 15 : 0);
  const [log, setLog] = useState<string[]>([]);

  const scenes: Array<{
    title: string;
    prompt: string;
    choices: RoleplayChoice[];
  }> = [
    {
      title: 'Arrival at the Outer Gate',
      prompt: `Your caravan reaches the mist-covered walls of ${game.title}. The gatekeeper demands a toll or a sworn guild writ before dusk.`,
      choices: [
        {
          label: 'Present your guild seal and negotiate safe passage',
          goldDelta: 0,
          hpDelta: 0,
          renownDelta: 15,
          outcome: 'The captain salutes your credentials and waves your wagon through without toll.',
          nextStep: 1,
        },
        {
          label: 'Pay 20 Gold for priority caravan entry',
          goldDelta: -20,
          hpDelta: 0,
          renownDelta: 5,
          outcome: 'Coins change hands quickly; merchants nearby take note of your wealth.',
          nextStep: 1,
        },
        {
          label: 'Slip through the ruined culvert beneath the watchtower',
          goldDelta: 15,
          hpDelta: -15,
          renownDelta: 5,
          outcome: 'You scrape past jagged masonry but uncover a dropped coin pouch inside.',
          nextStep: 1,
        },
      ],
    },
    {
      title: 'The Market Square Contract',
      prompt: `At the central plaza, two factions bid for help: the Foundry Guild needs an escort, while the Archivists seek lost ledger pages.`,
      choices: [
        {
          label: 'Escort the Foundry supply cart to the east ridge',
          goldDelta: 65,
          hpDelta: -10,
          renownDelta: 20,
          outcome: 'You fend off ridge raiders and earn a generous Foundry payout.',
          nextStep: 2,
        },
        {
          label: 'Recover the Archivist cipher from the old vault',
          goldDelta: 40,
          hpDelta: 0,
          renownDelta: 30,
          outcome: 'Your careful inspection unlocks the vault safely and wins Archivist favor.',
          nextStep: 2,
        },
      ],
    },
    {
      title: 'Council Night',
      prompt: `A storm gathers over ${game.title} as the town council convenes. Your standing determines who leads the frontier charter.`,
      choices: [
        {
          label: 'Fund public lanterns for the lower district (40 Gold)',
          goldDelta: -40,
          hpDelta: 10,
          renownDelta: 35,
          outcome: 'The town rallies behind your leadership as lanterns brighten the storm.',
          nextStep: 3,
        },
        {
          label: 'Broker a trade pact between both rival guilds',
          goldDelta: 50,
          hpDelta: 0,
          renownDelta: 25,
          outcome: 'Both guilds sign the charter, securing prosperity for the season.',
          nextStep: 3,
        },
      ],
    },
  ];

  const chooseRole = (picked: 'Scout' | 'Artificer' | 'Envoy') => {
    setRole(picked);
    setStep(0);
    setHp(picked === 'Scout' ? 110 : 100);
    setGold(picked === 'Artificer' ? 90 : 50);
    setRenown((picked === 'Envoy' ? 20 : 5) + (config.modifier.includes('Favor') ? 15 : 0));
    setLog([`You entered ${game.title} as a ${picked}.`]);
    soundFx.playWaveClear();
  };

  const pickChoice = (c: RoleplayChoice) => {
    setGold((g) => Math.max(0, g + c.goldDelta));
    setHp((h) => Math.max(0, Math.min(120, h + c.hpDelta)));
    setRenown((r) => r + c.renownDelta);
    setLog((prev) => [c.outcome, ...prev]);
    setStep(c.nextStep);
    soundFx.playPickup(c.nextStep + 1);
  };

  const resetRoleplay = () => {
    setRole(null);
    setStep(0);
    setLog([]);
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1224] overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-800/80 bg-[#0a0f1f] flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <div>
            <span className="text-xs text-slate-400 block">Character</span>
            <span className="font-semibold text-white">{role ?? 'Select Origin'}</span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Health</span>
            <span className="font-mono font-semibold text-emerald-300 tabular-nums">{hp}</span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Gold</span>
            <span className="font-mono font-semibold text-amber-300 tabular-nums">{gold}</span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Renown</span>
            <span className="font-mono font-semibold text-violet-300 tabular-nums">{renown}</span>
          </div>
        </div>

        {role && (
          <button
            type="button"
            onClick={resetRoleplay}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restart Story</span>
          </button>
        )}
      </div>

      <div className="p-6 sm:p-8">
        {!role ? (
          <div>
            <p className="text-xs font-mono text-blue-300">
              {game.title} · {config.theme} · {config.modifier}
            </p>
            <h3 className="mt-2 font-display text-2xl font-bold text-white">
              Choose Your Roleplay Origin
            </h3>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                {id: 'Scout' as const, icon: Compass, perk: '110 Health · Agile Pathfinder'},
                {id: 'Artificer' as const, icon: Zap, perk: '90 Gold · Master Crafter'},
                {id: 'Envoy' as const, icon: Sparkles, perk: '20 Renown · Silver Tongue'},
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => chooseRole(item.id)}
                    className="p-4 rounded-xl border border-slate-800 bg-[#10162c] hover:border-blue-500 text-left transition-colors cursor-pointer"
                  >
                    <Icon className="w-5 h-5 text-blue-400" aria-hidden="true" />
                    <h4 className="mt-2.5 font-display text-base font-bold text-white">
                      {item.id}
                    </h4>
                    <p className="mt-1 text-xs text-slate-400">{item.perk}</p>
                  </button>
                );
              })}
            </div>
          </div>
        ) : step < scenes.length ? (
          <div>
            <p className="text-xs font-mono text-blue-300">
              Chapter {step + 1} of {scenes.length}
            </p>
            <h3 className="mt-1.5 font-display text-2xl font-bold text-white">
              {scenes[step].title}
            </h3>
            <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
              {scenes[step].prompt}
            </p>

            <div className="mt-6 space-y-3">
              {scenes[step].choices.map((choice, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => pickChoice(choice)}
                  disabled={choice.goldDelta < 0 && gold < Math.abs(choice.goldDelta)}
                  className="w-full p-4 rounded-xl border border-slate-800 bg-[#10162c] hover:border-blue-500 disabled:opacity-45 disabled:cursor-not-allowed text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
                >
                  <span className="text-sm font-medium text-white">{choice.label}</span>
                  <span className="font-mono text-xs text-blue-300 whitespace-nowrap shrink-0">
                    Choose
                  </span>
                </button>
              ))}
            </div>

            {log.length > 0 && (
              <div className="mt-6 pt-4 border-t border-slate-800/80 text-xs text-slate-400">
                Latest: <span className="text-slate-200">{log[0]}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-4">
            <Shield className="w-8 h-8 text-blue-400 mx-auto" aria-hidden="true" />
            <h3 className="mt-3 font-display text-2xl font-bold text-white">
              Chapter Complete — {renown >= 50 ? 'Legend of the Frontier' : 'Seasoned Traveler'}
            </h3>
            <p className="mt-2 text-sm text-slate-300 max-w-md mx-auto">
              You finished your journey in {game.title} as a {role} with {renown} Renown and {gold} Gold.
            </p>
            <button
              type="button"
              onClick={resetRoleplay}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Play New Origin</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
