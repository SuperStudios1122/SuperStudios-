import {useCallback, useEffect, useRef, useState} from 'react';
import {
  Coins,
  Crosshair,
  DollarSign,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {getAvatarById, getPassBonuses} from '../data/playerProfile';
import {soundFx} from '../utils/soundFx';
import {AvatarPortrait} from './AvatarPortrait';
import {OwnerTag} from './OwnerTag';
import {PlayerTags} from './PlayerTags';

type MatchState = 'LOBBY' | 'PLAYING' | 'SHOP' | 'PAUSED' | 'MATCH_OVER';

interface ShootoutGameProps {
  playerUsername?: string;
  playerAvatarId?: string;
  playerRole?: 'owner' | 'player';
  playerTags?: string[];
  ownedPasses?: string[];
  initialCash?: number;
  initialOwnedWeapons?: string[];
  initialEquippedWeapon?: string;
  onSaveShootoutState?: (cash: number, owned: string[], equipped: string) => void;
  onEarnSuperbs?: (amount: number) => void;
}

interface WeaponDef {
  id: string;
  name: string;
  cost: number;
  damage: number;
  fireRate: number;
  magSize: number;
  reloadTime: number;
  pellets: number;
  spread: number;
  bulletSpeed: number;
  color: string;
  summary: string;
}

const WEAPONS: WeaponDef[] = [
  {
    id: 'pistol',
    name: 'M9 Tactical',
    cost: 0,
    damage: 28,
    fireRate: 0.24,
    magSize: 12,
    reloadTime: 0.85,
    pellets: 1,
    spread: 0.03,
    bulletSpeed: 660,
    color: '#93c5fd',
    summary: 'Reliable starter sidearm with crisp accuracy.',
  },
  {
    id: 'smg',
    name: 'VX-9 SMG',
    cost: 350,
    damage: 18,
    fireRate: 0.095,
    magSize: 30,
    reloadTime: 1.05,
    pellets: 1,
    spread: 0.085,
    bulletSpeed: 700,
    color: '#38bdf8',
    summary: 'High fire-rate submachine gun built for close duels.',
  },
  {
    id: 'shotgun',
    name: 'Breacher-12',
    cost: 600,
    damage: 21,
    fireRate: 0.6,
    magSize: 6,
    reloadTime: 1.25,
    pellets: 5,
    spread: 0.23,
    bulletSpeed: 620,
    color: '#fbbf24',
    summary: 'Fires a 5-pellet spread burst that shreds up close.',
  },
  {
    id: 'rifle',
    name: 'Aegis Carbine',
    cost: 950,
    damage: 30,
    fireRate: 0.13,
    magSize: 28,
    reloadTime: 1.15,
    pellets: 1,
    spread: 0.04,
    bulletSpeed: 780,
    color: '#60a5fa',
    summary: 'Balanced automatic rifle with high velocity rounds.',
  },
  {
    id: 'sniper',
    name: 'Volt Railgun',
    cost: 1400,
    damage: 95,
    fireRate: 0.82,
    magSize: 5,
    reloadTime: 1.4,
    pellets: 1,
    spread: 0.005,
    bulletSpeed: 1080,
    color: '#a78bfa',
    summary: 'Precision high-caliber rail shot for instant knockouts.',
  },
  {
    id: 'lmg',
    name: 'Titan LMG',
    cost: 1900,
    damage: 26,
    fireRate: 0.105,
    magSize: 60,
    reloadTime: 1.65,
    pellets: 1,
    spread: 0.075,
    bulletSpeed: 750,
    color: '#34d399',
    summary: '60-round belt-fed suppressor for nonstop arena control.',
  },
];

interface Combatant {
  id: string;
  name: string;
  avatarId: string;
  isPlayer: boolean;
  x: number;
  y: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  kills: number;
  deaths: number;
  streak: number;
  respawnTimer: number;
  fireTimer: number;
  strafeAngle: number;
  strafeSwitchTimer: number;
  color: string;
  secondaryColor: string;
  weaponId: string;
}

interface Bullet {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  damage: number;
  ownerId: string;
  color: string;
  life: number;
}

interface ArenaDrop {
  id: number;
  x: number;
  y: number;
  kind: 'cash' | 'medkit';
  amount: number;
  life: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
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

interface CoverBlock {
  x: number;
  y: number;
  w: number;
  h: number;
}

const RIVAL_PROFILES = [
  {name: 'Vex', avatarId: 'crimson-vanguard', weaponId: 'smg'},
  {name: 'Kestrel', avatarId: 'cyber-recon', weaponId: 'rifle'},
  {name: 'Spectre', avatarId: 'phantom-sniper', weaponId: 'sniper'},
  {name: 'Riptide', avatarId: 'emerald-warden', weaponId: 'shotgun'},
  {name: 'Maverick', avatarId: 'solar-commander', weaponId: 'pistol'},
];

const MATCH_DURATION_SEC = 120;

export function ShootoutGame({
  playerUsername = 'PlayerOne',
  playerAvatarId = 'rookie-striker',
  playerRole = 'player',
  playerTags = [],
  ownedPasses = [],
  initialCash = 250,
  initialOwnedWeapons = ['pistol'],
  initialEquippedWeapon = 'pistol',
  onSaveShootoutState,
  onEarnSuperbs,
}: ShootoutGameProps) {
  const passBonuses = getPassBonuses(ownedPasses);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [matchState, setMatchState] = useState<MatchState>('LOBBY');
  const [callsign, setCallsign] = useState(playerUsername);
  const [arenaMode, setArenaMode] = useState<'Free-For-All' | 'High Stakes'>('Free-For-All');
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [cash, setCash] = useState(initialCash);
  const [matchSuperbs, setMatchSuperbs] = useState(0);
  const [ownedWeapons, setOwnedWeapons] = useState<string[]>(
    initialOwnedWeapons.length > 0 ? initialOwnedWeapons : ['pistol']
  );
  const [equippedId, setEquippedId] = useState<string>(initialEquippedWeapon || 'pistol');
  const [ammo, setAmmo] = useState(
    () => (WEAPONS.find((w) => w.id === initialEquippedWeapon) ?? WEAPONS[0]).magSize
  );
  const [reloading, setReloading] = useState(false);
  const [health, setHealth] = useState(100);
  const [timeLeft, setTimeLeft] = useState(MATCH_DURATION_SEC);
  const [leaderboard, setLeaderboard] = useState<
    Array<{
      id: string;
      name: string;
      avatarId: string;
      kills: number;
      deaths: number;
      isPlayer: boolean;
    }>
  >([]);
  const [killFeed, setKillFeed] = useState<string[]>([]);

  useEffect(() => {
    setCallsign(playerUsername);
  }, [playerUsername]);

  useEffect(() => {
    setCash(initialCash);
  }, [initialCash]);

  useEffect(() => {
    setOwnedWeapons(initialOwnedWeapons.length > 0 ? initialOwnedWeapons : ['pistol']);
  }, [initialOwnedWeapons]);

  useEffect(() => {
    const nextWeaponId = initialEquippedWeapon || 'pistol';
    setEquippedId(nextWeaponId);
    const wDef = WEAPONS.find((w) => w.id === nextWeaponId) ?? WEAPONS[0];
    simRef.current.ammo = wDef.magSize;
    setAmmo(wDef.magSize);
  }, [initialEquippedWeapon]);

  const matchStateRef = useRef<MatchState>(matchState);
  matchStateRef.current = matchState;

  const cashRef = useRef<number>(cash);
  cashRef.current = cash;

  const ownedWeaponsRef = useRef<string[]>(ownedWeapons);
  ownedWeaponsRef.current = ownedWeapons;

  const equippedIdRef = useRef<string>(equippedId);
  equippedIdRef.current = equippedId;

  const playerRoleRef = useRef<'owner' | 'player'>(playerRole);
  playerRoleRef.current = playerRole;

  const passBonusesRef = useRef(passBonuses);
  passBonusesRef.current = passBonuses;

  const arenaModeRef = useRef(arenaMode);
  arenaModeRef.current = arenaMode;

  const onEarnSuperbsRef = useRef(onEarnSuperbs);
  onEarnSuperbsRef.current = onEarnSuperbs;

  const onSaveShootoutStateRef = useRef(onSaveShootoutState);
  onSaveShootoutStateRef.current = onSaveShootoutState;

  const simRef = useRef({
    w: 760,
    h: 460,
    aimX: 520,
    aimY: 230,
    ammo: (WEAPONS.find((w) => w.id === initialEquippedWeapon) ?? WEAPONS[0]).magSize,
    reloadTimer: 0,
    fireCooldown: 0,
    muzzleFlash: 0,
    shake: 0,
    matchTimer: MATCH_DURATION_SEC,
    nextDropId: 1,
    mouseDown: false,
    keys: new Set<string>(),
    combatants: [] as Combatant[],
    bullets: [] as Bullet[],
    drops: [] as ArenaDrop[],
    particles: [] as Particle[],
    floatingTexts: [] as FloatingText[],
    covers: [] as CoverBlock[],
    hudSyncTimer: 0,
  });

  const buildCovers = useCallback((w: number, h: number): CoverBlock[] => {
    return [
      {x: w * 0.24 - 28, y: h * 0.28 - 18, w: 56, h: 36},
      {x: w * 0.76 - 28, y: h * 0.28 - 18, w: 56, h: 36},
      {x: w * 0.24 - 28, y: h * 0.72 - 18, w: 56, h: 36},
      {x: w * 0.76 - 28, y: h * 0.72 - 18, w: 56, h: 36},
      {x: w * 0.5 - 22, y: h * 0.5 - 46, w: 44, h: 92},
    ];
  }, []);

  const getWeapon = useCallback((id: string): WeaponDef => {
    return WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
  }, []);

  const randomSpawnPoint = useCallback((w: number, h: number) => {
    const spots = [
      {x: 64, y: 64},
      {x: w - 64, y: 64},
      {x: 64, y: h - 64},
      {x: w - 64, y: h - 64},
      {x: w * 0.5, y: 58},
      {x: w * 0.5, y: h - 58},
    ];
    return spots[Math.floor(Math.random() * spots.length)];
  }, []);

  const pushFeed = useCallback((msg: string) => {
    setKillFeed((prev) => [msg, ...prev].slice(0, 3));
  }, []);

  const syncLeaderboard = useCallback(() => {
    const sorted = [...simRef.current.combatants]
      .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
      .map((c) => ({
        id: c.id,
        name: c.name,
        avatarId: c.avatarId,
        kills: c.kills,
        deaths: c.deaths,
        isPlayer: c.isPlayer,
      }));
    setLeaderboard(sorted);
  }, []);

  const joinMatch = useCallback(() => {
    const s = simRef.current;
    const cleanName = callsign.trim() || playerUsername || 'PlayerOne';
    const startWeapon = getWeapon(equippedIdRef.current);
    const playerAv = getAvatarById(playerAvatarId);

    s.covers = buildCovers(s.w, s.h);
    s.bullets = [];
    s.drops = [];
    s.particles = [];
    s.floatingTexts = [];
    s.ammo = startWeapon.magSize;
    s.reloadTimer = 0;
    s.fireCooldown = 0;
    s.muzzleFlash = 0;
    s.shake = 0;
    s.matchTimer = MATCH_DURATION_SEC;

    const bonusHp = 100 + passBonusesRef.current.bonusMaxHp;
    const player: Combatant = {
      id: 'player',
      name: cleanName,
      avatarId: playerAv.id,
      isPlayer: true,
      x: s.w * 0.14,
      y: s.h * 0.5,
      aimAngle: 0,
      hp: bonusHp,
      maxHp: bonusHp,
      kills: 0,
      deaths: 0,
      streak: 0,
      respawnTimer: 0,
      fireTimer: 0,
      strafeAngle: 0,
      strafeSwitchTimer: 1,
      color: playerAv.primaryColor,
      secondaryColor: playerAv.secondaryColor,
      weaponId: startWeapon.id,
    };

    const bots: Combatant[] = RIVAL_PROFILES.map((bot, idx) => {
      const sp = randomSpawnPoint(s.w, s.h);
      const av = getAvatarById(bot.avatarId);
      return {
        id: `bot-${idx}`,
        name: bot.name,
        avatarId: av.id,
        isPlayer: false,
        x: sp.x,
        y: sp.y,
        aimAngle: 0,
        hp: 100,
        maxHp: 100,
        kills: 0,
        deaths: 0,
        streak: 0,
        respawnTimer: 0,
        fireTimer: 0.7 + idx * 0.25,
        strafeAngle: Math.random() * Math.PI * 2,
        strafeSwitchTimer: 1 + Math.random(),
        color: av.primaryColor,
        secondaryColor: av.secondaryColor,
        weaponId: bot.weaponId,
      };
    });

    s.combatants = [player, ...bots];

    if (passBonusesRef.current.bonusStartingCash > 0) {
      const minPassCash = 250 + passBonusesRef.current.bonusStartingCash;
      if (cashRef.current < minPassCash) {
        cashRef.current = minPassCash;
        setCash(minPassCash);
        onSaveShootoutStateRef.current?.(
          minPassCash,
          ownedWeaponsRef.current,
          equippedIdRef.current
        );
      }
    }

    setHealth(100 + passBonusesRef.current.bonusMaxHp);
    setMatchSuperbs(0);
    setAmmo(startWeapon.magSize);
    setReloading(false);
    setTimeLeft(MATCH_DURATION_SEC);
    setKillFeed([`${cleanName} joined the Shootout arena.`]);
    syncLeaderboard();
    setMatchState('PLAYING');
    soundFx.playWaveClear();
  }, [
    buildCovers,
    callsign,
    getWeapon,
    playerAvatarId,
    playerUsername,
    randomSpawnPoint,
    syncLeaderboard,
  ]);

  const triggerReload = useCallback(() => {
    const s = simRef.current;
    const weapon = getWeapon(equippedIdRef.current);
    if (matchStateRef.current !== 'PLAYING' || s.reloadTimer > 0 || s.ammo === weapon.magSize) {
      return;
    }
    s.reloadTimer = weapon.reloadTime * passBonusesRef.current.reloadFactor;
    setReloading(true);
    soundFx.playPickup(1);
  }, [getWeapon]);

  const firePlayerWeapon = useCallback(() => {
    const s = simRef.current;
    if (matchStateRef.current !== 'PLAYING' || s.reloadTimer > 0 || s.fireCooldown > 0) return;

    const player = s.combatants.find((c) => c.isPlayer);
    if (!player || player.respawnTimer > 0) return;

    const weapon = getWeapon(equippedIdRef.current);
    if (s.ammo <= 0) {
      triggerReload();
      return;
    }

    s.ammo -= 1;
    setAmmo(s.ammo);
    s.fireCooldown = weapon.fireRate;
    s.muzzleFlash = 0.08;
    s.shake = Math.min(6, s.shake + (weapon.pellets > 1 ? 4 : 1.5));

    const baseAngle = Math.atan2(s.aimY - player.y, s.aimX - player.x);
    player.aimAngle = baseAngle;

    for (let i = 0; i < weapon.pellets; i++) {
      const angle = baseAngle + (Math.random() - 0.5) * weapon.spread;
      const sx = player.x + Math.cos(angle) * 18;
      const sy = player.y + Math.sin(angle) * 18;
      s.bullets.push({
        x: sx,
        y: sy,
        px: sx,
        py: sy,
        vx: Math.cos(angle) * weapon.bulletSpeed,
        vy: Math.sin(angle) * weapon.bulletSpeed,
        damage: weapon.damage,
        ownerId: player.id,
        color: weapon.color,
        life: 1.5,
      });
    }

    soundFx.playPulse();
    if (s.ammo === 0) triggerReload();
  }, [getWeapon, triggerReload]);

  const equipOrBuyWeapon = (weapon: WeaponDef) => {
    const isOwned = ownedWeapons.includes(weapon.id);
    if (isOwned) {
      setEquippedId(weapon.id);
      simRef.current.ammo = weapon.magSize;
      simRef.current.reloadTimer = 0;
      setAmmo(weapon.magSize);
      setReloading(false);
      onSaveShootoutStateRef.current?.(cashRef.current, ownedWeapons, weapon.id);
      soundFx.playPickup(3);
      return;
    }
    if (cash < weapon.cost) return;
    const nextCash = cash - weapon.cost;
    const nextOwned = [...ownedWeapons, weapon.id];
    setCash(nextCash);
    setOwnedWeapons(nextOwned);
    setEquippedId(weapon.id);
    simRef.current.ammo = weapon.magSize;
    simRef.current.reloadTimer = 0;
    setAmmo(weapon.magSize);
    setReloading(false);
    onSaveShootoutStateRef.current?.(nextCash, nextOwned, weapon.id);
    soundFx.playWaveClear();
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    soundFx.enabled = next;
    setSoundEnabled(next);
  };

  // Keyboard shortcuts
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
        if (matchStateRef.current === 'PLAYING') e.preventDefault();
      }
      const key = e.key.toLowerCase();
      simRef.current.keys.add(key);

      if (key === 'r' && matchStateRef.current === 'PLAYING') {
        triggerReload();
      }
      if (key === 'b') {
        if (matchStateRef.current === 'PLAYING') setMatchState('SHOP');
        else if (matchStateRef.current === 'SHOP') setMatchState('PLAYING');
      }
      if (key === ' ' && matchStateRef.current === 'PLAYING') {
        firePlayerWeapon();
      }
      if (e.key === 'Escape') {
        if (matchStateRef.current === 'PLAYING') setMatchState('PAUSED');
        else if (matchStateRef.current === 'PAUSED' || matchStateRef.current === 'SHOP') {
          setMatchState('PLAYING');
        }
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
  }, [firePlayerWeapon, triggerReload]);

  // Main 60FPS Arena Loop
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
      simRef.current.covers = buildCovers(rect.width, rect.height);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const hitsCover = (x: number, y: number, r: number, covers: CoverBlock[]) => {
      for (const c of covers) {
        const nx = Math.max(c.x, Math.min(x, c.x + c.w));
        const ny = Math.max(c.y, Math.min(y, c.y + c.h));
        if (Math.hypot(x - nx, y - ny) < r) return true;
      }
      return false;
    };

    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const s = simRef.current;

      if (s.muzzleFlash > 0) s.muzzleFlash = Math.max(0, s.muzzleFlash - dt);
      if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 18);

      if (matchStateRef.current === 'PLAYING') {
        s.matchTimer = Math.max(0, s.matchTimer - dt);
        if (s.fireCooldown > 0) s.fireCooldown = Math.max(0, s.fireCooldown - dt);

        const weapon = getWeapon(equippedIdRef.current);
        if (s.reloadTimer > 0) {
          s.reloadTimer -= dt;
          if (s.reloadTimer <= 0) {
            s.reloadTimer = 0;
            s.ammo = weapon.magSize;
            setAmmo(weapon.magSize);
            setReloading(false);
          }
        }

        if (s.mouseDown) {
          firePlayerWeapon();
        }

        // Update combatants
        for (const c of s.combatants) {
          if (c.respawnTimer > 0) {
            c.respawnTimer -= dt;
            if (c.respawnTimer <= 0) {
              const sp = randomSpawnPoint(s.w, s.h);
              c.x = sp.x;
              c.y = sp.y;
              c.hp = c.maxHp;
              c.streak = 0;
              if (c.isPlayer) {
                s.ammo = weapon.magSize;
                setAmmo(weapon.magSize);
                setHealth(c.maxHp);
              }
            }
            continue;
          }

          if (c.isPlayer) {
            let mx = 0;
            let my = 0;
            if (s.keys.has('w') || s.keys.has('arrowup')) my -= 1;
            if (s.keys.has('s') || s.keys.has('arrowdown')) my += 1;
            if (s.keys.has('a') || s.keys.has('arrowleft')) mx -= 1;
            if (s.keys.has('d') || s.keys.has('arrowright')) mx += 1;

            const speed = 225;
            if (mx !== 0 || my !== 0) {
              const mag = Math.hypot(mx, my);
              const nx = c.x + (mx / mag) * speed * dt;
              const ny = c.y + (my / mag) * speed * dt;
              if (!hitsCover(nx, c.y, 14, s.covers)) c.x = nx;
              if (!hitsCover(c.x, ny, 14, s.covers)) c.y = ny;
            }
            c.x = Math.max(18, Math.min(s.w - 18, c.x));
            c.y = Math.max(18, Math.min(s.h - 18, c.y));
            c.aimAngle = Math.atan2(s.aimY - c.y, s.aimX - c.x);
          } else {
            let nearest: Combatant | null = null;
            let bestDist = Infinity;
            for (const other of s.combatants) {
              if (other.id === c.id || other.respawnTimer > 0) continue;
              const d = Math.hypot(other.x - c.x, other.y - c.y);
              if (d < bestDist) {
                bestDist = d;
                nearest = other;
              }
            }

            c.strafeSwitchTimer -= dt;
            if (c.strafeSwitchTimer <= 0) {
              c.strafeAngle = Math.random() * Math.PI * 2;
              c.strafeSwitchTimer = 1.1 + Math.random() * 1.4;
            }

            const botSpeed = 128;
            if (nearest) {
              const angleToTarget = Math.atan2(nearest.y - c.y, nearest.x - c.x);
              c.aimAngle = angleToTarget;
              const moveAngle = bestDist > 210 ? angleToTarget : c.strafeAngle;
              const nx = c.x + Math.cos(moveAngle) * botSpeed * dt;
              const ny = c.y + Math.sin(moveAngle) * botSpeed * dt;
              if (!hitsCover(nx, c.y, 14, s.covers)) c.x = nx;
              if (!hitsCover(c.x, ny, 14, s.covers)) c.y = ny;

              c.fireTimer -= dt;
              if (c.fireTimer <= 0 && bestDist < 420) {
                c.fireTimer = 0.85 + Math.random() * 0.9;
                const shootAngle = angleToTarget + (Math.random() - 0.5) * 0.16;
                const sx = c.x + Math.cos(shootAngle) * 18;
                const sy = c.y + Math.sin(shootAngle) * 18;
                s.bullets.push({
                  x: sx,
                  y: sy,
                  px: sx,
                  py: sy,
                  vx: Math.cos(shootAngle) * 450,
                  vy: Math.sin(shootAngle) * 450,
                  damage: 16,
                  ownerId: c.id,
                  color: c.secondaryColor,
                  life: 1.4,
                });
              }
            }
            c.x = Math.max(18, Math.min(s.w - 18, c.x));
            c.y = Math.max(18, Math.min(s.h - 18, c.y));
          }
        }

        // Update bullets
        for (let i = s.bullets.length - 1; i >= 0; i--) {
          const b = s.bullets[i];
          b.px = b.x;
          b.py = b.y;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.life -= dt;

          if (
            b.life <= 0 ||
            b.x < 0 ||
            b.x > s.w ||
            b.y < 0 ||
            b.y > s.h ||
            hitsCover(b.x, b.y, 3, s.covers)
          ) {
            for (let p = 0; p < 4; p++) {
              const a = Math.random() * Math.PI * 2;
              s.particles.push({
                x: b.x,
                y: b.y,
                vx: Math.cos(a) * 80,
                vy: Math.sin(a) * 80,
                life: 0.22,
                maxLife: 0.22,
                color: b.color,
                size: 2,
              });
            }
            s.bullets.splice(i, 1);
            continue;
          }

          for (const target of s.combatants) {
            if (target.id === b.ownerId || target.respawnTimer > 0) continue;
            if (Math.hypot(b.x - target.x, b.y - target.y) < 15) {
              target.hp -= b.damage;
              s.bullets.splice(i, 1);

              if (target.isPlayer) {
                setHealth(Math.max(0, target.hp));
                s.shake = Math.min(8, s.shake + 4);
                soundFx.playHit();
              } else if (b.ownerId === 'player') {
                const hitCash = arenaModeRef.current === 'High Stakes' ? 35 : 20;
                setCash((prev) => prev + hitCash);
              }

              for (let p = 0; p < 6; p++) {
                const a = Math.random() * Math.PI * 2;
                s.particles.push({
                  x: target.x,
                  y: target.y,
                  vx: Math.cos(a) * 110,
                  vy: Math.sin(a) * 110,
                  life: 0.3,
                  maxLife: 0.3,
                  color: target.secondaryColor,
                  size: 2.5,
                });
              }

              if (target.hp <= 0) {
                target.hp = 0;
                target.deaths += 1;
                target.streak = 0;
                target.respawnTimer = 2.6;

                const killer = s.combatants.find((c) => c.id === b.ownerId);
                if (killer) {
                  killer.kills += 1;
                  killer.streak += 1;
                  pushFeed(`${killer.name} eliminated ${target.name}`);

                  if (killer.isPlayer) {
                    const killCash = arenaModeRef.current === 'High Stakes' ? 220 : 140;
                    const superbBonus = Math.round(25 * passBonusesRef.current.superbsMultiplier);
                    const nextCash = cashRef.current + killCash;
                    cashRef.current = nextCash;
                    setCash(nextCash);
                    setMatchSuperbs((prev) => prev + superbBonus);
                    onEarnSuperbsRef.current?.(superbBonus);
                    onSaveShootoutStateRef.current?.(
                      nextCash,
                      ownedWeaponsRef.current,
                      equippedIdRef.current
                    );
                    soundFx.playDestroy();

                    s.floatingTexts.push({
                      x: target.x,
                      y: target.y - 16,
                      text:
                        killer.streak >= 2
                          ? `${killer.streak}x STREAK · +$${killCash}`
                          : `+$${killCash} · +${superbBonus} Superbs`,
                      color: '#6ee7b7',
                      life: 1.1,
                      maxLife: 1.1,
                    });
                  }
                }

                s.drops.push({
                  id: s.nextDropId++,
                  x: target.x,
                  y: target.y,
                  kind: Math.random() < 0.3 ? 'medkit' : 'cash',
                  amount: arenaModeRef.current === 'High Stakes' ? 125 : 75,
                  life: 10,
                });

                syncLeaderboard();
              }
              break;
            }
          }
        }

        // Drops pickup
        const player = s.combatants.find((c) => c.isPlayer);
        for (let i = s.drops.length - 1; i >= 0; i--) {
          const drop = s.drops[i];
          drop.life -= dt;
          if (drop.life <= 0) {
            s.drops.splice(i, 1);
            continue;
          }
          if (player && player.respawnTimer <= 0 && Math.hypot(drop.x - player.x, drop.y - player.y) < 24) {
            if (drop.kind === 'cash') {
              const nextCash = cashRef.current + drop.amount;
              cashRef.current = nextCash;
              setCash(nextCash);
              onSaveShootoutStateRef.current?.(
                nextCash,
                ownedWeaponsRef.current,
                equippedIdRef.current
              );
              s.floatingTexts.push({
                x: drop.x,
                y: drop.y - 10,
                text: `+$${drop.amount}`,
                color: '#34d399',
                life: 0.85,
                maxLife: 0.85,
              });
            } else {
              player.hp = Math.min(100, player.hp + 30);
              setHealth(player.hp);
              s.floatingTexts.push({
                x: drop.x,
                y: drop.y - 10,
                text: '+30 HP',
                color: '#60a5fa',
                life: 0.85,
                maxLife: 0.85,
              });
            }
            s.drops.splice(i, 1);
            soundFx.playPickup(3);
          }
        }

        // Sync timer
        s.hudSyncTimer += dt;
        if (s.hudSyncTimer >= 0.25) {
          s.hudSyncTimer = 0;
          setTimeLeft(Math.ceil(s.matchTimer));
        }

        if (s.matchTimer <= 0) {
          const top = [...s.combatants].sort((a, b) => b.kills - a.kills)[0];
          const baseMatchReward = top?.isPlayer ? 200 : 100;
          const matchReward = Math.round(baseMatchReward * passBonusesRef.current.superbsMultiplier);
          const nextCash = cashRef.current + (top?.isPlayer ? 350 : 150);
          cashRef.current = nextCash;
          setCash(nextCash);
          setMatchSuperbs((prev) => prev + matchReward);
          onEarnSuperbsRef.current?.(matchReward);
          onSaveShootoutStateRef.current?.(
            nextCash,
            ownedWeaponsRef.current,
            equippedIdRef.current
          );
          syncLeaderboard();
          soundFx.playWaveClear();
          setMatchState('MATCH_OVER');
        }
      }

      // Particles & floating texts
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }

      for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
        const ft = s.floatingTexts[i];
        ft.y -= 28 * dt;
        ft.life -= dt;
        if (ft.life <= 0) s.floatingTexts.splice(i, 1);
      }

      // Render Arena
      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      const bgGrad = ctx.createRadialGradient(
        s.w * 0.5,
        s.h * 0.5,
        30,
        s.w * 0.5,
        s.h * 0.5,
        s.w * 0.72
      );
      bgGrad.addColorStop(0, '#0f1733');
      bgGrad.addColorStop(1, '#070a16');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, s.w, s.h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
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

      // Cover blocks with neon edge trim
      for (const c of s.covers) {
        ctx.fillStyle = '#151f3b';
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 1.5;
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.strokeRect(c.x, c.y, c.w, c.h);
      }

      // Arena drops
      for (const drop of s.drops) {
        if (drop.kind === 'cash') {
          ctx.fillStyle = '#10b981';
          ctx.strokeStyle = '#d1fae5';
          ctx.lineWidth = 1.5;
          ctx.fillRect(drop.x - 8, drop.y - 6, 16, 12);
          ctx.strokeRect(drop.x - 8, drop.y - 6, 16, 12);
        } else {
          ctx.fillStyle = '#2563eb';
          ctx.strokeStyle = '#dbeafe';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(drop.x, drop.y, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Bullets with glowing tracer trails
      for (const b of s.bullets) {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(b.px - b.vx * 0.015, b.py - b.vy * 0.015);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Combatants rendered with Avatar colors & visor helmets!
      for (const c of s.combatants) {
        if (c.respawnTimer > 0) continue;

        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.aimAngle);

        // Weapon barrel
        ctx.fillStyle = c.secondaryColor;
        ctx.fillRect(7, -3, 15, 6);

        // Muzzle flash
        if (c.isPlayer && s.muzzleFlash > 0) {
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(24, 0, 6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Shoulder pads
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -10, 5, 0, Math.PI * 2);
        ctx.arc(0, 10, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Avatar Helmet + Visor
        ctx.fillStyle = '#11182e';
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = c.secondaryColor;
        ctx.beginPath();
        ctx.arc(4, 0, 5.5, -0.75, 0.75);
        ctx.fill();

        ctx.restore();

        // Exclusive Sovereign Golden Crown crest above helmet
        if (c.avatarId === 'studio-sovereign') {
          ctx.save();
          ctx.translate(c.x, c.y - 13);
          ctx.fillStyle = '#fbbf24';
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-6, 2);
          ctx.lineTo(-5, -4);
          ctx.lineTo(-2, -1);
          ctx.lineTo(0, -6);
          ctx.lineTo(2, -1);
          ctx.lineTo(5, -4);
          ctx.lineTo(6, 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        // Exclusive Apex Architect winged diamond sigil above helmet
        if (c.avatarId === 'creator-apex') {
          ctx.save();
          ctx.translate(c.x, c.y - 13);
          ctx.fillStyle = '#e11d48';
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-3, 2);
          ctx.lineTo(-10, -4);
          ctx.lineTo(-4, -2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(3, 2);
          ctx.lineTo(10, -4);
          ctx.lineTo(4, -2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.moveTo(0, -7);
          ctx.lineTo(3, -3);
          ctx.lineTo(0, 1);
          ctx.lineTo(-3, -3);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Nameplate & HP bar
        const isOwnerPlayer = c.isPlayer && playerRoleRef.current === 'owner';
        ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = isOwnerPlayer ? '#fcd34d' : c.isPlayer ? '#93c5fd' : '#e2e8f0';
        ctx.fillText(isOwnerPlayer ? `[OWNER] ${c.name}` : c.name, c.x, c.y - 24);

        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(c.x - 16, c.y - 18, 32, 3.5);
        ctx.fillStyle = c.color;
        ctx.fillRect(c.x - 16, c.y - 18, 32 * Math.max(0, c.hp / c.maxHp), 3.5);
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

      // Floating cash/streak popups
      for (const ft of s.floatingTexts) {
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      // Aim Reticle
      if (matchStateRef.current === 'PLAYING') {
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.9)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(s.aimX, s.aimY, 10, 0, Math.PI * 2);
        ctx.moveTo(s.aimX - 14, s.aimY);
        ctx.lineTo(s.aimX - 6, s.aimY);
        ctx.moveTo(s.aimX + 6, s.aimY);
        ctx.lineTo(s.aimX + 14, s.aimY);
        ctx.moveTo(s.aimX, s.aimY - 14);
        ctx.lineTo(s.aimX, s.aimY - 6);
        ctx.moveTo(s.aimX, s.aimY + 6);
        ctx.lineTo(s.aimX, s.aimY + 14);
        ctx.stroke();
      }

      ctx.restore();
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [buildCovers, firePlayerWeapon, getWeapon, pushFeed, randomSpawnPoint, syncLeaderboard]);

  const equippedWeapon = getWeapon(equippedId);
  const playerRow = leaderboard.find((r) => r.isPlayer);

  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#0d1224] overflow-hidden">
      {/* Top Combat HUD */}
      <div className="px-4 sm:px-5 py-3 border-b border-slate-800/80 bg-[#0a0f1f] flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5 text-sm">
          <div>
            <span className="text-xs text-slate-400 block">Cash</span>
            <span className="font-mono font-semibold text-emerald-300 tabular-nums">
              ${cash.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Superbs Earned</span>
            <span className="font-mono font-semibold text-amber-300 tabular-nums">
              +{matchSuperbs}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Weapon</span>
            <span className="font-semibold text-white">{equippedWeapon.name}</span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Ammo</span>
            <span className="font-mono font-semibold text-blue-300 tabular-nums">
              {reloading ? 'RELOADING...' : `${ammo} / ${equippedWeapon.magSize}`}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Health</span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {health}/100
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Time</span>
            <span className="font-mono font-semibold text-slate-200 tabular-nums">
              {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {matchState !== 'LOBBY' && (
            <button
              type="button"
              onClick={() =>
                setMatchState((prev) => (prev === 'SHOP' ? 'PLAYING' : 'SHOP'))
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{matchState === 'SHOP' ? 'Back to Match' : 'Weapon Shop (B)'}</span>
            </button>
          )}
          {matchState === 'PLAYING' && (
            <button
              type="button"
              onClick={triggerReload}
              disabled={reloading || ammo === equippedWeapon.magSize}
              className="px-3 py-2 rounded-lg border border-slate-700/80 bg-slate-900/70 hover:bg-slate-800 disabled:opacity-50 text-slate-200 text-xs font-medium cursor-pointer"
            >
              Reload (R)
            </button>
          )}
          {(matchState === 'PLAYING' || matchState === 'PAUSED') && (
            <button
              type="button"
              onClick={() =>
                setMatchState((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'))
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700/80 bg-slate-900/70 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
            >
              {matchState === 'PLAYING' ? (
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
            className="inline-flex items-center justify-center p-2 rounded-lg border border-slate-700/80 bg-slate-900/70 hover:bg-slate-800 text-slate-300 cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Main Arena + Leaderboard Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-9 relative h-[430px] sm:h-[470px] bg-[#070a16]">
          <canvas
            ref={canvasRef}
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              simRef.current.aimX = e.clientX - rect.left;
              simRef.current.aimY = e.clientY - rect.top;
            }}
            onPointerDown={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              simRef.current.aimX = e.clientX - rect.left;
              simRef.current.aimY = e.clientY - rect.top;
              simRef.current.mouseDown = true;
              firePlayerWeapon();
            }}
            onPointerUp={() => {
              simRef.current.mouseDown = false;
            }}
            onPointerLeave={() => {
              simRef.current.mouseDown = false;
            }}
            className="w-full h-full block touch-none cursor-crosshair"
          />

          {/* LOBBY OVERLAY */}
          {matchState === 'LOBBY' && (
            <div className="absolute inset-0 flex items-center justify-center p-5 bg-[#070913]/84 backdrop-blur-[2px]">
              <div className="max-w-md w-full rounded-xl border border-slate-800 bg-[#0d1224] p-6">
                <div className="flex items-center gap-3 mb-4">
                  <AvatarPortrait avatarId={playerAvatarId} size="lg" />
                  <div>
                    <div className="flex items-center gap-1.5 text-blue-300 text-xs font-mono">
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>6-Player Avatar Arena</span>
                    </div>
                    <h3 className="mt-0.5 font-display text-2xl font-bold text-white">
                      Join Shootout
                    </h3>
                  </div>
                </div>

                <p className="text-sm text-slate-300">
                  Battle 5 rival avatars, earn Cash for the Weapon Shop, and earn <span className="text-amber-300 font-medium">Superbs</span> to unlock new avatars.
                </p>

                <div className="mt-4 space-y-3">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <label htmlFor="shootout-callsign" className="block text-xs text-slate-400">
                        Callsign
                      </label>
                      <div className="flex flex-wrap items-center gap-1">
                        {playerRole === 'owner' && <OwnerTag compact />}
                        <PlayerTags tags={playerTags} compact />
                      </div>
                    </div>
                    <input
                      id="shootout-callsign"
                      type="text"
                      value={callsign}
                      onChange={(e) => setCallsign(e.target.value)}
                      maxLength={16}
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-[#080c1a] text-sm text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {(['Free-For-All', 'High Stakes'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setArenaMode(mode)}
                        className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                          arenaMode === mode
                            ? 'border-blue-500 bg-blue-600/20 text-white'
                            : 'border-slate-800 bg-[#090d1b] text-slate-400 hover:text-white'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={joinMatch}
                  className="mt-5 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
                >
                  <Crosshair className="w-4 h-4" aria-hidden="true" />
                  <span>Join Match</span>
                </button>
              </div>
            </div>
          )}

          {/* WEAPON SHOP OVERLAY */}
          {matchState === 'SHOP' && (
            <div className="absolute inset-0 overflow-y-auto p-5 bg-[#070913]/92 backdrop-blur-sm">
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <h3 className="font-display text-xl font-bold text-white">Weapon Shop</h3>
                  <p className="text-xs text-slate-400">
                    Spend match Cash to unlock stronger guns and equip them immediately.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 font-mono text-sm font-semibold text-emerald-300 tabular-nums">
                    <DollarSign className="w-4 h-4" aria-hidden="true" />
                    {cash.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMatchState('PLAYING')}
                    className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Resume Match
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {WEAPONS.map((w) => {
                  const owned = ownedWeapons.includes(w.id);
                  const equipped = equippedId === w.id;
                  const canAfford = cash >= w.cost;

                  return (
                    <div
                      key={w.id}
                      className={`p-4 rounded-xl border bg-[#0d1224] flex flex-col justify-between gap-3 ${
                        equipped ? 'border-blue-500' : 'border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-display text-base font-bold text-white">{w.name}</h4>
                          <span className="font-mono text-xs text-emerald-300 tabular-nums">
                            {owned ? 'OWNED' : `$${w.cost.toLocaleString()}`}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">{w.summary}</p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-300 tabular-nums">
                          <span>DMG {w.damage * w.pellets}</span>
                          <span>·</span>
                          <span>MAG {w.magSize}</span>
                          <span>·</span>
                          <span>{Math.round(1 / w.fireRate)}/s</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => equipOrBuyWeapon(w)}
                        disabled={!owned && !canAfford}
                        className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          equipped
                            ? 'bg-slate-800 text-blue-300'
                            : owned
                              ? 'bg-blue-600 hover:bg-blue-500 text-white'
                              : canAfford
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {equipped
                          ? 'Equipped'
                          : owned
                            ? 'Equip Weapon'
                            : `Buy ($${w.cost.toLocaleString()})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* PAUSED OVERLAY */}
          {matchState === 'PAUSED' && (
            <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#070913]/82">
              <div className="max-w-sm w-full rounded-xl border border-slate-800 bg-[#0d1224] p-6 text-center">
                <h3 className="font-display text-xl font-bold text-white">Match Paused</h3>
                <div className="mt-5 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMatchState('PLAYING')}
                    className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={joinMatch}
                    className="px-4 py-2.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-sm font-medium cursor-pointer"
                  >
                    New Match
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* MATCH OVER OVERLAY */}
          {matchState === 'MATCH_OVER' && (
            <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#070913]/88">
              <div className="max-w-md w-full rounded-xl border border-slate-800 bg-[#0d1224] p-6 text-center">
                <Trophy className="w-8 h-8 text-amber-400 mx-auto" aria-hidden="true" />
                <h3 className="mt-2 font-display text-2xl font-bold text-white">
                  {leaderboard[0]?.isPlayer ? 'Match Victory!' : 'Match Complete'}
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  Winner: <span className="text-white font-semibold">{leaderboard[0]?.name}</span> ({leaderboard[0]?.kills} kills) · Your Kills:{' '}
                  <span className="font-mono text-blue-300">{playerRow?.kills ?? 0}</span>
                </p>
                <div className="mt-3 flex items-center justify-center gap-4 text-xs font-mono">
                  <span className="text-emerald-300">Cash: ${cash.toLocaleString()}</span>
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                    +{matchSuperbs} Superbs Earned
                  </span>
                </div>

                <div className="mt-5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMatchState('SHOP')}
                    className="flex-1 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    Weapon Shop
                  </button>
                  <button
                    type="button"
                    onClick={joinMatch}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Next Match</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Live Match Leaderboard with Avatars & Kill Feed */}
        <aside className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-slate-800/80 bg-[#0a0f1f] p-4 flex flex-col justify-between gap-4">
          <div>
            <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-400">
              Live Standings
            </h4>
            <div className="mt-2.5 space-y-1.5">
              {leaderboard.length === 0 ? (
                <p className="text-xs text-slate-500">Join match to view player avatars.</p>
              ) : (
                leaderboard.map((row, idx) => (
                  <div
                    key={row.id}
                    className={`px-2 py-1.5 rounded-lg flex items-center justify-between gap-2 text-xs ${
                      row.isPlayer
                        ? 'bg-blue-600/20 border border-blue-500/40 text-white font-semibold'
                        : 'bg-[#0d1224] text-slate-300'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <AvatarPortrait avatarId={row.avatarId} size="sm" className="!w-6 !h-6 !rounded-md" />
                      <span className="truncate">
                        {idx + 1}. {row.name}
                      </span>
                      {row.isPlayer && playerRole === 'owner' && <OwnerTag compact />}
                      {row.isPlayer && <PlayerTags tags={playerTags} compact />}
                    </div>
                    <span className="font-mono tabular-nums text-slate-200 shrink-0">
                      {row.kills}K
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800/80">
            <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-400">
              Combat Feed
            </h4>
            <div className="mt-2 space-y-1 text-[11px] text-slate-400 min-h-[54px]">
              {killFeed.map((item, idx) => (
                <p key={idx} className="truncate">
                  {item}
                </p>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Move: WASD · Shoot: Click · Reload: R · Shop: B
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
