export type GameCategory = 'All' | 'Tycoon' | 'Horror' | 'Simulation' | 'Roleplay';
export type GameTheme = 'Cosmic Blue' | 'Crimson Dusk' | 'Emerald Wilds' | 'Royal Violet';
export type GamePace = 'Relaxed' | 'Balanced' | 'Intense';

export interface GameMakerConfig {
  theme: GameTheme;
  pace: GamePace;
  modifier: string;
}

export interface StudioGame {
  id: string;
  title: string;
  genre: Exclude<GameCategory, 'All'>;
  releaseInfo: string;
  platforms: string;
  status: 'Playable Now' | 'Open Beta' | 'Released' | 'Playtest Open';
  tagline: string;
  description: string;
  mechanics: string[];
  specs: {
    frameTarget: string;
    sessionLength: string;
    controls: string;
  };
  artVariant: 'tycoon' | 'horror' | 'simulation' | 'roleplay' | 'shootout';
  playable?: boolean;
  creatorName?: string;
  creatorRole?: 'owner' | 'player';
  config?: GameMakerConfig;
}

export interface StudioPrinciple {
  number: string;
  title: string;
  description: string;
  metric: string;
}

export interface DevlogPost {
  id: string;
  title: string;
  date: string;
  category: string;
  readTime: string;
  summary: string;
  body: string[];
}

export const STUDIO_GAMES: StudioGame[] = [
  {
    id: 'shootout',
    title: 'Shootout',
    genre: 'Simulation',
    releaseInfo: 'Playable Now',
    platforms: 'Web Canvas · Windows · macOS',
    status: 'Playable Now',
    tagline: 'Join a 6-player arena gun game—compete against rivals, earn cash, and buy upgraded weapons.',
    description:
      'Enter your callsign, join a 6-player free-for-all shootout, and outgun rival players around reinforced cover. Earn cash for every hit, elimination, and dropped stack, then open the Weapon Shop to unlock SMGs, shotguns, carbines, railguns, and heavy LMGs.',
    mechanics: [
      'Join matches with 5 rival combatants battling for top kills on the live leaderboard',
      'Earn cash per hit, elimination, and collected arena drops',
      '6 purchasable weapons in the Weapon Shop (Pistol, SMG, Shotgun, Carbine, Railgun, LMG)',
      'Manual 360-degree crosshair aiming, tactical cover blocks, and R-key reload',
    ],
    specs: {
      frameTarget: '60 FPS Locked',
      sessionLength: '2-min arena matches',
      controls: 'WASD + Mouse Click + B (Shop)',
    },
    artVariant: 'shootout',
    playable: true,
    config: {
      theme: 'Cosmic Blue',
      pace: 'Balanced',
      modifier: 'Weapon Armory',
    },
  },
  {
    id: 'starlight-drift',
    title: 'Starlight Drift',
    genre: 'Simulation',
    releaseInfo: 'Released March 2026',
    platforms: 'Web Canvas · Windows · macOS',
    status: 'Playable Now',
    tagline: 'Orbital thruster simulation—thread asteroid belts, collect energy shards, and survive drone waves.',
    description:
      'Built on SuperStudios’ zero-latency 2D physics simulation, Starlight Drift puts you at the helm of an agile orbital craft. Harvest starlight shards to stack your multiplier while timing shockwave bursts to shatter incoming swarms.',
    mechanics: [
      'Momentum-based thruster simulation via keyboard or direct pointer tracking',
      'Combo multiplier chain rewarding consecutive shard pickups',
      'Radial shockwave pulse on cooldown to clear dense formations',
      'Two flight tiers: Standard Patrol and Hyperdrive Gauntlet',
    ],
    specs: {
      frameTarget: '60 FPS Locked',
      sessionLength: '3–8 min runs',
      controls: 'WASD / Arrows / Mouse / Touch',
    },
    artVariant: 'simulation',
    playable: true,
    config: {
      theme: 'Cosmic Blue',
      pace: 'Balanced',
      modifier: 'Shockwave Pulse',
    },
  },
  {
    id: 'skyport-tycoon',
    title: 'Skyport Tycoon',
    genre: 'Tycoon',
    releaseInfo: 'Playable Now',
    platforms: 'Web · Windows · macOS',
    status: 'Playable Now',
    tagline: 'Design modular sky-docks, balance cargo routes, and scale an aerial trade empire.',
    description:
      'Start with a single timber landing pad and grow into a bustling multi-level skyport. Route airships, automate fuel refineries, and optimize passenger flow across dynamic shifts.',
    mechanics: [
      'Modular dock construction and facility upgrades',
      'Real-time passive income and revenue multipliers',
      'Automated crew shifts and bonus trade contracts',
    ],
    specs: {
      frameTarget: '60 FPS',
      sessionLength: '5–15 min sessions',
      controls: 'Mouse & Click Controls',
    },
    artVariant: 'tycoon',
    playable: true,
    config: {
      theme: 'Cosmic Blue',
      pace: 'Balanced',
      modifier: 'Bonus Starting Capital',
    },
  },
  {
    id: 'hollow-signal',
    title: 'Hollow Signal',
    genre: 'Horror',
    releaseInfo: 'Playable Now',
    platforms: 'Web · Steam',
    status: 'Playable Now',
    tagline: 'Navigate a blackout research outpost using flashlight beams while dodging shadow stalkers.',
    description:
      'Alone on a sub-zero listening post after communications cut out, recover all emergency fuses through dark corridors while avoiding patrolling anomalies.',
    mechanics: [
      'Dynamic directional flashlight cone in pitch-dark corridors',
      'Fuse collection loop to unlock the emergency escape hatch',
      'Responsive stealth & speed evasion against wandering stalkers',
    ],
    specs: {
      frameTarget: '60 FPS',
      sessionLength: '3–10 min runs',
      controls: 'WASD / Arrows + Pointer Aim',
    },
    artVariant: 'horror',
    playable: true,
    config: {
      theme: 'Crimson Dusk',
      pace: 'Balanced',
      modifier: 'Wide Flashlight Beam',
    },
  },
  {
    id: 'valenwood-roleplay',
    title: 'Valenwood Chronicles',
    genre: 'Roleplay',
    releaseInfo: 'Playable Now',
    platforms: 'Web · PC',
    status: 'Playable Now',
    tagline: 'Build your character, forge guild alliances, and shape a persistent frontier town.',
    description:
      'Step into a player-driven frontier settlement where scouts, artificers, and envoys negotiate laws, take contracts, and uncover ruins beyond the outer wall.',
    mechanics: [
      'Selectable character origin with distinct starting stats',
      'Branching story encounters with reputation and gold outcomes',
      'Multiple endings shaped by your choices',
    ],
    specs: {
      frameTarget: '60 FPS',
      sessionLength: '5–12 min chapters',
      controls: 'Mouse & Keyboard',
    },
    artVariant: 'roleplay',
    playable: true,
    config: {
      theme: 'Royal Violet',
      pace: 'Balanced',
      modifier: 'Guild Favor Boost',
    },
  },
];

export const STUDIO_PRINCIPLES: StudioPrinciple[] = [
  {
    number: '01',
    title: 'Zero-Latency Input Loops',
    description:
      'Every SuperStudios title runs on fixed-timestep physics decoupled from rendering, ensuring crisp movement and instant feedback on both 60Hz and 120Hz displays.',
    metric: '< 8ms input-to-frame response',
  },
  {
    number: '02',
    title: 'Systems Without Clutter',
    description:
      'We strip away bloated currency stores and artificial grind gates. Each mechanic earns its place by deepening player skill expression from the first minute.',
    metric: '100% gameplay-first progression',
  },
  {
    number: '03',
    title: 'Browser-Native Craft',
    description:
      'Great games shouldn’t require a 40 GB download to try. Our custom HTML5 Canvas and Web Audio pipelines launch directly in your browser with full controller and touch support.',
    metric: '48,200+ completed community runs',
  },
];

export const DEVLOG_POSTS: DevlogPost[] = [
  {
    id: 'delta-timestep-arcade',
    title: 'Tuning Thruster Feel in Starlight Drift',
    date: 'November 14, 2026',
    category: 'Engineering',
    readTime: '4 min read',
    summary:
      'How exponential drag curves and subtle camera look-ahead made orbital dodging feel natural on both keyboards and trackpads.',
    body: [
      'When we prototyped Starlight Drift earlier this year, pure Newtonian inertia felt floaty during tight meteoroid weaves. Players overshot energy shards by a few pixels and blamed the controls.',
      'By blending a velocity-proportional damping factor with responsive acceleration ramps, the interceptor still carries a satisfying orbital drift while snapping cleanly onto new vectors within 120 milliseconds.',
      'We also added subtle pointer-follow attraction inside the playable canvas so anyone testing the build on a laptop trackpad or mobile screen gets the exact same precision as keyboard players.',
    ],
  },
  {
    id: 'aether-intent-telegraphs',
    title: 'Designing Readable Enemy Intents in Aether Tactics',
    date: 'October 28, 2026',
    category: 'Game Design',
    readTime: '5 min read',
    summary:
      'Replacing hidden dice rolls with clear directional vector previews across elevated hex tiles.',
    body: [
      'Tactical games shine when defeat feels like an oversight you can trace back two turns, rather than a bad roll. In Aether Tactics, every enemy squad telegraphs its exact target tile and push direction.',
      'Our visual pipeline pairs directional chevron lines with explicit numerical damage readouts so color alone never carries critical tactical state.',
      'Open Beta invites are rolling out in waves over the coming quarter—sign up below to reserve a test slot.',
    ],
  },
  {
    id: 'web-audio-synth',
    title: 'Procedural Audio Without Multi-Megabyte Soundbanks',
    date: 'October 9, 2026',
    category: 'Audio',
    readTime: '3 min read',
    summary:
      'Generating harmonic crystal chimes and low-end impact sweeps directly in the Web Audio API.',
    body: [
      'Preloading dozens of uncompressed WAV files delays first-frame playability on the web. For Starlight Drift, every pickup chime, pulse burst, and wave-clear triad is synthesized on the fly.',
      'Because pitch scales dynamically with your active combo multiplier, collecting a streak of shards plays an ascending harmonic scale that reinforces momentum without needing a busy HUD.',
    ],
  },
];
