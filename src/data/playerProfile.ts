import type {StudioGame} from './games';

export interface AvatarItem {
  id: string;
  name: string;
  price: number; // in Superbs
  primaryColor: string;
  secondaryColor: string;
  visorStyle: 'tactical' | 'cyclops' | 'twin' | 'halo' | 'stealth' | 'crown';
  crestStyle: 'none' | 'fin' | 'horns' | 'hood' | 'antennae' | 'crest';
  tagline: string;
}

export interface FriendRequestItem {
  id: string;
  username: string;
  avatarId: string;
  bio: string;
  role?: 'owner' | 'player';
  createdAt: string;
}

export interface DirectoryUser {
  id: string;
  username: string;
  avatarId: string;
  bio: string;
  favoriteGenre: string;
  favoriteGameIds?: string[];
  createdGames?: StudioGame[];
  friendsCount?: number;
  role?: 'owner' | 'player';
  isNpc?: boolean;
}

export interface PlayerProfile {
  id?: string;
  username: string;
  email?: string | null;
  role: 'owner' | 'player';
  bio: string;
  superbs: number;
  equippedAvatarId: string;
  unlockedAvatarIds: string[];
  favoriteGameIds: string[];
  friends: DirectoryUser[];
  incomingFriendRequests: FriendRequestItem[];
  outgoingFriendRequests: FriendRequestItem[];
  redeemedCodes: string[];
  createdGames: StudioGame[];
  shootoutCash: number;
  shootoutOwnedWeapons: string[];
  shootoutEquippedWeapon: string;
}

export const REDEEM_CODES: Record<string, {label: string; reward: number}> = {
  fahadsodontchuwowwy: {label: 'Fahadsodontchuwowwy', reward: 500},
  alisallines: {label: 'Alisallines', reward: 500},
};

export const AVATAR_CATALOG: AvatarItem[] = [
  {
    id: 'rookie-striker',
    name: 'Rookie Striker',
    price: 0,
    primaryColor: '#3b82f6',
    secondaryColor: '#93c5fd',
    visorStyle: 'tactical',
    crestStyle: 'none',
    tagline: 'Standard-issue SuperStudios combat helmet.',
  },
  {
    id: 'cyber-recon',
    name: 'Cyber Recon',
    price: 150,
    primaryColor: '#06b6d4',
    secondaryColor: '#67e8f9',
    visorStyle: 'cyclops',
    crestStyle: 'antennae',
    tagline: 'Wide-spectrum scanner visor with dual comms antennae.',
  },
  {
    id: 'crimson-vanguard',
    name: 'Crimson Vanguard',
    price: 250,
    primaryColor: '#f43f5e',
    secondaryColor: '#fda4af',
    visorStyle: 'twin',
    crestStyle: 'fin',
    tagline: 'Heavy assault helm built for aggressive arena rushes.',
  },
  {
    id: 'phantom-sniper',
    name: 'Phantom Sniper',
    price: 400,
    primaryColor: '#8b5cf6',
    secondaryColor: '#c4b5fd',
    visorStyle: 'stealth',
    crestStyle: 'hood',
    tagline: 'Cloaked marksman cowl with precision optic slits.',
  },
  {
    id: 'emerald-warden',
    name: 'Emerald Warden',
    price: 550,
    primaryColor: '#10b981',
    secondaryColor: '#6ee7b7',
    visorStyle: 'halo',
    crestStyle: 'crest',
    tagline: 'Reinforced frontier plating with emerald shield glow.',
  },
  {
    id: 'solar-commander',
    name: 'Solar Commander',
    price: 800,
    primaryColor: '#f59e0b',
    secondaryColor: '#fde68a',
    visorStyle: 'crown',
    crestStyle: 'horns',
    tagline: 'Gold-trimmed champion helm awarded to arena legends.',
  },
];

export const COMMUNITY_DIRECTORY: DirectoryUser[] = [
  {
    id: 'usr-vex',
    username: 'Vex',
    avatarId: 'crimson-vanguard',
    bio: 'Shootout rusher. Always running VX-9 SMG.',
    favoriteGenre: 'Simulation',
    favoriteGameIds: ['shootout', 'starlight-drift'],
    isNpc: true,
  },
  {
    id: 'usr-kestrel',
    username: 'Kestrel',
    avatarId: 'cyber-recon',
    bio: 'Building massive skyports in Skyport Tycoon.',
    favoriteGenre: 'Tycoon',
    favoriteGameIds: ['skyport-tycoon', 'shootout'],
    isNpc: true,
  },
  {
    id: 'usr-spectre',
    username: 'Spectre',
    avatarId: 'phantom-sniper',
    bio: 'Railgun specialist and late-night Horror player.',
    favoriteGenre: 'Horror',
    favoriteGameIds: ['hollow-signal', 'shootout'],
    isNpc: true,
  },
  {
    id: 'usr-riptide',
    username: 'Riptide',
    avatarId: 'emerald-warden',
    bio: 'Close-range Breacher-12 shotgun main.',
    favoriteGenre: 'Simulation',
    favoriteGameIds: ['shootout'],
    isNpc: true,
  },
  {
    id: 'usr-maverick',
    username: 'Maverick',
    avatarId: 'solar-commander',
    bio: 'Roleplay guild leader in Valenwood Chronicles.',
    favoriteGenre: 'Roleplay',
    favoriteGameIds: ['valenwood-chronicles', 'skyport-tycoon'],
    isNpc: true,
  },
  {
    id: 'usr-novapulse',
    username: 'NovaPulse',
    avatarId: 'cyber-recon',
    bio: 'Chasing high waves in Starlight Drift.',
    favoriteGenre: 'Simulation',
    favoriteGameIds: ['starlight-drift'],
    isNpc: true,
  },
  {
    id: 'usr-shadowbyte',
    username: 'ShadowByte',
    avatarId: 'phantom-sniper',
    bio: 'Exploring every secret in Hollow Signal.',
    favoriteGenre: 'Horror',
    favoriteGameIds: ['hollow-signal'],
    isNpc: true,
  },
  {
    id: 'usr-cobaltfox',
    username: 'CobaltFox',
    avatarId: 'rookie-striker',
    bio: 'Making custom games in SuperStudios Game Maker.',
    favoriteGenre: 'Tycoon',
    favoriteGameIds: ['skyport-tycoon', 'valenwood-chronicles'],
    isNpc: true,
  },
];

export const PROFILE_STORAGE_KEY = 'superstudios_player_profile_v1';

export const DEFAULT_PROFILE: PlayerProfile = {
  username: 'GuestPlayer',
  email: null,
  role: 'player',
  bio: 'Playing games and creating new experiences on SuperStudios.',
  superbs: 500,
  equippedAvatarId: 'rookie-striker',
  unlockedAvatarIds: ['rookie-striker'],
  favoriteGameIds: ['shootout'],
  friends: [],
  incomingFriendRequests: [],
  outgoingFriendRequests: [],
  redeemedCodes: [],
  createdGames: [],
  shootoutCash: 250,
  shootoutOwnedWeapons: ['pistol'],
  shootoutEquippedWeapon: 'pistol',
};

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      username: parsed.username?.trim() || DEFAULT_PROFILE.username,
      email: parsed.email ?? null,
      role: 'player', // Never trust localStorage for elevated owner role
      bio: parsed.bio ?? DEFAULT_PROFILE.bio,
      superbs: typeof parsed.superbs === 'number' ? parsed.superbs : DEFAULT_PROFILE.superbs,
      equippedAvatarId: parsed.equippedAvatarId || DEFAULT_PROFILE.equippedAvatarId,
      unlockedAvatarIds:
        Array.isArray(parsed.unlockedAvatarIds) && parsed.unlockedAvatarIds.length > 0
          ? parsed.unlockedAvatarIds
          : DEFAULT_PROFILE.unlockedAvatarIds,
      favoriteGameIds: Array.isArray(parsed.favoriteGameIds)
        ? parsed.favoriteGameIds
        : DEFAULT_PROFILE.favoriteGameIds,
      friends: Array.isArray(parsed.friends) ? parsed.friends : [],
      incomingFriendRequests: [],
      outgoingFriendRequests: [],
      redeemedCodes: Array.isArray(parsed.redeemedCodes) ? parsed.redeemedCodes : [],
      createdGames: Array.isArray(parsed.createdGames) ? parsed.createdGames : [],
      shootoutCash:
        typeof parsed.shootoutCash === 'number' ? parsed.shootoutCash : DEFAULT_PROFILE.shootoutCash,
      shootoutOwnedWeapons:
        Array.isArray(parsed.shootoutOwnedWeapons) && parsed.shootoutOwnedWeapons.length > 0
          ? parsed.shootoutOwnedWeapons
          : DEFAULT_PROFILE.shootoutOwnedWeapons,
      shootoutEquippedWeapon:
        parsed.shootoutEquippedWeapon || DEFAULT_PROFILE.shootoutEquippedWeapon,
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function getAvatarById(id: string): AvatarItem {
  return AVATAR_CATALOG.find((a) => a.id === id) ?? AVATAR_CATALOG[0];
}
