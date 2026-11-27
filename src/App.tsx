import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Coins,
  Gamepad2,
  Heart,
  Home,
  LogIn,
  Plus,
  Search,
  Sparkles,
  Ticket,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import {AuthModal, type AuthAccountPayload} from './components/AuthModal';
import {AvatarPortrait} from './components/AvatarPortrait';
import {AvatarShopModal} from './components/AvatarShopModal';
import {CodesModal} from './components/CodesModal';
import {CreateExperienceModal} from './components/CreateExperienceModal';
import {CustomExperiencePlayer} from './components/CustomExperiencePlayer';
import {FriendsModal} from './components/FriendsModal';
import {GameCoverArt} from './components/GameCoverArt';
import {GameDetailModal} from './components/GameDetailModal';
import {OwnerTag} from './components/OwnerTag';
import {ProfileModal} from './components/ProfileModal';
import {SuperStudiosLogo} from './components/SuperStudiosLogo';
import {STUDIO_GAMES, type GameCategory, type StudioGame} from './data/games';
import {
  DEFAULT_PROFILE,
  loadProfile,
  PROFILE_STORAGE_KEY,
  type AvatarItem,
  type DirectoryUser,
  type PlayerProfile,
} from './data/playerProfile';

const GENRE_FILTERS: GameCategory[] = ['All', 'Tycoon', 'Horror', 'Simulation', 'Roleplay'];
const CUSTOM_GAMES_KEY = 'superstudios_custom_experiences_v1';

function hydrateProfileFromAccount(account: AuthAccountPayload): PlayerProfile {
  const p = account.progress;
  return {
    id: account.id,
    username: account.username,
    email: account.email,
    role: account.role,
    bio: typeof p.bio === 'string' ? p.bio : DEFAULT_PROFILE.bio,
    superbs: typeof p.superbs === 'number' ? p.superbs : DEFAULT_PROFILE.superbs,
    equippedAvatarId: p.equippedAvatarId || DEFAULT_PROFILE.equippedAvatarId,
    unlockedAvatarIds:
      Array.isArray(p.unlockedAvatarIds) && p.unlockedAvatarIds.length > 0
        ? p.unlockedAvatarIds
        : DEFAULT_PROFILE.unlockedAvatarIds,
    favoriteGameIds: Array.isArray(p.favoriteGameIds)
      ? p.favoriteGameIds
      : DEFAULT_PROFILE.favoriteGameIds,
    friends: Array.isArray(p.friends) ? p.friends : [],
    incomingFriendRequests: Array.isArray(account.incomingFriendRequests)
      ? account.incomingFriendRequests
      : [],
    outgoingFriendRequests: Array.isArray(account.outgoingFriendRequests)
      ? account.outgoingFriendRequests
      : [],
    redeemedCodes: Array.isArray(p.redeemedCodes) ? p.redeemedCodes : [],
    createdGames: Array.isArray(p.createdGames) ? (p.createdGames as StudioGame[]) : [],
    shootoutCash: typeof p.shootoutCash === 'number' ? p.shootoutCash : DEFAULT_PROFILE.shootoutCash,
    shootoutOwnedWeapons:
      Array.isArray(p.shootoutOwnedWeapons) && p.shootoutOwnedWeapons.length > 0
        ? p.shootoutOwnedWeapons
        : DEFAULT_PROFILE.shootoutOwnedWeapons,
    shootoutEquippedWeapon: p.shootoutEquippedWeapon || DEFAULT_PROFILE.shootoutEquippedWeapon,
  };
}

export default function App() {
  const [localCreatedGames, setLocalCreatedGames] = useState<StudioGame[]>(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_GAMES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as StudioGame[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [communityGames, setCommunityGames] = useState<StudioGame[]>([]);
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [profileSaveError, setProfileSaveError] = useState('');

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const authTokenRef = useRef(authToken);
  authTokenRef.current = authToken;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<GameCategory>('All');
  const [activeGame, setActiveGame] = useState<StudioGame | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [avatarShopOpen, setAvatarShopOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [codesOpen, setCodesOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [playingGame, setPlayingGame] = useState<StudioGame | null>(null);

  const fetchCommunityGames = useCallback(async () => {
    try {
      const res = await fetch('/api/games/community');
      if (!res.ok) return;
      const data = (await res.json()) as {games?: StudioGame[]};
      if (Array.isArray(data.games)) {
        setCommunityGames(data.games);
      }
    } catch {
      // Ignore network errors when offline
    }
  }, []);

  useEffect(() => {
    fetchCommunityGames();
  }, [fetchCommunityGames]);

  useEffect(() => {
    if (authToken) return;
    try {
      localStorage.setItem(CUSTOM_GAMES_KEY, JSON.stringify(localCreatedGames));
    } catch {
      // Ignore storage errors
    }
  }, [authToken, localCreatedGames]);

  useEffect(() => {
    if (authToken) return;
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify({...profile, role: 'player'}));
    } catch {
      // Ignore storage errors
    }
  }, [authToken, profile]);

  useEffect(() => {
    if (!playingGame) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPlayingGame(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playingGame]);

  const syncProgressToServer = useCallback(
    async (nextProfile: PlayerProfile, nextUsername?: string): Promise<boolean> => {
      const token = authTokenRef.current;
      if (!token) return true;
      try {
        const res = await fetch('/api/account/progress', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            username: nextUsername,
            progress: {
              bio: nextProfile.bio,
              superbs: nextProfile.superbs,
              equippedAvatarId: nextProfile.equippedAvatarId,
              unlockedAvatarIds: nextProfile.unlockedAvatarIds,
              favoriteGameIds: nextProfile.favoriteGameIds,
              friends: nextProfile.friends,
              redeemedCodes: nextProfile.redeemedCodes,
              createdGames: nextProfile.createdGames,
              shootoutCash: nextProfile.shootoutCash,
              shootoutOwnedWeapons: nextProfile.shootoutOwnedWeapons,
              shootoutEquippedWeapon: nextProfile.shootoutEquippedWeapon,
            },
          }),
        });

        if (res.status === 401) {
          setAuthToken(null);
          setProfileSaveError('Session expired. Please log in again.');
          return false;
        }

        const data = (await res.json()) as {error?: string; account?: AuthAccountPayload};
        if (!res.ok) {
          setProfileSaveError(data.error || 'Could not save progress.');
          return false;
        }

        setProfileSaveError('');
        if (data.account) {
          setProfile(hydrateProfileFromAccount(data.account));
        }
        return true;
      } catch {
        setProfileSaveError('Network error while saving progress.');
        return false;
      }
    },
    []
  );

  const games = useMemo(() => {
    const ownCreated = authToken
      ? profile.createdGames.map((g) => ({
          ...g,
          creatorName: g.creatorName || profile.username,
          creatorRole: g.creatorRole || profile.role,
        }))
      : localCreatedGames;

    const merged = [...ownCreated, ...communityGames, ...STUDIO_GAMES];
    const deduped: StudioGame[] = [];
    const seen = new Set<string>();
    for (const item of merged) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      deduped.push(item);
    }
    return deduped;
  }, [authToken, communityGames, localCreatedGames, profile.createdGames, profile.role, profile.username]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return games.filter((game) => {
      const matchesGenre = selectedGenre === 'All' || game.genre === selectedGenre;
      const matchesQuery =
        !q ||
        game.title.toLowerCase().includes(q) ||
        game.genre.toLowerCase().includes(q) ||
        game.tagline.toLowerCase().includes(q) ||
        (game.creatorName && game.creatorName.toLowerCase().includes(q));
      return matchesGenre && matchesQuery;
    });
  }, [games, searchQuery, selectedGenre]);

  const handleAuthSuccess = useCallback(
    (token: string, account: AuthAccountPayload) => {
      setAuthToken(token);
      setProfileSaveError('');
      setProfile(hydrateProfileFromAccount(account));
      fetchCommunityGames();
    },
    [fetchCommunityGames]
  );

  const handleLogout = useCallback(() => {
    setAuthToken(null);
    setProfileSaveError('');
    setProfile(loadProfile());
    setProfileOpen(false);
  }, []);

  const handleCreateExperience = useCallback(
    (newGame: StudioGame, launchImmediately: boolean) => {
      const stampedGame: StudioGame = {
        ...newGame,
        creatorName: profileRef.current.username,
        creatorRole: authTokenRef.current ? profileRef.current.role : 'player',
      };

      if (authTokenRef.current) {
        const nextProfile: PlayerProfile = {
          ...profileRef.current,
          createdGames: [stampedGame, ...profileRef.current.createdGames],
        };
        setProfile(nextProfile);
        void syncProgressToServer(nextProfile).then((ok) => {
          if (ok) fetchCommunityGames();
        });
      } else {
        setLocalCreatedGames((prev) => [stampedGame, ...prev]);
      }

      setSearchQuery('');
      setSelectedGenre('All');
      if (launchImmediately) {
        setPlayingGame(stampedGame);
      }
    },
    [fetchCommunityGames, syncProgressToServer]
  );

  const handleUpdateProfile = useCallback(
    async (patch: Partial<PlayerProfile>): Promise<boolean> => {
      const current = profileRef.current;
      const nextProfile: PlayerProfile = {
        ...current,
        ...patch,
        role: current.role,
      };
      const usernameChanged =
        typeof patch.username === 'string' && patch.username !== current.username;

      if (authTokenRef.current && usernameChanged) {
        const ok = await syncProgressToServer(nextProfile, patch.username);
        return ok;
      }

      setProfile(nextProfile);
      if (authTokenRef.current) {
        return syncProgressToServer(nextProfile);
      }
      return true;
    },
    [syncProgressToServer]
  );

  const handleEarnSuperbs = useCallback(
    (amount: number) => {
      const nextProfile: PlayerProfile = {
        ...profileRef.current,
        superbs: profileRef.current.superbs + amount,
      };
      setProfile(nextProfile);
      if (authTokenRef.current) {
        void syncProgressToServer(nextProfile);
      }
    },
    [syncProgressToServer]
  );

  const handleSaveShootoutState = useCallback(
    (cash: number, owned: string[], equipped: string) => {
      const nextProfile: PlayerProfile = {
        ...profileRef.current,
        shootoutCash: cash,
        shootoutOwnedWeapons: owned,
        shootoutEquippedWeapon: equipped,
      };
      setProfile(nextProfile);
      if (authTokenRef.current) {
        void syncProgressToServer(nextProfile);
      }
    },
    [syncProgressToServer]
  );

  const handleUnlockAndEquipAvatar = useCallback(
    (avatar: AvatarItem) => {
      const prev = profileRef.current;
      let nextProfile: PlayerProfile;
      if (prev.unlockedAvatarIds.includes(avatar.id)) {
        nextProfile = {...prev, equippedAvatarId: avatar.id};
      } else if (prev.superbs < avatar.price) {
        return;
      } else {
        nextProfile = {
          ...prev,
          superbs: prev.superbs - avatar.price,
          unlockedAvatarIds: [...prev.unlockedAvatarIds, avatar.id],
          equippedAvatarId: avatar.id,
        };
      }
      setProfile(nextProfile);
      if (authTokenRef.current) {
        void syncProgressToServer(nextProfile);
      }
    },
    [syncProgressToServer]
  );

  const handleEquipAvatar = useCallback(
    (avatarId: string) => {
      const nextProfile: PlayerProfile = {
        ...profileRef.current,
        equippedAvatarId: avatarId,
      };
      setProfile(nextProfile);
      if (authTokenRef.current) {
        void syncProgressToServer(nextProfile);
      }
    },
    [syncProgressToServer]
  );

  const handleRedeemCode = useCallback(
    (codeKey: string, reward: number) => {
      const prev = profileRef.current;
      if (prev.redeemedCodes.includes(codeKey)) return;
      const nextProfile: PlayerProfile = {
        ...prev,
        superbs: prev.superbs + reward,
        redeemedCodes: [...prev.redeemedCodes, codeKey],
      };
      setProfile(nextProfile);
      if (authTokenRef.current) {
        void syncProgressToServer(nextProfile);
      }
    },
    [syncProgressToServer]
  );

  const handleSendFriendRequest = useCallback(
    async (user: DirectoryUser): Promise<{ok: boolean; error?: string}> => {
      if (user.isNpc) {
        const prev = profileRef.current;
        if (prev.friends.some((f) => f.id === user.id)) return {ok: true};
        const nextProfile: PlayerProfile = {
          ...prev,
          friends: [user, ...prev.friends],
        };
        setProfile(nextProfile);
        if (authTokenRef.current) {
          await syncProgressToServer(nextProfile);
        }
        return {ok: true};
      }

      const token = authTokenRef.current;
      if (!token) {
        return {ok: false, error: 'Please log in to send friend requests to registered players.'};
      }

      try {
        const res = await fetch('/api/friends/request', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({targetUserId: user.id}),
        });
        const data = (await res.json()) as {error?: string; account?: AuthAccountPayload};
        if (res.status === 401) {
          setAuthToken(null);
          return {ok: false, error: 'Session expired. Please log in again.'};
        }
        if (!res.ok) {
          return {ok: false, error: data.error || 'Could not send friend request.'};
        }
        if (data.account) {
          setProfile(hydrateProfileFromAccount(data.account));
        }
        return {ok: true};
      } catch {
        return {ok: false, error: 'Network error while sending friend request.'};
      }
    },
    [syncProgressToServer]
  );

  const handleRespondFriendRequest = useCallback(
    async (requesterId: string, action: 'accept' | 'decline') => {
      const token = authTokenRef.current;
      if (!token) return;
      try {
        const res = await fetch('/api/friends/respond', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({requesterId, action}),
        });
        if (res.status === 401) {
          setAuthToken(null);
          return;
        }
        const data = (await res.json()) as {account?: AuthAccountPayload};
        if (res.ok && data.account) {
          setProfile(hydrateProfileFromAccount(data.account));
        }
      } catch {
        // Ignore transient errors
      }
    },
    []
  );

  const handleCancelFriendRequest = useCallback(async (targetUserId: string) => {
    const token = authTokenRef.current;
    if (!token) return;
    try {
      const res = await fetch('/api/friends/cancel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({targetUserId}),
      });
      if (res.status === 401) {
        setAuthToken(null);
        return;
      }
      const data = (await res.json()) as {account?: AuthAccountPayload};
      if (res.ok && data.account) {
        setProfile(hydrateProfileFromAccount(data.account));
      }
    } catch {
      // Ignore transient errors
    }
  }, []);

  const handleRemoveFriend = useCallback(
    async (friendId: string) => {
      const token = authTokenRef.current;
      if (!token || friendId.startsWith('usr-')) {
        const nextProfile: PlayerProfile = {
          ...profileRef.current,
          friends: profileRef.current.friends.filter((f) => f.id !== friendId),
        };
        setProfile(nextProfile);
        if (token) {
          await syncProgressToServer(nextProfile);
        }
        return;
      }

      try {
        const res = await fetch(`/api/friends/${encodeURIComponent(friendId)}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (res.status === 401) {
          setAuthToken(null);
          return;
        }
        const data = (await res.json()) as {account?: AuthAccountPayload};
        if (res.ok && data.account) {
          setProfile(hydrateProfileFromAccount(data.account));
        }
      } catch {
        // Ignore transient errors
      }
    },
    [syncProgressToServer]
  );

  const handleGoHome = useCallback(() => {
    setPlayingGame(null);
    setActiveGame(null);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  return (
    <div className="min-h-screen bg-[#070913] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070913]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            SuperStudios
          </a>

          {/* Search Bar */}
          <div className="relative flex-1 max-w-xs sm:max-w-sm">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search games..."
              aria-label="Search games"
              className="w-full pl-10 pr-8 py-2 rounded-lg border border-slate-800 bg-[#0d1224] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Nav Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="#games"
              onClick={() => {
                setSearchQuery('');
                setSelectedGenre('All');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-medium text-slate-200 hover:text-white hover:bg-slate-800/60 transition-colors whitespace-nowrap shrink-0"
            >
              <Gamepad2 className="w-5 h-5 text-blue-400" aria-hidden="true" />
              <span className="hidden lg:inline">Games</span>
            </a>

            <button
              type="button"
              onClick={() => setAvatarShopOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-800 bg-[#0d1224] hover:border-slate-600 text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span className="hidden md:inline">Avatar</span>
            </button>

            <button
              type="button"
              onClick={() => setCodesOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-800 bg-[#0d1224] hover:border-slate-600 text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Ticket className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              <span className="hidden md:inline">Codes</span>
            </button>

            <button
              type="button"
              onClick={() => setFriendsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-800 bg-[#0d1224] hover:border-slate-600 text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-blue-400" aria-hidden="true" />
              <span className="hidden xl:inline">Add Friends</span>
              {profile.incomingFriendRequests.length > 0 && (
                <span className="font-mono text-xs text-amber-300 tabular-nums">
                  ({profile.incomingFriendRequests.length})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-800 bg-[#0d1224] hover:border-slate-600 text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <AvatarPortrait
                avatarId={profile.equippedAvatarId}
                size="sm"
                className="!w-6 !h-6 !rounded-md"
              />
              <span className="hidden sm:inline">
                {authToken ? profile.username : 'Profile'}
              </span>
              {profile.role === 'owner' && <OwnerTag compact />}
            </button>

            {!authToken && (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-500/40 bg-blue-600/15 hover:bg-blue-600/25 text-blue-200 hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>Log In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Make an Experience</span>
              <span className="sm:hidden">Create</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {/* Focused Logo Hero */}
        <section className="flex flex-col items-center text-center pb-12 border-b border-slate-800/80">
          <SuperStudiosLogo
            className="h-20 sm:h-24 w-auto max-w-[340px]"
            alt="SuperStudios official logo"
          />
          <h1 className="mt-6 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
            Play &amp; Create Gaming Experiences
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-lg leading-relaxed">
            Explore SuperStudios games or make your own Tycoon, Horror, Simulation, or Roleplay game for free directly in your browser.
          </p>

          {/* Player status line */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span>{authToken ? 'Logged in as' : 'Playing as'}</span>
              <strong className="text-white font-semibold">{profile.username}</strong>
              {profile.role === 'owner' && <OwnerTag compact />}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-amber-300 font-mono tabular-nums">
              <Coins className="w-3.5 h-3.5" aria-hidden="true" />
              {profile.superbs.toLocaleString()} Superbs
            </span>
            <span aria-hidden="true">·</span>
            {authToken ? (
              <span className="text-emerald-300">Progress saved to account</span>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="text-blue-300 hover:text-blue-200 underline underline-offset-4 cursor-pointer"
              >
                Log in or create password to save progress
              </button>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Make an Experience</span>
            </button>

            <button
              type="button"
              onClick={() => setAvatarShopOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-700/80 hover:border-slate-500 bg-[#0d1224] text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span>Avatar</span>
            </button>

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-700/80 hover:border-slate-500 bg-[#0d1224] text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="w-4 h-4 text-blue-400" aria-hidden="true" />
              <span>Profile</span>
            </button>

            <button
              type="button"
              onClick={() => setFriendsOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-700/80 hover:border-slate-500 bg-[#0d1224] text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-blue-400" aria-hidden="true" />
              <span>
                Add Friends
                {profile.incomingFriendRequests.length > 0
                  ? ` (${profile.incomingFriendRequests.length})`
                  : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCodesOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-700/80 hover:border-slate-500 bg-[#0d1224] text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Ticket className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              <span>Codes</span>
            </button>

            {!authToken && (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-blue-500/40 hover:border-blue-400 bg-blue-600/15 text-blue-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-blue-300" aria-hidden="true" />
                <span>Log In / Sign Up</span>
              </button>
            )}
          </div>
        </section>

        {/* Games Grid */}
        <section id="games" className="pt-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-2.5">
              <Gamepad2 className="w-5 h-5 text-blue-400" aria-hidden="true" />
              <h2 className="font-display text-2xl font-bold text-white">Games</h2>
            </div>

            <div
              role="tablist"
              aria-label="Filter games by genre"
              className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0d1224] border border-slate-800/90 self-start sm:self-auto"
            >
              {GENRE_FILTERS.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  role="tab"
                  aria-selected={selectedGenre === genre}
                  onClick={() => setSelectedGenre(genre)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedGenre === genre
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>
          </div>

          {filteredGames.length === 0 ? (
            <div className="rounded-xl border border-slate-800/85 bg-[#101528] p-10 text-center">
              <p className="text-sm text-slate-300">
                No games matched your current filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedGenre('All');
                }}
                className="mt-4 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-6">
              {filteredGames.map((game) => {
                const isFav = profile.favoriteGameIds.includes(game.id);
                return (
                  <article
                    key={game.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-800/85 bg-[#101528] overflow-hidden hover:border-slate-700 transition-colors"
                  >
                    <div>
                      <GameCoverArt variant={game.artVariant} title={game.title} />
                      <div className="p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-blue-300 font-medium">{game.genre}</span>
                            <span aria-hidden="true">·</span>
                            <span>{game.status}</span>
                            {game.config && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{game.config.theme}</span>
                              </>
                            )}
                          </div>
                          {isFav && (
                            <span className="inline-flex items-center gap-1 text-rose-400">
                              <Heart className="w-3.5 h-3.5 fill-rose-400" aria-hidden="true" />
                              <span>Favourite</span>
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 font-display text-xl font-bold text-white">
                          {game.title}
                        </h3>
                        {game.creatorName && (
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                            <span>by {game.creatorName}</span>
                            {game.creatorRole === 'owner' && <OwnerTag compact />}
                          </div>
                        )}
                        <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                          {game.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 pb-5 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setActiveGame(game)}
                        className="text-sm font-medium text-slate-300 hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlayingGame(game)}
                        className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Play Now
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-slate-800/80 bg-[#060811] py-7">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <SuperStudiosLogo className="h-8 w-auto" alt="SuperStudios" />
          <span className="text-xs text-slate-500">© 2026 SuperStudios</span>
        </div>
      </footer>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        currentProgress={profile}
        onAuthSuccess={handleAuthSuccess}
      />

      <CreateExperienceModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreateExperience}
      />

      <AvatarShopModal
        open={avatarShopOpen}
        onClose={() => setAvatarShopOpen(false)}
        profile={profile}
        onUnlockAndEquip={handleUnlockAndEquipAvatar}
        onEquip={handleEquipAvatar}
      />

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        profile={profile}
        games={games}
        isLoggedIn={Boolean(authToken)}
        saveError={profileSaveError}
        onUpdateProfile={handleUpdateProfile}
        onRemoveFriend={handleRemoveFriend}
        onOpenAvatarShop={() => setAvatarShopOpen(true)}
        onOpenFriends={() => setFriendsOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
      />

      <FriendsModal
        open={friendsOpen}
        onClose={() => setFriendsOpen(false)}
        profile={profile}
        games={games}
        isLoggedIn={Boolean(authToken)}
        onSendFriendRequest={handleSendFriendRequest}
        onRespondFriendRequest={handleRespondFriendRequest}
        onCancelFriendRequest={handleCancelFriendRequest}
        onRemoveFriend={handleRemoveFriend}
        onOpenAuth={() => setAuthOpen(true)}
        onPlayGame={(game) => setPlayingGame(game)}
      />

      <CodesModal
        open={codesOpen}
        onClose={() => setCodesOpen(false)}
        superbs={profile.superbs}
        redeemedCodes={profile.redeemedCodes}
        onRedeem={handleRedeemCode}
      />

      <GameDetailModal
        game={activeGame}
        onClose={() => setActiveGame(null)}
        onLaunchDemo={() => {
          if (activeGame) setPlayingGame(activeGame);
        }}
        onJoinPlaytest={() => setCreateOpen(true)}
      />

      {playingGame && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Play ${playingGame.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04060e]/85 backdrop-blur-sm"
          onClick={handleGoHome}
        >
          <div
            className="w-full max-w-5xl max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div>
                <span className="font-display text-lg font-bold text-white">
                  {playingGame.title}
                </span>
                <span className="ml-3 text-xs text-slate-400">
                  {playingGame.genre}
                  {playingGame.config ? ` · ${playingGame.config.theme} · ${playingGame.config.pace}` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleGoHome}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-[#0d1224] hover:border-blue-500 text-slate-100 hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                  <span>Go to Home</span>
                </button>
                <button
                  type="button"
                  onClick={handleGoHome}
                  aria-label="Close game"
                  className="p-2 rounded-lg border border-slate-700 bg-[#0d1224] text-slate-200 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <CustomExperiencePlayer
              game={playingGame}
              playerUsername={profile.username}
              playerAvatarId={profile.equippedAvatarId}
              playerRole={profile.role}
              shootoutCash={profile.shootoutCash}
              shootoutOwnedWeapons={profile.shootoutOwnedWeapons}
              shootoutEquippedWeapon={profile.shootoutEquippedWeapon}
              onSaveShootoutState={handleSaveShootoutState}
              onEarnSuperbs={handleEarnSuperbs}
            />
          </div>
        </div>
      )}
    </div>
  );
}
