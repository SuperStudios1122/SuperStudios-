import {useCallback, useEffect, useRef, useState} from 'react';
import {
  Crosshair,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {getPassBonuses} from '../data/playerProfile';
import {soundFx} from '../utils/soundFx';
import {OwnerTag} from './OwnerTag';
import {PassBadges} from './PassBadges';
import {PlayerTags} from './PlayerTags';

type DoomState = 'MENU' | 'PLAYING' | 'PAUSED' | 'SECTOR_CLEAR' | 'GAME_OVER' | 'VICTORY';

interface SuperDoomGameProps {
  playerUsername?: string;
  playerRole?: 'owner' | 'player';
  playerTags?: string[];
  ownedPasses?: string[];
  onEarnSuperbs?: (amount: number) => void;
}

interface DoomWeapon {
  id: 'pistol' | 'shotgun' | 'plasma' | 'cannon';
  slot: number;
  name: string;
  damage: number;
  pellets: number;
  spread: number;
  cooldown: number;
  ammoKey: 'inf' | 'shells' | 'cells';
  ammoCost: number;
  color: string;
}

const DOOM_WEAPONS: DoomWeapon[] = [
  {
    id: 'pistol',
    slot: 1,
    name: 'Pulse Pistol',
    damage: 34,
    pellets: 1,
    spread: 0.015,
    cooldown: 0.25,
    ammoKey: 'inf',
    ammoCost: 0,
    color: '#60a5fa',
  },
  {
    id: 'shotgun',
    slot: 2,
    name: 'Hellfire Shotgun',
    damage: 22,
    pellets: 5,
    spread: 0.14,
    cooldown: 0.58,
    ammoKey: 'shells',
    ammoCost: 1,
    color: '#fbbf24',
  },
  {
    id: 'plasma',
    slot: 3,
    name: 'Plasma Rifle',
    damage: 30,
    pellets: 1,
    spread: 0.03,
    cooldown: 0.12,
    ammoKey: 'cells',
    ammoCost: 1,
    color: '#38bdf8',
  },
  {
    id: 'cannon',
    slot: 4,
    name: 'Doom Cannon',
    damage: 145,
    pellets: 1,
    spread: 0.01,
    cooldown: 0.85,
    ammoKey: 'cells',
    ammoCost: 5,
    color: '#34d399',
  },
];

type EnemyKind = 'imp' | 'bruiser' | 'drone' | 'baron';

interface DoomEnemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  attackCooldown: number;
  hitFlash: number;
  superbReward: number;
  alive: boolean;
}

type PickupKind = 'medkit' | 'armor' | 'shells' | 'cells' | 'superbs' | 'plasma_gun' | 'cannon_gun';

interface DoomPickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  collected: boolean;
}

interface DemonBolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  color: string;
  life: number;
}

interface SectorConfig {
  name: string;
  subtitle: string;
  grid: number[][];
  spawn: {x: number; y: number; angle: number};
  enemies: Array<{kind: EnemyKind; x: number; y: number}>;
  pickups: Array<{kind: PickupKind; x: number; y: number}>;
}

// 1 = steel wall, 2 = crimson hellbrick, 3 = obsidian pillar, 4 = exit portal
const SECTORS: SectorConfig[] = [
  {
    name: 'Sector 01 · Outpost Breach',
    subtitle: 'Eliminate all demon scouts and step into the green Exit Portal.',
    grid: [
      [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
      [2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2],
      [2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2],
      [2, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 2],
      [2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2],
      [2, 1, 0, 1, 1, 1, 0, 3, 3, 0, 1, 1, 0, 1, 1, 2],
      [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
      [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4],
      [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4],
      [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
      [2, 1, 0, 1, 1, 1, 0, 3, 3, 0, 1, 1, 0, 1, 1, 2],
      [2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2],
      [2, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 2],
      [2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2],
      [2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2],
      [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    ],
    spawn: {x: 2.2, y: 8.0, angle: 0},
    enemies: [
      {kind: 'imp', x: 6.5, y: 2.5},
      {kind: 'imp', x: 6.5, y: 13.5},
      {kind: 'imp', x: 9.5, y: 8.0},
      {kind: 'bruiser', x: 12.5, y: 4.5},
      {kind: 'bruiser', x: 12.5, y: 11.5},
      {kind: 'drone', x: 13.8, y: 8.0},
    ],
    pickups: [
      {kind: 'shells', x: 3.5, y: 6.5},
      {kind: 'superbs', x: 2.5, y: 2.5},
      {kind: 'plasma_gun', x: 8.0, y: 2.5},
      {kind: 'medkit', x: 8.0, y: 13.5},
      {kind: 'armor', x: 12.0, y: 8.0},
      {kind: 'superbs', x: 14.0, y: 2.0},
    ],
  },
  {
    name: 'Sector 02 · Crimson Reactor',
    subtitle: 'Heavy Bruisers and Caco-Drones guard the core. Grab the Doom Cannon!',
    grid: [
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1],
      [1, 0, 3, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0, 3, 0, 1],
      [1, 0, 0, 0, 0, 0, 2, 0, 0, 2, 0, 0, 0, 0, 0, 1],
      [1, 2, 2, 0, 2, 0, 2, 0, 0, 2, 0, 2, 0, 2, 2, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 0, 0, 3, 0, 0, 3, 0, 0, 3, 0, 0, 3, 0, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4],
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4],
      [1, 0, 0, 3, 0, 0, 3, 0, 0, 3, 0, 0, 3, 0, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 2, 2, 0, 2, 0, 2, 0, 0, 2, 0, 2, 0, 2, 2, 1],
      [1, 0, 0, 0, 0, 0, 2, 0, 0, 2, 0, 0, 0, 0, 0, 1],
      [1, 0, 3, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0, 3, 0, 1],
      [1, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ],
    spawn: {x: 1.8, y: 8.0, angle: 0},
    enemies: [
      {kind: 'imp', x: 5.5, y: 5.5},
      {kind: 'imp', x: 5.5, y: 10.5},
      {kind: 'drone', x: 8.0, y: 2.5},
      {kind: 'drone', x: 8.0, y: 13.5},
      {kind: 'bruiser', x: 11.5, y: 5.5},
      {kind: 'bruiser', x: 11.5, y: 10.5},
      {kind: 'bruiser', x: 13.5, y: 8.0},
    ],
    pickups: [
      {kind: 'cells', x: 3.5, y: 8.0},
      {kind: 'medkit', x: 5.5, y: 2.5},
      {kind: 'shells', x: 5.5, y: 13.5},
      {kind: 'cannon_gun', x: 8.0, y: 8.0},
      {kind: 'armor', x: 11.0, y: 2.5},
      {kind: 'superbs', x: 14.0, y: 1.8},
      {kind: 'superbs', x: 14.0, y: 14.2},
    ],
  },
  {
    name: 'Sector 03 · Hellfire Sanctum',
    subtitle: 'Defeat the Cyber-Baron and his elite guard to seal the Sanctum!',
    grid: [
      [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
      [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
      [2, 0, 3, 0, 0, 3, 0, 0, 0, 0, 3, 0, 0, 3, 0, 2],
      [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
      [2, 0, 0, 2, 2, 0, 0, 0, 0, 0, 0, 2, 2, 0, 0, 2],
      [2, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 2],
      [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
      [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4],
      [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4],
      [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
      [2, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 2],
      [2, 0, 0, 2, 2, 0, 0, 0, 0, 0, 0, 2, 2, 0, 0, 2],
      [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
      [2, 0, 3, 0, 0, 3, 0, 0, 0, 0, 3, 0, 0, 3, 0, 2],
      [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
      [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    ],
    spawn: {x: 1.8, y: 8.0, angle: 0},
    enemies: [
      {kind: 'imp', x: 5.5, y: 3.5},
      {kind: 'imp', x: 5.5, y: 12.5},
      {kind: 'drone', x: 8.5, y: 2.5},
      {kind: 'drone', x: 8.5, y: 13.5},
      {kind: 'bruiser', x: 10.5, y: 5.5},
      {kind: 'bruiser', x: 10.5, y: 10.5},
      {kind: 'baron', x: 12.8, y: 8.0},
    ],
    pickups: [
      {kind: 'medkit', x: 3.5, y: 3.5},
      {kind: 'armor', x: 3.5, y: 12.5},
      {kind: 'shells', x: 6.5, y: 8.0},
      {kind: 'cells', x: 8.5, y: 6.0},
      {kind: 'cells', x: 8.5, y: 10.0},
      {kind: 'medkit', x: 12.0, y: 2.0},
      {kind: 'superbs', x: 14.0, y: 2.0},
      {kind: 'superbs', x: 14.0, y: 14.0},
    ],
  },
];

const RENDER_W = 640;
const RENDER_H = 360;
const FOV = Math.PI / 3; // 60 degrees

function createEnemy(id: number, kind: EnemyKind, x: number, y: number): DoomEnemy {
  if (kind === 'baron') {
    return {
      id,
      kind,
      x,
      y,
      hp: 420,
      maxHp: 420,
      speed: 1.25,
      radius: 0.36,
      attackCooldown: 1.2,
      hitFlash: 0,
      superbReward: 120,
      alive: true,
    };
  }
  if (kind === 'bruiser') {
    return {
      id,
      kind,
      x,
      y,
      hp: 115,
      maxHp: 115,
      speed: 1.45,
      radius: 0.28,
      attackCooldown: 1.4,
      hitFlash: 0,
      superbReward: 40,
      alive: true,
    };
  }
  if (kind === 'drone') {
    return {
      id,
      kind,
      x,
      y,
      hp: 75,
      maxHp: 75,
      speed: 1.85,
      radius: 0.25,
      attackCooldown: 1.5,
      hitFlash: 0,
      superbReward: 35,
      alive: true,
    };
  }
  return {
    id,
    kind: 'imp',
    x,
    y,
    hp: 60,
    maxHp: 60,
    speed: 1.65,
    radius: 0.25,
    attackCooldown: 1.6,
    hitFlash: 0,
    superbReward: 25,
    alive: true,
  };
}

export function SuperDoomGame({
  playerUsername = 'Marine',
  playerRole = 'player',
  playerTags = [],
  ownedPasses = [],
  onEarnSuperbs,
}: SuperDoomGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const passBonuses = getPassBonuses(ownedPasses);
  const maxHp = 100 + passBonuses.bonusMaxHp;

  const [gameState, setGameState] = useState<DoomState>('MENU');
  const [sectorIndex, setSectorIndex] = useState(0);
  const [hp, setHp] = useState(maxHp);
  const [armor, setArmor] = useState(25);
  const [shells, setShells] = useState(16);
  const [cells, setCells] = useState(25);
  const [unlockedWeapons, setUnlockedWeapons] = useState<string[]>(['pistol', 'shotgun']);
  const [activeWeaponId, setActiveWeaponId] = useState<DoomWeapon['id']>('shotgun');
  const [kills, setKills] = useState(0);
  const [demonsLeft, setDemonsLeft] = useState(SECTORS[0].enemies.length);
  const [runSuperbs, setRunSuperbs] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [bannerMsg, setBannerMsg] = useState('');

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const activeWeaponRef = useRef(activeWeaponId);
  activeWeaponRef.current = activeWeaponId;
  const unlockedWeaponsRef = useRef(unlockedWeapons);
  unlockedWeaponsRef.current = unlockedWeapons;
  const onEarnSuperbsRef = useRef(onEarnSuperbs);
  onEarnSuperbsRef.current = onEarnSuperbs;
  const passBonusesRef = useRef(passBonuses);
  passBonusesRef.current = passBonuses;
  const maxHpRef = useRef(maxHp);
  maxHpRef.current = maxHp;

  const simRef = useRef({
    px: 2.2,
    py: 8.0,
    angle: 0,
    hp: maxHp,
    armor: 25,
    shells: 16,
    cells: 25,
    sectorIdx: 0,
    grid: SECTORS[0].grid,
    enemies: [] as DoomEnemy[],
    pickups: [] as DoomPickup[],
    bolts: [] as DemonBolt[],
    keys: new Set<string>(),
    fireCooldown: 0,
    weaponKick: 0,
    muzzleFlash: 0,
    damageFlash: 0,
    pickupFlash: 0,
    walkBob: 0,
    mouseDown: false,
    lastMouseX: null as number | null,
    turnManual: 0, // -1 left, +1 right from on-screen buttons
  });

  useEffect(() => {
    soundFx.enabled = soundEnabled;
  }, [soundEnabled]);

  const showBanner = useCallback((msg: string) => {
    setBannerMsg(msg);
  }, []);

  const loadSector = useCallback((idx: number, resetPlayerStats: boolean) => {
    const cfg = SECTORS[idx];
    const s = simRef.current;
    s.sectorIdx = idx;
    s.grid = cfg.grid;
    s.px = cfg.spawn.x;
    s.py = cfg.spawn.y;
    s.angle = cfg.spawn.angle;
    s.enemies = cfg.enemies.map((e, i) => createEnemy(i + 1, e.kind, e.x, e.y));
    s.pickups = cfg.pickups.map((p, i) => ({
      id: i + 1,
      kind: p.kind,
      x: p.x,
      y: p.y,
      collected: false,
    }));
    s.bolts = [];
    s.fireCooldown = 0;
    s.weaponKick = 0;
    s.muzzleFlash = 0;
    s.damageFlash = 0;

    if (resetPlayerStats) {
      const startHp = maxHpRef.current;
      s.hp = startHp;
      s.armor = 25;
      s.shells = 16;
      s.cells = 25;
      setHp(startHp);
      setArmor(25);
      setShells(16);
      setCells(25);
      setUnlockedWeapons(['pistol', 'shotgun']);
      unlockedWeaponsRef.current = ['pistol', 'shotgun'];
      setActiveWeaponId('shotgun');
      activeWeaponRef.current = 'shotgun';
      setKills(0);
      setRunSuperbs(0);
    }

    setSectorIndex(idx);
    setDemonsLeft(s.enemies.length);
    setGameState('PLAYING');
    showBanner(`${cfg.name} — ${cfg.subtitle}`);
  }, [showBanner]);

  const startRun = useCallback(() => {
    loadSector(0, true);
    soundFx.playWaveClear();
  }, [loadSector]);

  const selectWeapon = useCallback((id: DoomWeapon['id']) => {
    if (!unlockedWeaponsRef.current.includes(id)) return;
    setActiveWeaponId(id);
    activeWeaponRef.current = id;
  }, []);

  const fireDoomWeapon = useCallback(() => {
    const s = simRef.current;
    if (gameStateRef.current !== 'PLAYING') return;
    if (s.fireCooldown > 0) return;

    const weapon =
      DOOM_WEAPONS.find((w) => w.id === activeWeaponRef.current) ?? DOOM_WEAPONS[0];

    if (weapon.ammoKey === 'shells') {
      if (s.shells < weapon.ammoCost) {
        selectWeapon('pistol');
        return;
      }
      s.shells -= weapon.ammoCost;
      setShells(s.shells);
    } else if (weapon.ammoKey === 'cells') {
      if (s.cells < weapon.ammoCost) {
        selectWeapon('pistol');
        return;
      }
      s.cells -= weapon.ammoCost;
      setCells(s.cells);
    }

    s.fireCooldown = weapon.cooldown * passBonusesRef.current.reloadFactor;
    s.weaponKick = 1;
    s.muzzleFlash = 0.08;
    soundFx.playPulse();

    const grid = s.grid;

    // Cast hitscan ray per pellet
    for (let p = 0; p < weapon.pellets; p++) {
      const rayAngle = s.angle + (Math.random() - 0.5) * weapon.spread;
      const cos = Math.cos(rayAngle);
      const sin = Math.sin(rayAngle);

      // Find wall hit distance
      let wallDist = 20;
      for (let d = 0.05; d < 20; d += 0.06) {
        const tx = Math.floor(s.px + cos * d);
        const ty = Math.floor(s.py + sin * d);
        if (ty < 0 || ty >= grid.length || tx < 0 || tx >= grid[0].length || grid[ty][tx] > 0) {
          wallDist = d;
          break;
        }
      }

      // Check closest living enemy intersecting ray
      let hitEnemy: DoomEnemy | null = null;
      let bestDist = wallDist;

      for (const enemy of s.enemies) {
        if (!enemy.alive) continue;
        const dx = enemy.x - s.px;
        const dy = enemy.y - s.py;
        const proj = dx * cos + dy * sin;
        if (proj <= 0.1 || proj >= bestDist) continue;
        const perp = Math.abs(dx * -sin + dy * cos);
        if (perp <= enemy.radius + 0.16) {
          bestDist = proj;
          hitEnemy = enemy;
        }
      }

      if (hitEnemy) {
        hitEnemy.hp -= weapon.damage;
        hitEnemy.hitFlash = 0.12;
        if (hitEnemy.hp <= 0 && hitEnemy.alive) {
          hitEnemy.alive = false;
          soundFx.playDestroy();
          const reward = Math.round(
            hitEnemy.superbReward * passBonusesRef.current.superbsMultiplier
          );
          setKills((k) => k + 1);
          setRunSuperbs((prev) => prev + reward);
          onEarnSuperbsRef.current?.(reward);
          const remaining = s.enemies.filter((e) => e.alive).length;
          setDemonsLeft(remaining);
          if (remaining === 0) {
            showBanner('All demons eliminated! Enter the green Exit Portal on the east wall!');
            soundFx.playWaveClear();
          }
        } else {
          soundFx.playHit();
        }
      }
    }
  }, [selectWeapon, showBanner]);

  // Keyboard listeners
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
      const k = e.key.toLowerCase();
      if (
        ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) &&
        gameStateRef.current === 'PLAYING'
      ) {
        e.preventDefault();
      }
      simRef.current.keys.add(k);

      if (gameStateRef.current === 'PLAYING') {
        if (k === ' ') fireDoomWeapon();
        if (k === '1') selectWeapon('pistol');
        if (k === '2') selectWeapon('shotgun');
        if (k === '3') selectWeapon('plasma');
        if (k === '4') selectWeapon('cannon');
        if (k === 'p') setGameState('PAUSED');
      } else if (k === 'p' && gameStateRef.current === 'PAUSED') {
        setGameState('PLAYING');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      simRef.current.keys.delete(e.key.toLowerCase());
    };

    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === canvasRef.current);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
    };
  }, [fireDoomWeapon, selectWeapon]);

  // Main Game Loop + 2.5D Raycast Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = RENDER_W;
    canvas.height = RENDER_H;

    const isBlocked = (x: number, y: number, grid: number[][], radius = 0.24): boolean => {
      const checks = [
        [x - radius, y - radius],
        [x + radius, y - radius],
        [x - radius, y + radius],
        [x + radius, y + radius],
      ];
      for (const [cx, cy] of checks) {
        const gx = Math.floor(cx);
        const gy = Math.floor(cy);
        if (gy < 0 || gy >= grid.length || gx < 0 || gx >= grid[0].length) return true;
        const cell = grid[gy][gx];
        if (cell > 0 && cell !== 4) return true;
        // Exit portal (4) stays solid until all enemies are dead
        if (cell === 4 && simRef.current.enemies.some((e) => e.alive)) return true;
      }
      return false;
    };

    let last = performance.now();
    let raf = 0;
    const zBuffer = new Float32Array(RENDER_W);

    const stepAndRender = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const s = simRef.current;

      if (s.fireCooldown > 0) s.fireCooldown = Math.max(0, s.fireCooldown - dt);
      if (s.weaponKick > 0) s.weaponKick = Math.max(0, s.weaponKick - dt * 5.2);
      if (s.muzzleFlash > 0) s.muzzleFlash = Math.max(0, s.muzzleFlash - dt);
      if (s.damageFlash > 0) s.damageFlash = Math.max(0, s.damageFlash - dt * 2.5);
      if (s.pickupFlash > 0) s.pickupFlash = Math.max(0, s.pickupFlash - dt * 2.8);

      if (gameStateRef.current === 'PLAYING') {
        if (s.mouseDown) {
          fireDoomWeapon();
        }

        // Turning via keyboard or button
        const turnSpeed = 2.4;
        if (s.keys.has('arrowleft') || s.keys.has('q') || s.turnManual < 0) {
          s.angle -= turnSpeed * dt;
        }
        if (s.keys.has('arrowright') || s.keys.has('e') || s.turnManual > 0) {
          s.angle += turnSpeed * dt;
        }

        // Movement (W/S/Up/Down forward-back, A/D strafe)
        let fwd = 0;
        let strafe = 0;
        if (s.keys.has('w') || s.keys.has('arrowup')) fwd += 1;
        if (s.keys.has('s') || s.keys.has('arrowdown')) fwd -= 1;
        if (s.keys.has('d')) strafe += 1;
        if (s.keys.has('a')) strafe -= 1;

        const moveSpeed = 3.5;
        if (fwd !== 0 || strafe !== 0) {
          const cos = Math.cos(s.angle);
          const sin = Math.sin(s.angle);
          let dx = cos * fwd - sin * strafe;
          let dy = sin * fwd + cos * strafe;
          const mag = Math.hypot(dx, dy) || 1;
          dx = (dx / mag) * moveSpeed * dt;
          dy = (dy / mag) * moveSpeed * dt;

          if (!isBlocked(s.px + dx, s.py, s.grid)) s.px += dx;
          if (!isBlocked(s.px, s.py + dy, s.grid)) s.py += dy;
          s.walkBob += dt * 10;
        }

        // Check Exit Portal win condition
        const cellX = Math.floor(s.px);
        const cellY = Math.floor(s.py);
        const allDead = s.enemies.every((e) => !e.alive);
        if (allDead && s.grid[cellY]?.[cellX] === 4) {
          const sectorBonus = Math.round(120 * passBonusesRef.current.superbsMultiplier);
          setRunSuperbs((prev) => prev + sectorBonus);
          onEarnSuperbsRef.current?.(sectorBonus);
          soundFx.playWaveClear();
          if (document.pointerLockElement === canvas) {
            document.exitPointerLock?.();
          }
          if (s.sectorIdx + 1 < SECTORS.length) {
            setGameState('SECTOR_CLEAR');
          } else {
            setGameState('VICTORY');
          }
        }

        // Pickups
        for (const p of s.pickups) {
          if (p.collected) continue;
          if (Math.hypot(p.x - s.px, p.y - s.py) < 0.6) {
            p.collected = true;
            s.pickupFlash = 0.6;
            soundFx.playPickup(2);
            if (p.kind === 'medkit') {
              s.hp = Math.min(maxHpRef.current, s.hp + 30);
              setHp(s.hp);
              showBanner('+30 Health Medkit');
            } else if (p.kind === 'armor') {
              s.armor = Math.min(100, s.armor + 35);
              setArmor(s.armor);
              showBanner('+35 Armor Vest');
            } else if (p.kind === 'shells') {
              s.shells += 10;
              setShells(s.shells);
              showBanner('+10 Shotgun Shells');
            } else if (p.kind === 'cells') {
              s.cells += 20;
              setCells(s.cells);
              showBanner('+20 Plasma Cells');
            } else if (p.kind === 'superbs') {
              const bonus = Math.round(50 * passBonusesRef.current.superbsMultiplier);
              setRunSuperbs((prev) => prev + bonus);
              onEarnSuperbsRef.current?.(bonus);
              showBanner(`+${bonus} Superbs Shard collected!`);
            } else if (p.kind === 'plasma_gun') {
              if (!unlockedWeaponsRef.current.includes('plasma')) {
                const next = [...unlockedWeaponsRef.current, 'plasma'];
                unlockedWeaponsRef.current = next;
                setUnlockedWeapons(next);
              }
              s.cells += 30;
              setCells(s.cells);
              selectWeapon('plasma');
              showBanner('Unlocked Weapon 3: Plasma Rifle (+30 Cells)!');
            } else if (p.kind === 'cannon_gun') {
              if (!unlockedWeaponsRef.current.includes('cannon')) {
                const next = [...unlockedWeaponsRef.current, 'cannon'];
                unlockedWeaponsRef.current = next;
                setUnlockedWeapons(next);
              }
              s.cells += 35;
              setCells(s.cells);
              selectWeapon('cannon');
              showBanner('Unlocked Weapon 4: Doom Cannon (+35 Cells)!');
            }
          }
        }

        // Update Enemies
        for (const enemy of s.enemies) {
          if (!enemy.alive) continue;
          if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);

          const dx = s.px - enemy.x;
          const dy = s.py - enemy.y;
          const dist = Math.hypot(dx, dy);

          // Check line of sight to player
          let hasLos = dist < 11;
          if (hasLos) {
            const steps = Math.ceil(dist / 0.25);
            for (let k = 1; k < steps; k++) {
              const lx = enemy.x + (dx * k) / steps;
              const ly = enemy.y + (dy * k) / steps;
              const c = s.grid[Math.floor(ly)]?.[Math.floor(lx)];
              if (c && c > 0) {
                hasLos = false;
                break;
              }
            }
          }

          if (hasLos && dist > 1.25) {
            const mx = (dx / dist) * enemy.speed * dt;
            const my = (dy / dist) * enemy.speed * dt;
            if (!isBlocked(enemy.x + mx, enemy.y, s.grid, enemy.radius)) enemy.x += mx;
            if (!isBlocked(enemy.x, enemy.y + my, s.grid, enemy.radius)) enemy.y += my;
          }

          enemy.attackCooldown -= dt;
          if (hasLos && enemy.attackCooldown <= 0) {
            enemy.attackCooldown = enemy.kind === 'baron' ? 1.15 : 1.7 + Math.random() * 0.7;
            if (dist < 1.35) {
              // Melee claw damage
              const rawDmg = enemy.kind === 'baron' ? 22 : 12;
              const absorbed = Math.min(s.armor, Math.floor(rawDmg * 0.5));
              s.armor -= absorbed;
              s.hp = Math.max(0, s.hp - (rawDmg - absorbed));
              s.damageFlash = 0.9;
              setArmor(s.armor);
              setHp(s.hp);
              soundFx.playHit();
              if (s.hp <= 0) {
                if (document.pointerLockElement === canvas) document.exitPointerLock?.();
                setGameState('GAME_OVER');
              }
            } else {
              // Fire demon bolt
              const speed = enemy.kind === 'baron' ? 5.2 : 4.2;
              s.bolts.push({
                x: enemy.x,
                y: enemy.y,
                vx: (dx / dist) * speed,
                vy: (dy / dist) * speed,
                damage: enemy.kind === 'baron' ? 20 : enemy.kind === 'bruiser' ? 14 : 10,
                color:
                  enemy.kind === 'baron'
                    ? '#34d399'
                    : enemy.kind === 'drone'
                      ? '#38bdf8'
                      : '#fb7185',
                life: 3.0,
              });
            }
          }
        }

        // Update Demon Bolts
        for (let i = s.bolts.length - 1; i >= 0; i--) {
          const b = s.bolts[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.life -= dt;
          const cell = s.grid[Math.floor(b.y)]?.[Math.floor(b.x)];
          if (b.life <= 0 || (cell && cell > 0)) {
            s.bolts.splice(i, 1);
            continue;
          }
          if (Math.hypot(b.x - s.px, b.y - s.py) < 0.38) {
            const absorbed = Math.min(s.armor, Math.floor(b.damage * 0.5));
            s.armor -= absorbed;
            s.hp = Math.max(0, s.hp - (b.damage - absorbed));
            s.damageFlash = 0.9;
            setArmor(s.armor);
            setHp(s.hp);
            soundFx.playHit();
            s.bolts.splice(i, 1);
            if (s.hp <= 0) {
              if (document.pointerLockElement === canvas) document.exitPointerLock?.();
              setGameState('GAME_OVER');
            }
          }
        }
      }

      /* ---------------------------------------------------------------
       * RENDER 2.5D RAYCAST VIEW
       * ------------------------------------------------------------- */
      const ceilGrad = ctx.createLinearGradient(0, 0, 0, RENDER_H / 2);
      ceilGrad.addColorStop(0, '#09040a');
      ceilGrad.addColorStop(1, '#260b16');
      ctx.fillStyle = ceilGrad;
      ctx.fillRect(0, 0, RENDER_W, RENDER_H / 2);

      const floorGrad = ctx.createLinearGradient(0, RENDER_H / 2, 0, RENDER_H);
      floorGrad.addColorStop(0, '#130d15');
      floorGrad.addColorStop(1, '#261e29');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, RENDER_H / 2, RENDER_W, RENDER_H / 2);

      const stripW = 2;
      const numRays = RENDER_W / stripW;
      const allDead = s.enemies.every((e) => !e.alive);

      for (let r = 0; r < numRays; r++) {
        const camX = (2 * r) / numRays - 1; // -1 to 1
        const rayAngle = s.angle + Math.atan(camX * Math.tan(FOV / 2));
        const rayDirX = Math.cos(rayAngle);
        const rayDirY = Math.sin(rayAngle);

        let mapX = Math.floor(s.px);
        let mapY = Math.floor(s.py);

        const deltaDistX = Math.abs(1 / (rayDirX || 1e-6));
        const deltaDistY = Math.abs(1 / (rayDirY || 1e-6));

        let stepX = 0;
        let stepY = 0;
        let sideDistX = 0;
        let sideDistY = 0;

        if (rayDirX < 0) {
          stepX = -1;
          sideDistX = (s.px - mapX) * deltaDistX;
        } else {
          stepX = 1;
          sideDistX = (mapX + 1.0 - s.px) * deltaDistX;
        }
        if (rayDirY < 0) {
          stepY = -1;
          sideDistY = (s.py - mapY) * deltaDistY;
        } else {
          stepY = 1;
          sideDistY = (mapY + 1.0 - s.py) * deltaDistY;
        }

        let hit = 0;
        let side = 0;
        let steps = 0;

        while (hit === 0 && steps < 48) {
          steps++;
          if (sideDistX < sideDistY) {
            sideDistX += deltaDistX;
            mapX += stepX;
            side = 0;
          } else {
            sideDistY += deltaDistY;
            mapY += stepY;
            side = 1;
          }
          if (mapY < 0 || mapY >= s.grid.length || mapX < 0 || mapX >= s.grid[0].length) {
            hit = 1;
          } else if (s.grid[mapY][mapX] > 0) {
            hit = s.grid[mapY][mapX];
          }
        }

        const rawDist =
          side === 0
            ? (mapX - s.px + (1 - stepX) / 2) / (rayDirX || 1e-6)
            : (mapY - s.py + (1 - stepY) / 2) / (rayDirY || 1e-6);

        // Fix fisheye
        const perpDist = Math.max(0.1, rawDist * Math.cos(rayAngle - s.angle));
        for (let sx = 0; sx < stripW; sx++) {
          zBuffer[r * stripW + sx] = perpDist;
        }

        const lineHeight = Math.min(RENDER_H * 2.2, RENDER_H / perpDist);
        const drawStart = (RENDER_H - lineHeight) / 2;

        // Texture coordinate on wall (0..1)
        let wallX =
          side === 0 ? s.py + rawDist * rayDirY : s.px + rawDist * rayDirX;
        wallX -= Math.floor(wallX);

        const shade = Math.max(0.18, 1 - perpDist / 13) * (side === 1 ? 0.78 : 1);
        const isSeam = wallX < 0.06 || wallX > 0.94 || Math.abs(wallX - 0.5) < 0.02;

        let rCol = 70;
        let gCol = 85;
        let bCol = 115;

        if (hit === 1) {
          // Steel tech wall
          rCol = isSeam ? 42 : 68;
          gCol = isSeam ? 54 : 88;
          bCol = isSeam ? 78 : 122;
        } else if (hit === 2) {
          // Crimson hellbrick
          rCol = isSeam ? 85 : 152;
          gCol = isSeam ? 22 : 34;
          bCol = isSeam ? 35 : 52;
        } else if (hit === 3) {
          // Obsidian pillar with amber hazard stripe
          const hazard = Math.abs(wallX - 0.5) < 0.14;
          rCol = hazard ? 210 : 48;
          gCol = hazard ? 140 : 45;
          bCol = hazard ? 35 : 64;
        } else if (hit === 4) {
          // Exit portal
          const pulse = 0.75 + Math.sin(now * 0.008) * 0.25;
          if (allDead) {
            rCol = 30;
            gCol = Math.round(215 * pulse);
            bCol = Math.round(135 * pulse);
          } else {
            rCol = Math.round(210 * pulse);
            gCol = 40;
            bCol = 60;
          }
        }

        ctx.fillStyle = `rgb(${Math.round(rCol * shade)}, ${Math.round(gCol * shade)}, ${Math.round(bCol * shade)})`;
        ctx.fillRect(r * stripW, drawStart, stripW, lineHeight);
      }

      /* ---------------------------------------------------------------
       * RENDER 2.5D SPRITES (PICKUPS, ENEMIES, BOLTS) SORTED FAR->NEAR
       * ------------------------------------------------------------- */
      type RenderSprite =
        | {kind: 'enemy'; dist: number; enemy: DoomEnemy}
        | {kind: 'pickup'; dist: number; pickup: DoomPickup}
        | {kind: 'bolt'; dist: number; bolt: DemonBolt};

      const sprites: RenderSprite[] = [];
      for (const e of s.enemies) {
        if (e.alive) {
          sprites.push({
            kind: 'enemy',
            dist: (e.x - s.px) ** 2 + (e.y - s.py) ** 2,
            enemy: e,
          });
        }
      }
      for (const p of s.pickups) {
        if (!p.collected) {
          sprites.push({
            kind: 'pickup',
            dist: (p.x - s.px) ** 2 + (p.y - s.py) ** 2,
            pickup: p,
          });
        }
      }
      for (const b of s.bolts) {
        sprites.push({
          kind: 'bolt',
          dist: (b.x - s.px) ** 2 + (b.y - s.py) ** 2,
          bolt: b,
        });
      }
      sprites.sort((a, b) => b.dist - a.dist);

      const dirX = Math.cos(s.angle);
      const dirY = Math.sin(s.angle);
      const planeScale = Math.tan(FOV / 2);
      const planeX = -dirY * planeScale;
      const planeY = dirX * planeScale;
      const invDet = 1 / (planeX * dirY - dirX * planeY);

      for (const sp of sprites) {
        const sx =
          sp.kind === 'enemy' ? sp.enemy.x : sp.kind === 'pickup' ? sp.pickup.x : sp.bolt.x;
        const sy =
          sp.kind === 'enemy' ? sp.enemy.y : sp.kind === 'pickup' ? sp.pickup.y : sp.bolt.y;

        const relX = sx - s.px;
        const relY = sy - s.py;

        const transformX = invDet * (dirY * relX - dirX * relY);
        const transformY = invDet * (-planeY * relX + planeX * relY);
        if (transformY <= 0.15) continue;

        const screenX = (RENDER_W / 2) * (1 + transformX / transformY);
        const spriteSize = Math.abs(RENDER_H / transformY);

        const scaleFactor =
          sp.kind === 'bolt'
            ? 0.25
            : sp.kind === 'pickup'
              ? 0.42
              : sp.enemy.kind === 'baron'
                ? 1.05
                : 0.78;
        const w = spriteSize * scaleFactor;
        const h = spriteSize * scaleFactor;
        const left = Math.floor(screenX - w / 2);
        const right = Math.ceil(screenX + w / 2);
        if (right < 0 || left >= RENDER_W) continue;

        const vOffset =
          sp.kind === 'pickup'
            ? spriteSize * 0.26
            : sp.kind === 'enemy' && sp.enemy.kind === 'drone'
              ? -spriteSize * 0.08
              : sp.kind === 'enemy'
                ? spriteSize * 0.08
                : 0;
        const top = RENDER_H / 2 - h / 2 + vOffset;

        // Collect visible horizontal spans against Z-buffer
        ctx.save();
        ctx.beginPath();
        let inRun = false;
        let runStart = 0;
        const clampL = Math.max(0, left);
        const clampR = Math.min(RENDER_W - 1, right);
        for (let px = clampL; px <= clampR; px++) {
          const vis = transformY < zBuffer[px];
          if (vis && !inRun) {
            inRun = true;
            runStart = px;
          } else if (!vis && inRun) {
            ctx.rect(runStart, 0, px - runStart, RENDER_H);
            inRun = false;
          }
        }
        if (inRun) {
          ctx.rect(runStart, 0, clampR - runStart + 1, RENDER_H);
        }
        ctx.clip();

        if (sp.kind === 'bolt') {
          ctx.fillStyle = sp.bolt.color;
          ctx.beginPath();
          ctx.arc(screenX, top + h / 2, Math.max(3, w * 0.45), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(screenX, top + h / 2, Math.max(1.5, w * 0.22), 0, Math.PI * 2);
          ctx.fill();
        } else if (sp.kind === 'pickup') {
          const pk = sp.pickup;
          const bob = Math.sin(now * 0.005 + pk.id) * (h * 0.08);
          const py = top + bob;
          if (pk.kind === 'medkit') {
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(screenX - w * 0.35, py + h * 0.25, w * 0.7, h * 0.55);
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(screenX - w * 0.08, py + h * 0.35, w * 0.16, h * 0.35);
            ctx.fillRect(screenX - w * 0.2, py + h * 0.47, w * 0.4, h * 0.12);
          } else if (pk.kind === 'armor') {
            ctx.fillStyle = '#2563eb';
            ctx.strokeStyle = '#93c5fd';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(screenX - w * 0.35, py + h * 0.2);
            ctx.lineTo(screenX + w * 0.35, py + h * 0.2);
            ctx.lineTo(screenX + w * 0.28, py + h * 0.78);
            ctx.lineTo(screenX, py + h * 0.9);
            ctx.lineTo(screenX - w * 0.28, py + h * 0.78);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (pk.kind === 'superbs') {
            ctx.fillStyle = '#f59e0b';
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(screenX, py + h * 0.15);
            ctx.lineTo(screenX + w * 0.32, py + h * 0.5);
            ctx.lineTo(screenX, py + h * 0.85);
            ctx.lineTo(screenX - w * 0.32, py + h * 0.5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (pk.kind === 'plasma_gun' || pk.kind === 'cannon_gun') {
            ctx.fillStyle = pk.kind === 'cannon_gun' ? '#10b981' : '#38bdf8';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.fillRect(screenX - w * 0.42, py + h * 0.35, w * 0.84, h * 0.28);
            ctx.strokeRect(screenX - w * 0.42, py + h * 0.35, w * 0.84, h * 0.28);
          } else {
            // Ammo crates
            ctx.fillStyle = pk.kind === 'shells' ? '#d97706' : '#0284c7';
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 1.5;
            ctx.fillRect(screenX - w * 0.32, py + h * 0.3, w * 0.64, h * 0.5);
            ctx.strokeRect(screenX - w * 0.32, py + h * 0.3, w * 0.64, h * 0.5);
          }
        } else {
          // Enemy Rendering
          const en = sp.enemy;
          const flash = en.hitFlash > 0;
          const bodyColor = flash
            ? '#ffffff'
            : en.kind === 'baron'
              ? '#10b981'
              : en.kind === 'bruiser'
                ? '#b45309'
                : en.kind === 'drone'
                  ? '#dc2626'
                  : '#991b1b';
          const trimColor = flash
            ? '#fde047'
            : en.kind === 'baron'
              ? '#fde047'
              : en.kind === 'bruiser'
                ? '#f59e0b'
                : '#fb7185';

          if (en.kind === 'drone') {
            ctx.fillStyle = bodyColor;
            ctx.strokeStyle = trimColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(screenX, top + h * 0.48, w * 0.38, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            // Single glowing cyclops eye
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(screenX, top + h * 0.45, Math.max(2, w * 0.12), 0, Math.PI * 2);
            ctx.fill();
          } else {
            // Horned Demon Silhouette
            ctx.fillStyle = bodyColor;
            ctx.strokeStyle = trimColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(screenX - w * 0.36, top + h * 0.94);
            ctx.lineTo(screenX - w * 0.3, top + h * 0.32);
            ctx.lineTo(screenX - w * 0.16, top + h * 0.18);
            ctx.lineTo(screenX + w * 0.16, top + h * 0.18);
            ctx.lineTo(screenX + w * 0.3, top + h * 0.32);
            ctx.lineTo(screenX + w * 0.36, top + h * 0.94);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Horns
            ctx.fillStyle = trimColor;
            ctx.beginPath();
            ctx.moveTo(screenX - w * 0.18, top + h * 0.22);
            ctx.lineTo(screenX - w * 0.34, top + h * 0.04);
            ctx.lineTo(screenX - w * 0.08, top + h * 0.16);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(screenX + w * 0.18, top + h * 0.22);
            ctx.lineTo(screenX + w * 0.34, top + h * 0.04);
            ctx.lineTo(screenX + w * 0.08, top + h * 0.16);
            ctx.fill();

            // Glowing eyes
            ctx.fillStyle = '#fde047';
            ctx.fillRect(screenX - w * 0.12, top + h * 0.26, Math.max(2, w * 0.07), Math.max(2, h * 0.06));
            ctx.fillRect(screenX + w * 0.05, top + h * 0.26, Math.max(2, w * 0.07), Math.max(2, h * 0.06));
          }

          // Health bar above wounded enemy
          if (en.hp < en.maxHp) {
            const barW = Math.max(24, w * 0.65);
            const pct = Math.max(0, en.hp / en.maxHp);
            ctx.fillStyle = 'rgba(0,0,0,0.75)';
            ctx.fillRect(screenX - barW / 2, top - 8, barW, 5);
            ctx.fillStyle = en.kind === 'baron' ? '#34d399' : '#f43f5e';
            ctx.fillRect(screenX - barW / 2, top - 8, barW * pct, 5);
          }
        }

        ctx.restore();
      }

      /* ---------------------------------------------------------------
       * FIRST-PERSON WEAPON VIEWMODEL
       * ------------------------------------------------------------- */
      const activeWeapon =
        DOOM_WEAPONS.find((w) => w.id === activeWeaponRef.current) ?? DOOM_WEAPONS[0];
      const bobX = Math.cos(s.walkBob) * 6;
      const bobY = Math.abs(Math.sin(s.walkBob)) * 6 + s.weaponKick * 16;

      ctx.save();
      ctx.translate(RENDER_W / 2 + bobX, RENDER_H + bobY);

      if (s.muzzleFlash > 0) {
        ctx.fillStyle = activeWeapon.color;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.arc(0, -104, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, -104, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (activeWeapon.id === 'shotgun') {
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.fillRect(-18, -94, 15, 96);
        ctx.strokeRect(-18, -94, 15, 96);
        ctx.fillRect(3, -94, 15, 96);
        ctx.strokeRect(3, -94, 15, 96);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-24, -36, 48, 42);
      } else if (activeWeapon.id === 'plasma') {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.fillRect(-22, -96, 44, 98);
        ctx.strokeRect(-22, -96, 44, 98);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-6, -88, 12, 54);
      } else if (activeWeapon.id === 'cannon') {
        ctx.fillStyle = '#064e3b';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.5;
        ctx.fillRect(-30, -98, 60, 100);
        ctx.strokeRect(-30, -98, 60, 100);
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(0, -68, 14, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Pulse Pistol
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = 2;
        ctx.fillRect(-12, -88, 24, 90);
        ctx.strokeRect(-12, -88, 24, 90);
        ctx.fillStyle = '#60a5fa';
        ctx.fillRect(-4, -82, 8, 28);
      }
      ctx.restore();

      // Crosshair
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(RENDER_W / 2, RENDER_H / 2, 7, 0, Math.PI * 2);
      ctx.moveTo(RENDER_W / 2 - 14, RENDER_H / 2);
      ctx.lineTo(RENDER_W / 2 - 5, RENDER_H / 2);
      ctx.moveTo(RENDER_W / 2 + 5, RENDER_H / 2);
      ctx.lineTo(RENDER_W / 2 + 14, RENDER_H / 2);
      ctx.moveTo(RENDER_W / 2, RENDER_H / 2 - 14);
      ctx.lineTo(RENDER_W / 2, RENDER_H / 2 - 5);
      ctx.moveTo(RENDER_W / 2, RENDER_H / 2 + 5);
      ctx.lineTo(RENDER_W / 2, RENDER_H / 2 + 14);
      ctx.stroke();

      // Screen Damage / Pickup Flash
      if (s.damageFlash > 0) {
        ctx.fillStyle = `rgba(220, 38, 38, ${Math.min(0.45, s.damageFlash * 0.45)})`;
        ctx.fillRect(0, 0, RENDER_W, RENDER_H);
      }
      if (s.pickupFlash > 0) {
        ctx.fillStyle = `rgba(250, 204, 21, ${Math.min(0.22, s.pickupFlash * 0.25)})`;
        ctx.fillRect(0, 0, RENDER_W, RENDER_H);
      }

      // Radar Minimap (top-right)
      const mapSize = 96;
      const cellPx = mapSize / s.grid.length;
      const mx0 = RENDER_W - mapSize - 10;
      const my0 = 10;
      ctx.fillStyle = 'rgba(7, 9, 19, 0.78)';
      ctx.fillRect(mx0 - 2, my0 - 2, mapSize + 4, mapSize + 4);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.strokeRect(mx0 - 2, my0 - 2, mapSize + 4, mapSize + 4);

      for (let gy = 0; gy < s.grid.length; gy++) {
        for (let gx = 0; gx < s.grid[gy].length; gx++) {
          const v = s.grid[gy][gx];
          if (v === 0) continue;
          ctx.fillStyle = v === 4 ? (allDead ? '#10b981' : '#f43f5e') : v === 2 ? '#7f1d1d' : '#334155';
          ctx.fillRect(mx0 + gx * cellPx, my0 + gy * cellPx, cellPx, cellPx);
        }
      }
      for (const e of s.enemies) {
        if (!e.alive) continue;
        ctx.fillStyle = e.kind === 'baron' ? '#34d399' : '#fb7185';
        ctx.fillRect(mx0 + e.x * cellPx - 1.5, my0 + e.y * cellPx - 1.5, 3, 3);
      }
      // Player dot + look line
      const pxMap = mx0 + s.px * cellPx;
      const pyMap = my0 + s.py * cellPx;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pxMap, pyMap);
      ctx.lineTo(pxMap + Math.cos(s.angle) * 8, pyMap + Math.sin(s.angle) * 8);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pxMap, pyMap, 2.5, 0, Math.PI * 2);
      ctx.fill();

      raf = requestAnimationFrame(stepAndRender);
    };

    raf = requestAnimationFrame(stepAndRender);
    return () => cancelAnimationFrame(raf);
  }, [fireDoomWeapon, selectWeapon, showBanner]);

  const activeWeaponDef =
    DOOM_WEAPONS.find((w) => w.id === activeWeaponId) ?? DOOM_WEAPONS[0];
  const displayAmmo =
    activeWeaponDef.ammoKey === 'inf'
      ? 'INF'
      : activeWeaponDef.ammoKey === 'shells'
        ? shells
        : cells;

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1224] overflow-hidden select-none">
      {/* Top Status Bar */}
      <div className="px-5 py-3 border-b border-slate-800/80 bg-[#0a0f1f] flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5 text-sm">
          <div>
            <span className="text-[11px] text-slate-400 block">Marine</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-white">{playerUsername}</span>
              {playerRole === 'owner' && <OwnerTag compact />}
              <PlayerTags tags={playerTags} compact />
              <PassBadges ownedPasses={ownedPasses} compact />
            </div>
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block">Health</span>
            <span className="font-mono font-bold text-rose-400 tabular-nums">
              {hp} / {maxHp}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block">Armor</span>
            <span className="font-mono font-bold text-sky-300 tabular-nums">{armor}</span>
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block">Ammo</span>
            <span className="font-mono font-bold text-amber-300 tabular-nums">{displayAmmo}</span>
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block">Demons Left</span>
            <span className="font-mono font-bold text-white tabular-nums">{demonsLeft}</span>
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block">Superbs Earned</span>
            <span className="font-mono font-bold text-amber-300 tabular-nums">
              +{runSuperbs.toLocaleString()}
              {passBonuses.superbsMultiplier > 1 ? ` (${passBonuses.superbsMultiplier}x)` : ''}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="p-2 rounded-lg border border-slate-700 bg-[#090d1b] text-slate-300 hover:text-white cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          {gameState === 'PLAYING' ? (
            <button
              type="button"
              onClick={() => setGameState('PAUSED')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-[#090d1b] text-slate-200 hover:text-white text-xs font-semibold cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pause</span>
            </button>
          ) : gameState === 'PAUSED' ? (
            <button
              type="button"
              onClick={() => setGameState('PLAYING')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Resume</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* 1st-Person Viewport */}
      <div className="relative bg-[#07050a] aspect-[16/9] max-h-[460px] w-full">
        <canvas
          ref={canvasRef}
          onClick={(e) => {
            if (gameStateRef.current !== 'PLAYING') return;
            try {
              if (document.pointerLockElement !== e.currentTarget) {
                e.currentTarget.requestPointerLock?.();
              }
            } catch {
              // Pointer lock not required inside sandboxed iframes
            }
            fireDoomWeapon();
          }}
          onMouseDown={(e) => {
            if (e.button === 0 && gameStateRef.current === 'PLAYING') {
              simRef.current.mouseDown = true;
            }
          }}
          onMouseUp={() => {
            simRef.current.mouseDown = false;
          }}
          onMouseLeave={() => {
            simRef.current.mouseDown = false;
            simRef.current.lastMouseX = null;
          }}
          onMouseMove={(e) => {
            if (gameStateRef.current !== 'PLAYING') return;
            if (document.pointerLockElement === e.currentTarget) {
              simRef.current.angle += e.movementX * 0.0032;
            } else {
              const rect = e.currentTarget.getBoundingClientRect();
              const nx = e.clientX - rect.left;
              if (simRef.current.lastMouseX !== null) {
                const dx = nx - simRef.current.lastMouseX;
                simRef.current.angle += dx * 0.0055;
              }
              simRef.current.lastMouseX = nx;
            }
          }}
          className="w-full h-full block cursor-crosshair"
        />

        {/* Sector Banner */}
        {gameState === 'PLAYING' && bannerMsg && (
          <div className="pointer-events-none absolute top-3 left-3 max-w-md px-3 py-1.5 rounded-lg border border-rose-500/35 bg-[#09060b]/85 text-xs text-rose-100">
            {bannerMsg}
          </div>
        )}

        {/* MENU OVERLAY */}
        {gameState === 'MENU' && (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#07050a]/88">
            <div className="max-w-md w-full rounded-xl border border-rose-500/35 bg-[#120912] p-6 text-center">
              <Flame className="w-9 h-9 text-rose-400 mx-auto" aria-hidden="true" />
              <h3 className="mt-2 font-display text-2xl font-bold text-white">Super Doom</h3>
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                1st-person 3D demon shooter. Move with <strong className="text-white">WASD</strong>, aim with <strong className="text-white">Mouse or Arrow Keys / Q &amp; E</strong>, shoot with <strong className="text-white">Click / Space</strong>, and switch weapons with <strong className="text-white">1–4</strong>.
              </p>
              {passBonuses.highestPass && (
                <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded border border-amber-400/40 bg-amber-500/10 text-xs text-amber-200">
                  <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {passBonuses.highestPass.name}: +{passBonuses.bonusMaxHp} HP · {passBonuses.superbsMultiplier}x Superbs
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={startRun}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Enter Sector 01</span>
              </button>
            </div>
          </div>
        )}

        {/* PAUSED OVERLAY */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#07050a]/82">
            <div className="max-w-xs w-full rounded-xl border border-slate-700 bg-[#0d1224] p-6 text-center">
              <h3 className="font-display text-xl font-bold text-white">Paused</h3>
              <p className="mt-1 text-xs text-slate-400">{SECTORS[sectorIndex].name}</p>
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => setGameState('PLAYING')}
                  className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Resume Mission
                </button>
                <button
                  type="button"
                  onClick={startRun}
                  className="w-full py-2.5 rounded-lg border border-slate-700 text-slate-200 hover:text-white text-xs font-semibold cursor-pointer"
                >
                  Restart Sector 01
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SECTOR CLEAR OVERLAY */}
        {gameState === 'SECTOR_CLEAR' && (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#07050a]/85">
            <div className="max-w-sm w-full rounded-xl border border-emerald-500/40 bg-[#0d1224] p-6 text-center">
              <h3 className="font-display text-2xl font-bold text-emerald-300">
                Sector Cleared!
              </h3>
              <p className="mt-2 text-xs text-slate-300">
                You reached the Exit Portal with {kills} demon kills and +{runSuperbs} Superbs earned.
              </p>
              <button
                type="button"
                onClick={() => loadSector(sectorIndex + 1, false)}
                className="mt-5 w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer"
              >
                Advance to {SECTORS[sectorIndex + 1].name}
              </button>
            </div>
          </div>
        )}

        {/* GAME OVER / VICTORY OVERLAY */}
        {(gameState === 'GAME_OVER' || gameState === 'VICTORY') && (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#07050a]/88">
            <div className="max-w-sm w-full rounded-xl border border-slate-700 bg-[#0d1224] p-6 text-center">
              <h3
                className={`font-display text-2xl font-bold ${
                  gameState === 'VICTORY' ? 'text-amber-300' : 'text-rose-400'
                }`}
              >
                {gameState === 'VICTORY' ? 'Hellfire Sanctum Conquered!' : 'Marine Down'}
              </h3>
              <p className="mt-2 text-sm text-slate-300">
                Demons Eliminated: <strong className="text-white">{kills}</strong> · Superbs Earned:{' '}
                <strong className="text-amber-300">+{runSuperbs.toLocaleString()}</strong>
              </p>
              <button
                type="button"
                onClick={startRun}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Play Again</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Weapon Selector + Touch/Trackpad Helper Bar */}
      <div className="px-5 py-3 border-t border-slate-800/80 bg-[#0a0f1f] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {DOOM_WEAPONS.map((w) => {
            const owned = unlockedWeapons.includes(w.id);
            const active = activeWeaponId === w.id;
            return (
              <button
                key={w.id}
                type="button"
                disabled={!owned}
                onClick={() => selectWeapon(w.id)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-rose-400 bg-rose-600/20 text-white cursor-pointer'
                    : owned
                      ? 'border-slate-700 bg-[#090d1b] text-slate-300 hover:text-white cursor-pointer'
                      : 'border-slate-800 bg-[#080b14] text-slate-600 cursor-not-allowed'
                }`}
              >
                {w.slot}. {w.name}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          {pointerLocked ? (
            <span className="text-emerald-300">Mouse Locked (ESC to release)</span>
          ) : (
            <span>Move mouse across screen or use Left/Right Arrows to aim</span>
          )}
          <div className="flex items-center gap-1 ml-1">
            <button
              type="button"
              onMouseDown={() => {
                simRef.current.turnManual = -1;
              }}
              onMouseUp={() => {
                simRef.current.turnManual = 0;
              }}
              onMouseLeave={() => {
                simRef.current.turnManual = 0;
              }}
              className="px-2 py-1 rounded border border-slate-700 bg-slate-900 text-slate-200 hover:text-white cursor-pointer"
            >
              Turn L
            </button>
            <button
              type="button"
              onClick={fireDoomWeapon}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer"
            >
              <Crosshair className="w-3 h-3" aria-hidden="true" />
              <span>Fire</span>
            </button>
            <button
              type="button"
              onMouseDown={() => {
                simRef.current.turnManual = 1;
              }}
              onMouseUp={() => {
                simRef.current.turnManual = 0;
              }}
              onMouseLeave={() => {
                simRef.current.turnManual = 0;
              }}
              className="px-2 py-1 rounded border border-slate-700 bg-slate-900 text-slate-200 hover:text-white cursor-pointer"
            >
              Turn R
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
