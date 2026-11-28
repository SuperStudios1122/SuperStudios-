import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Award,
  Bug,
  Coins,
  Flag,
  Gamepad2,
  Headphones,
  Heart,
  Home,
  LogIn,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  Ticket,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import {AdminPanelModal} from './components/AdminPanelModal';
import {AuthModal, type AuthAccountPayload} from './components/AuthModal';
import {AvatarPortrait} from './components/AvatarPortrait';
import {AvatarShopModal} from './components/AvatarShopModal';
import {CodesModal} from './components/CodesModal';
import {CreateExperienceModal} from './components/CreateExperienceModal';
import {CreditsModal} from './components/CreditsModal';
import {CustomExperiencePlayer} from './components/CustomExperiencePlayer';
import {FriendsModal} from './components/FriendsModal';
import {GameChatPanel} from './components/GameChatPanel';
import {GameCoverArt} from './components/GameCoverArt';
import {GameDetailModal} from './components/GameDetailModal';
import {OwnerTag} from './components/OwnerTag';
import {PassBadges} from './components/PassBadges';
import {PlayerTags} from './components/PlayerTags';
import {ProfileModal} from './components/ProfileModal';
import {ReportModal, type ReportMode} from './components/ReportModal';
import {SettingsModal} from './components/SettingsModal';
import {SuperbsShopModal} from './components/SuperbsShopModal';
import {SuperStudiosLogo} from './components/SuperStudiosLogo';
import {STUDIO_GAMES, type GameCategory, type StudioGame} from './data/games';
import {
  applyStudioTheme,
  loadSavedThemeId,
  normalizeThemeId,
  SFX_ENABLED_STORAGE_KEY,
  type StudioThemeId,
} from './data/themes';
import {soundFx} from './utils/soundFx';
import {
  AVATAR_CATALOG,
  DEFAULT_PROFILE,
  isOwnerOnlyAvatarId,
  loadProfile,
  OWNER_AVATAR_IDS,
  PROFILE_STORAGE_KEY,
  type AvatarItem,
  type DirectoryUser,
  type GamePassItem,
  type PlayerProfile,
} from './data/playerProfile';

const GENRE_FILTERS: GameCategory[] = ['All', 'Tycoon', 'Horror', 'Simulation', 'Roleplay'];
const CUSTOM_GAMES_KEY = 'superstudios_custom_experiences_v1';
const DISCORD_INVITE_URL = 'https://discord.gg/hTkgdeKJZ';

function hydrateProfileFromAccount(account: AuthAccountPayload): PlayerProfile {
  const p = account.progress;
  const baseUnlocked =
    Array.isArray(p.unlockedAvatarIds) && p.unlockedAvatarIds.length > 0
      ? p.unlockedAvatarIds.filter((id) => account.role === 'owner' || !isOwnerOnlyAvatarId(id))
      : [...DEFAULT_PROFILE.unlockedAvatarIds];
  if (account.role === 'owner') {
    for (const ownerAvatarId of OWNER_AVATAR_IDS) {
      if (!baseUnlocked.includes(ownerAvatarId)) {
        baseUnlocked.push(ownerAvatarId);
      }
    }
  }
  const equipped =
    account.role !== 'owner' && isOwnerOnlyAvatarId(p.equippedAvatarId)
      ? DEFAULT_PROFILE.equippedAvatarId
      : p.equippedAvatarId || DEFAULT_PROFILE.equippedAvatarId;

  const hydratedTags = Array.isArray(p.tags)
    ? p.tags.filter((t): t is string => typeof t === 'string')
    : [];
  if (account.role === 'owner' && !hydratedTags.includes('verified')) {
    hydratedTags.unshift('verified');
  }

  return {
    id: account.id,
    username: account.username,
    email: account.email,
    role: account.role,
    bio: typeof p.bio === 'string' ? p.bio : DEFAULT_PROFILE.bio,
    superbs: typeof p.superbs === 'number' ? p.superbs : DEFAULT_PROFILE.superbs,
    equippedAvatarId: equipped,
    unlockedAvatarIds: baseUnlocked,
    ownedPasses: Array.isArray(p.ownedPasses) ? p.ownedPasses : [],
    tags: hydratedTags,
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
    themeId: p.themeId ? normalizeThemeId(p.themeId) : loadSavedThemeId(),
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
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [profileSaveError, setProfileSaveError] = useState('');

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const isLoggedInRef = useRef(isLoggedIn);
  isLoggedInRef.current = isLoggedIn;

  const authTokenRef = useRef<string | null>(authToken);
  authTokenRef.current = authToken;

  const buildAuthHeaders = useCallback((withJson = true): Record<string, string> => {
    const headers: Record<string, string> = {'X-Requested-With': 'SuperStudios'};
    if (withJson) {
      headers['Content-Type'] = 'application/json';
    }
    if (authTokenRef.current) {
      headers.Authorization = `Bearer ${authTokenRef.current}`;
    }
    return headers;
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const [selectedGenre, setSelectedGenre] = useState<GameCategory>('All');
  const [activeGame, setActiveGame] = useState<StudioGame | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [avatarShopOpen, setAvatarShopOpen] = useState(false);
  const [superbsShopOpen, setSuperbsShopOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [friendsInitialQuery, setFriendsInitialQuery] = useState('');
  const [codesOpen, setCodesOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'themes' | 'chat'>('themes');
  const [reportOpen, setReportOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [reportMode, setReportMode] = useState<ReportMode>('bug');
  const [reportTargetUsername, setReportTargetUsername] = useState('');
  const [reportTargetUserId, setReportTargetUserId] = useState<string | null>(null);
  const [reportRoomId, setReportRoomId] = useState<string | null>(null);
  const [autoOpenGameChat, setAutoOpenGameChat] = useState<boolean>(() => {
    try {
      return localStorage.getItem('superstudios_auto_chat_v1') !== 'false';
    } catch {
      return true;
    }
  });
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(SFX_ENABLED_STORAGE_KEY);
      const enabled = saved !== 'false';
      soundFx.enabled = enabled;
      return enabled;
    } catch {
      return true;
    }
  });
  const [chatOpen, setChatOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('superstudios_auto_chat_v1') !== 'false';
    } catch {
      return true;
    }
  });
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [playingGame, setPlayingGame] = useState<StudioGame | null>(null);

  // Sync free SuperStudios theme CSS variables immediately
  useEffect(() => {
    applyStudioTheme(profile.themeId ?? loadSavedThemeId());
  }, [profile.themeId]);

  // Close search dropdown when clicking outside
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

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

  // Automatically restore active login session across reloads until user clicks Log Out
  useEffect(() => {
    fetchCommunityGames();
    let active = true;
    fetch('/api/account/me', {
      credentials: 'include',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {token?: string; account?: AuthAccountPayload} | null) => {
        if (active && data?.account) {
          setIsLoggedIn(true);
          if (data.token) setAuthToken(data.token);
          setProfile(hydrateProfileFromAccount(data.account));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [fetchCommunityGames]);

  useEffect(() => {
    if (isLoggedIn) return;
    try {
      localStorage.setItem(CUSTOM_GAMES_KEY, JSON.stringify(localCreatedGames));
    } catch {
      // Ignore storage errors
    }
  }, [isLoggedIn, localCreatedGames]);

  useEffect(() => {
    if (isLoggedIn) return;
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify({...profile, role: 'player'}));
    } catch {
      // Ignore storage errors
    }
  }, [isLoggedIn, profile]);

  useEffect(() => {
    if (!playingGame) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape') setPlayingGame(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playingGame]);

  // Listen for live owner Admin Panel gifts even when sitting on the home screen
  useEffect(() => {
    if (!isLoggedIn || playingGame) return;
    let disposed = false;
    let ws: WebSocket | null = null;
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${protocol}//${window.location.host}/ws/chat`);
      ws.onopen = () => {
        if (!disposed && authTokenRef.current) {
          ws?.send(JSON.stringify({type: 'chat:auth', token: authTokenRef.current}));
        }
      };
      ws.onmessage = (event) => {
        if (disposed) return;
        try {
          const data = JSON.parse(String(event.data)) as {
            type?: string;
            account?: AuthAccountPayload;
          };
          if (data.type === 'account:updated' && data.account) {
            setProfile(hydrateProfileFromAccount(data.account));
          }
        } catch {
          // Ignore malformed packets
        }
      };
    } catch {
      // Ignore connection errors when offline
    }
    return () => {
      disposed = true;
      ws?.close();
    };
  }, [authToken, isLoggedIn, playingGame]);

  useEffect(() => {
    if (!logoutConfirmOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        setLogoutConfirmOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [logoutConfirmOpen]);

  const syncProgressToServer = useCallback(
    async (nextProfile: PlayerProfile, nextUsername?: string): Promise<boolean> => {
      if (!isLoggedInRef.current) return true;
      try {
        const res = await fetch('/api/account/progress', {
          method: 'PUT',
          credentials: 'include',
          headers: buildAuthHeaders(true),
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
              themeId: nextProfile.themeId ?? 'midnight-blue',
            },
          }),
        });

        if (res.status === 401) {
          setIsLoggedIn(false);
          setProfileSaveError('Please log in to continue saving to your account.');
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
    const ownCreated = isLoggedIn
      ? profile.createdGames.map((g) => ({
          ...g,
          creatorName: g.creatorName || profile.username,
          creatorRole: g.creatorRole || profile.role,
          creatorTags: g.creatorTags || profile.tags,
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
  }, [
    isLoggedIn,
    communityGames,
    localCreatedGames,
    profile.createdGames,
    profile.role,
    profile.tags,
    profile.username,
  ]);

  const searchMatchesAllGenres = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return games;
    return games.filter((game) => {
      return (
        game.title.toLowerCase().includes(q) ||
        game.genre.toLowerCase().includes(q) ||
        game.tagline.toLowerCase().includes(q) ||
        game.description.toLowerCase().includes(q) ||
        game.status.toLowerCase().includes(q) ||
        (game.creatorName && game.creatorName.toLowerCase().includes(q)) ||
        game.mechanics.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [games, searchQuery]);

  const filteredGames = useMemo(() => {
    return searchMatchesAllGenres.filter(
      (game) => selectedGenre === 'All' || game.genre === selectedGenre
    );
  }, [searchMatchesAllGenres, selectedGenre]);

  const handleAuthSuccess = useCallback(
    (account: AuthAccountPayload, token?: string) => {
      setIsLoggedIn(true);
      if (token) setAuthToken(token);
      setProfileSaveError('');
      setProfile(hydrateProfileFromAccount(account));
      fetchCommunityGames();
    },
    [fetchCommunityGames]
  );

  const handleLogout = useCallback(async () => {
    setLogoutConfirmOpen(false);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(false),
      });
    } catch {
      // Clear local session state even if network fails
    }
    setIsLoggedIn(false);
    setAuthToken(null);
    setProfileSaveError('');
    setProfile(loadProfile());
    setProfileOpen(false);
  }, [buildAuthHeaders]);

  const handleCreateExperience = useCallback(
    (newGame: StudioGame, launchImmediately: boolean) => {
      const stampedGame: StudioGame = {
        ...newGame,
        creatorName: profileRef.current.username,
        creatorRole: isLoggedInRef.current ? profileRef.current.role : 'player',
        creatorTags: isLoggedInRef.current ? profileRef.current.tags : [],
      };

      if (isLoggedInRef.current) {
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
        tags: current.tags,
      };
      const usernameChanged =
        typeof patch.username === 'string' && patch.username !== current.username;

      if (isLoggedInRef.current && usernameChanged) {
        const ok = await syncProgressToServer(nextProfile, patch.username);
        return ok;
      }

      setProfile(nextProfile);
      if (isLoggedInRef.current) {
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
      if (isLoggedInRef.current) {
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
      if (isLoggedInRef.current) {
        void syncProgressToServer(nextProfile);
      }
    },
    [syncProgressToServer]
  );

  const handleUnlockAndEquipAvatar = useCallback(
    (avatar: AvatarItem) => {
      const prev = profileRef.current;
      if (avatar.ownerOnly && prev.role !== 'owner') return;
      let nextProfile: PlayerProfile;
      if (prev.unlockedAvatarIds.includes(avatar.id) || (avatar.ownerOnly && prev.role === 'owner')) {
        const nextUnlocked = prev.unlockedAvatarIds.includes(avatar.id)
          ? prev.unlockedAvatarIds
          : [...prev.unlockedAvatarIds, avatar.id];
        nextProfile = {...prev, unlockedAvatarIds: nextUnlocked, equippedAvatarId: avatar.id};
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
      if (isLoggedInRef.current) {
        void syncProgressToServer(nextProfile);
      }
    },
    [syncProgressToServer]
  );

  const handleEquipAvatar = useCallback(
    (avatarId: string) => {
      const target = AVATAR_CATALOG.find((a) => a.id === avatarId);
      if (target?.ownerOnly && profileRef.current.role !== 'owner') return;
      const nextProfile: PlayerProfile = {
        ...profileRef.current,
        equippedAvatarId: avatarId,
      };
      setProfile(nextProfile);
      if (isLoggedInRef.current) {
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
      if (isLoggedInRef.current) {
        void syncProgressToServer(nextProfile);
      }
    },
    [syncProgressToServer]
  );

  const handleBuyGamePass = useCallback(
    async (pass: GamePassItem): Promise<{ok: boolean; error?: string}> => {
      const prev = profileRef.current;
      if (prev.ownedPasses.includes(pass.id)) {
        return {ok: false, error: 'You already own this permanent Game Pass.'};
      }
      if (prev.superbs < pass.price) {
        return {
          ok: false,
          error: `You need ${pass.price.toLocaleString()} Superbs for ${pass.name}.`,
        };
      }

      if (!isLoggedInRef.current) {
        setProfile({
          ...prev,
          superbs: prev.superbs - pass.price,
          ownedPasses: [...prev.ownedPasses, pass.id],
        });
        return {ok: true};
      }

      try {
        const res = await fetch('/api/shop/purchase-pass', {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(true),
          body: JSON.stringify({passId: pass.id}),
        });
        const data = (await res.json()) as {error?: string; account?: AuthAccountPayload};
        if (res.status === 401) {
          setIsLoggedIn(false);
          return {ok: false, error: 'Please log in to complete this purchase.'};
        }
        if (!res.ok || !data.account) {
          return {ok: false, error: data.error || 'Could not purchase Game Pass.'};
        }
        setProfile(hydrateProfileFromAccount(data.account));
        return {ok: true};
      } catch {
        return {ok: false, error: 'Network error while purchasing Game Pass.'};
      }
    },
    []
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
        if (isLoggedInRef.current) {
          await syncProgressToServer(nextProfile);
        }
        return {ok: true};
      }

      if (!isLoggedInRef.current) {
        return {ok: false, error: 'Please log in to send friend requests to registered players.'};
      }

      try {
        const res = await fetch('/api/friends/request', {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(true),
          body: JSON.stringify({targetUserId: user.id}),
        });
        const data = (await res.json()) as {error?: string; account?: AuthAccountPayload};
        if (res.status === 401) {
          setIsLoggedIn(false);
          return {ok: false, error: 'Please log in to send friend requests.'};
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
      if (!isLoggedInRef.current) return;
      try {
        const res = await fetch('/api/friends/respond', {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(true),
          body: JSON.stringify({requesterId, action}),
        });
        if (res.status === 401) {
          setIsLoggedIn(false);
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
    if (!isLoggedInRef.current) return;
    try {
      const res = await fetch('/api/friends/cancel', {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({targetUserId}),
      });
      if (res.status === 401) {
        setIsLoggedIn(false);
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
      if (!isLoggedInRef.current || friendId.startsWith('usr-')) {
        const nextProfile: PlayerProfile = {
          ...profileRef.current,
          friends: profileRef.current.friends.filter((f) => f.id !== friendId),
        };
        setProfile(nextProfile);
        if (isLoggedInRef.current) {
          await syncProgressToServer(nextProfile);
        }
        return;
      }

      try {
        const res = await fetch(`/api/friends/${encodeURIComponent(friendId)}`, {
          method: 'DELETE',
          credentials: 'include',
          headers: buildAuthHeaders(false),
        });
        if (res.status === 401) {
          setIsLoggedIn(false);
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

  const handleLaunchGame = useCallback(
    (game: StudioGame) => {
      setChatOpen(autoOpenGameChat);
      setPlayingGame(game);
    },
    [autoOpenGameChat]
  );

  const handleSelectTheme = useCallback(
    (themeId: StudioThemeId) => {
      applyStudioTheme(themeId);
      const nextProfile: PlayerProfile = {
        ...profileRef.current,
        themeId,
      };
      setProfile(nextProfile);
      if (isLoggedInRef.current) {
        void syncProgressToServer(nextProfile);
      }
    },
    [syncProgressToServer]
  );

  const handleToggleSfx = useCallback(() => {
    setSfxEnabled((prev) => {
      const next = !prev;
      soundFx.enabled = next;
      try {
        localStorage.setItem(SFX_ENABLED_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleToggleAutoOpenGameChat = useCallback(() => {
    setAutoOpenGameChat((prev) => {
      const next = !prev;
      setChatOpen(next);
      try {
        localStorage.setItem('superstudios_auto_chat_v1', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleOpenReportPlayer = useCallback(
    (username = '', userId: string | null = null, roomId: string | null = null) => {
      setReportMode('player');
      setReportTargetUsername(username);
      setReportTargetUserId(userId);
      setReportRoomId(roomId);
      setReportOpen(true);
    },
    []
  );

  const handleOpenReportBug = useCallback(() => {
    setReportMode('bug');
    setReportTargetUsername('');
    setReportTargetUserId(null);
    setReportRoomId(null);
    setReportOpen(true);
  }, []);

  const jumpToGamesSection = useCallback(() => {
    setSearchFocused(false);
    const el = document.getElementById('games');
    if (el) {
      el.scrollIntoView({behavior: 'smooth', block: 'start'});
    }
  }, []);

  return (
    <div className="min-h-screen ss-shell text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b ss-header backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-2.5 sm:gap-3">
          <a
            href="#top"
            onClick={() => {
              setSearchQuery('');
              setSelectedGenre('All');
            }}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            SuperStudios
          </a>

          {/* Fixed Search Bar with Live Dropdown */}
          <div ref={searchBoxRef} className="relative flex-1 min-w-[170px] sm:min-w-[240px] max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              inputMode="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setSelectedGenre('All');
                  jumpToGamesSection();
                } else if (e.key === 'Escape') {
                  setSearchFocused(false);
                  (e.target as HTMLInputElement).blur();
                }
              }}
              placeholder="Search games or players..."
              aria-label="Search games or players"
              className="w-full pl-9 pr-8 py-2 rounded-lg border ss-surface-alt text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}

            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl border ss-surface shadow-2xl overflow-hidden z-50">
                <div className="px-3 py-2 border-b border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    {searchMatchesAllGenres.length} matching game
                    {searchMatchesAllGenres.length === 1 ? '' : 's'}
                  </span>
                  {selectedGenre !== 'All' && (
                    <button
                      type="button"
                      onClick={() => setSelectedGenre('All')}
                      className="text-blue-300 hover:text-white cursor-pointer"
                    >
                      Show all genres
                    </button>
                  )}
                </div>

                {searchMatchesAllGenres.length === 0 ? (
                  <p className="px-3.5 py-3 text-xs text-slate-400">
                    No games matched &ldquo;{searchQuery.trim()}&rdquo;.
                  </p>
                ) : (
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-800/60">
                    {searchMatchesAllGenres.slice(0, 5).map((game) => (
                      <div
                        key={game.id}
                        className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-800/40"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            setActiveGame(game);
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <p className="text-xs font-bold text-white truncate">{game.title}</p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {game.genre} · {game.tagline}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            handleLaunchGame(game);
                          }}
                          className="px-2.5 py-1 rounded-md ss-accent-btn text-[11px] font-semibold cursor-pointer shrink-0"
                        >
                          Play
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="px-3 py-2 border-t border-slate-800/80 bg-[#090d1b] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGenre('All');
                      jumpToGamesSection();
                    }}
                    className="text-[11px] font-semibold text-blue-300 hover:text-white cursor-pointer"
                  >
                    Scroll to Games ({searchMatchesAllGenres.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchFocused(false);
                      setFriendsInitialQuery(searchQuery.trim());
                      setFriendsOpen(true);
                    }}
                    className="text-[11px] font-semibold text-emerald-300 hover:text-white cursor-pointer"
                  >
                    Search players for &ldquo;{searchQuery.trim().slice(0, 16)}&rdquo;
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Nav Controls (kept compact so Search Bar never shrinks) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href="#games"
              onClick={() => {
                setSearchQuery('');
                setSelectedGenre('All');
              }}
              aria-label="Games"
              title="Games"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-medium text-slate-200 hover:text-white hover:bg-slate-800/60 transition-colors whitespace-nowrap shrink-0"
            >
              <Gamepad2 className="w-4 h-4 text-blue-400" aria-hidden="true" />
              <span className="hidden xl:inline">Games</span>
            </a>

            <button
              type="button"
              aria-label="Avatar Shop"
              title="Avatar Shop"
              onClick={() => setAvatarShopOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border ss-surface-alt hover:border-slate-500 text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span className="hidden xl:inline">Avatar</span>
            </button>

            <button
              type="button"
              aria-label="Superbs Shop"
              title="Superbs Shop"
              onClick={() => setSuperbsShopOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:border-amber-400 text-sm font-medium text-amber-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Store className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span className="hidden 2xl:inline">Superbs Shop</span>
            </button>

            <button
              type="button"
              aria-label="Codes"
              title="Redeem Codes"
              onClick={() => setCodesOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border ss-surface-alt hover:border-slate-500 text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Ticket className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              <span className="hidden 2xl:inline">Codes</span>
            </button>

            <button
              type="button"
              aria-label="Add Friends"
              title="Add Friends & Players"
              onClick={() => {
                setFriendsInitialQuery('');
                setFriendsOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border ss-surface-alt hover:border-slate-500 text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-blue-400" aria-hidden="true" />
              <span className="hidden 2xl:inline">Friends</span>
              {profile.incomingFriendRequests.length > 0 && (
                <span className="font-mono text-xs text-amber-300 tabular-nums">
                  ({profile.incomingFriendRequests.length})
                </span>
              )}
            </button>

            <button
              type="button"
              aria-label="Settings, Themes & Chat"
              title="Settings, Free Themes & Voice Chat"
              onClick={() => {
                setSettingsInitialTab('themes');
                setSettingsOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border ss-surface-alt hover:border-blue-400 text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-4 h-4 text-blue-300" aria-hidden="true" />
              <span className="hidden xl:inline">Settings</span>
            </button>

            {isLoggedIn && profile.role === 'owner' && (
              <button
                type="button"
                aria-label="Admin Panel"
                title="Owner Admin Panel"
                onClick={() => setAdminOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-amber-400/50 bg-amber-500/15 hover:border-amber-300 text-amber-200 hover:text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-amber-300" aria-hidden="true" />
                <span className="hidden xl:inline">Admin</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border ss-surface-alt hover:border-slate-500 text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <AvatarPortrait
                avatarId={profile.equippedAvatarId}
                size="sm"
                className="!w-6 !h-6 !rounded-md"
              />
              <span className="hidden md:inline max-w-[100px] truncate">
                {isLoggedIn ? profile.username : 'Profile'}
              </span>
              {profile.role === 'owner' && <OwnerTag compact />}
              {isLoggedIn && <PlayerTags tags={profile.tags} compact />}
            </button>

            {isLoggedIn ? (
              <button
                type="button"
                aria-label="Log Out"
                title="Log Out"
                onClick={() => setLogoutConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border ss-surface-alt hover:border-rose-500/60 text-slate-200 hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-400" aria-hidden="true" />
                <span className="hidden lg:inline">Log Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-blue-500/40 bg-blue-600/15 hover:bg-blue-600/25 text-blue-200 hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>Log In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg ss-accent-btn text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Create</span>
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
            <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
              <span>{isLoggedIn ? 'Logged in as' : 'Playing as'}</span>
              <strong className="text-white font-semibold">{profile.username}</strong>
              {profile.role === 'owner' && <OwnerTag compact />}
              <PlayerTags tags={profile.tags} compact />
              <PassBadges ownedPasses={profile.ownedPasses} compact />
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setSuperbsShopOpen(true)}
              className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-mono tabular-nums cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5" aria-hidden="true" />
              {profile.superbs.toLocaleString()} Superbs
            </button>
            <span aria-hidden="true">·</span>
            {isLoggedIn ? (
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
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg ss-accent-btn text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Make an Experience</span>
            </button>

            <button
              type="button"
              onClick={() => setAvatarShopOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border ss-surface-alt hover:border-slate-500 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span>Avatar</span>
            </button>

            <button
              type="button"
              onClick={() => setSuperbsShopOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-amber-500/45 hover:border-amber-400 bg-amber-500/10 text-amber-100 hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Store className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span>Superbs Shop</span>
            </button>

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border ss-surface-alt hover:border-slate-500 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="w-4 h-4 text-blue-400" aria-hidden="true" />
              <span>Profile</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFriendsInitialQuery('');
                setFriendsOpen(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border ss-surface-alt hover:border-slate-500 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border ss-surface-alt hover:border-slate-500 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Ticket className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              <span>Codes</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSettingsInitialTab('themes');
                setSettingsOpen(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border ss-surface-alt hover:border-blue-400 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-4 h-4 text-blue-300" aria-hidden="true" />
              <span>Settings &amp; Themes</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSettingsInitialTab('chat');
                setSettingsOpen(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-emerald-500/45 hover:border-emerald-400 bg-emerald-500/10 text-emerald-100 hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Headphones className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              <span>Chat &amp; Voice</span>
            </button>

            <button
              type="button"
              onClick={handleOpenReportBug}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-amber-500/40 hover:border-amber-400 bg-amber-500/10 text-amber-100 hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bug className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span>Report Bug</span>
            </button>

            <button
              type="button"
              onClick={() => setCreditsOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-indigo-500/45 hover:border-indigo-400 bg-indigo-500/10 text-indigo-100 hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Award className="w-4 h-4 text-indigo-300" aria-hidden="true" />
              <span>Credits</span>
            </button>

            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#5865F2]/60 hover:border-[#7289da] bg-[#5865F2]/20 hover:bg-[#5865F2]/30 text-indigo-100 hover:text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="w-4 h-4 text-white"
                aria-hidden="true"
              >
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
              </svg>
              <span>Join our Discord server!</span>
            </a>

            {isLoggedIn && profile.role === 'owner' && (
              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-amber-400/55 hover:border-amber-300 bg-amber-500/15 text-amber-100 hover:text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-amber-300" aria-hidden="true" />
                <span>Admin Panel</span>
              </button>
            )}

            {isLoggedIn ? (
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border ss-surface-alt hover:border-rose-500/60 text-slate-100 hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-400" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            ) : (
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
        <section id="games" className="pt-10 scroll-mt-20">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-2.5">
              <Gamepad2 className="w-5 h-5 text-blue-400" aria-hidden="true" />
              <h2 className="font-display text-2xl font-bold text-white">Games</h2>
            </div>

            <div
              role="tablist"
              aria-label="Filter games by genre"
              className="flex flex-wrap items-center gap-1 p-1 rounded-lg ss-surface-alt border self-start sm:self-auto"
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
                      ? 'ss-accent-btn text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>
          </div>

          {searchQuery.trim() && (
            <div className="mb-5 px-4 py-2.5 rounded-lg border ss-surface-alt flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-200">
                Showing <strong className="text-white">{filteredGames.length}</strong> game
                {filteredGames.length === 1 ? '' : 's'} matching &ldquo;{searchQuery.trim()}&rdquo;
                {selectedGenre !== 'All' ? ` in ${selectedGenre}` : ''}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedGenre('All');
                }}
                className="text-blue-300 hover:text-white font-semibold cursor-pointer"
              >
                Clear Search
              </button>
            </div>
          )}

          {filteredGames.length === 0 ? (
            <div className="rounded-xl border ss-surface p-10 text-center">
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
                    className="flex flex-col justify-between rounded-xl border ss-surface overflow-hidden hover:border-slate-600 transition-colors"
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
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                            <span>by {game.creatorName}</span>
                            {game.creatorRole === 'owner' && <OwnerTag compact />}
                            <PlayerTags tags={game.creatorTags} compact />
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
                        onClick={() => handleLaunchGame(game)}
                        className="px-4 py-2 rounded-lg ss-accent-btn text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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

        {/* Home Support, Feedback & Safety Bar */}
        <section
          aria-label="Feedback and Safety"
          className="mt-12 rounded-xl border ss-surface p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Community Support &amp; Feedback
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-300">
              Spotted a bug on SuperStudios, need to report a player, or want to customize your free theme and join voice chat?
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenReportBug}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-amber-500/45 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-100 cursor-pointer"
            >
              <Bug className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span>Report Bug</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenReportPlayer('', null, 'home')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-rose-500/45 bg-rose-500/15 hover:bg-rose-500/25 text-xs font-semibold text-rose-100 cursor-pointer"
            >
              <Flag className="w-4 h-4 text-rose-400" aria-hidden="true" />
              <span>Report Player</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSettingsInitialTab('chat');
                setSettingsOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-100 cursor-pointer"
            >
              <Headphones className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              <span>Open Chat &amp; Voice</span>
            </button>
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#5865F2]/60 bg-[#5865F2]/20 hover:bg-[#5865F2]/30 text-xs font-semibold text-indigo-100 hover:text-white cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="w-4 h-4 text-white"
                aria-hidden="true"
              >
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
              </svg>
              <span>Join our Discord server!</span>
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t ss-footer py-7">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <SuperStudiosLogo className="h-8 w-auto" alt="SuperStudios" />
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => {
                setSettingsInitialTab('themes');
                setSettingsOpen(true);
              }}
              className="hover:text-white cursor-pointer"
            >
              Settings &amp; Themes
            </button>
            <button
              type="button"
              onClick={handleOpenReportBug}
              className="hover:text-amber-300 cursor-pointer"
            >
              Report Bug
            </button>
            <button
              type="button"
              onClick={() => handleOpenReportPlayer('', null, 'footer')}
              className="hover:text-rose-300 cursor-pointer"
            >
              Report Player
            </button>
            <button
              type="button"
              onClick={() => setCreditsOpen(true)}
              className="hover:text-indigo-300 cursor-pointer"
            >
              Credits
            </button>
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#8ea1e1] cursor-pointer"
            >
              Join our Discord server!
            </a>
            <span className="text-slate-500">© 2026 SuperStudios</span>
          </div>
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

      <SuperbsShopModal
        open={superbsShopOpen}
        onClose={() => setSuperbsShopOpen(false)}
        profile={profile}
        isLoggedIn={isLoggedIn}
        onBuyPass={handleBuyGamePass}
        onOpenAvatarShop={() => setAvatarShopOpen(true)}
        onOpenCodes={() => setCodesOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        profile={profile}
        games={games}
        isLoggedIn={isLoggedIn}
        authToken={authToken}
        saveError={profileSaveError}
        onUpdateProfile={handleUpdateProfile}
        onAccountUpdated={(account) => setProfile(hydrateProfileFromAccount(account))}
        onRemoveFriend={handleRemoveFriend}
        onOpenAvatarShop={() => setAvatarShopOpen(true)}
        onOpenSuperbsShop={() => setSuperbsShopOpen(true)}
        onOpenFriends={() => setFriendsOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={() => setLogoutConfirmOpen(true)}
      />

      <FriendsModal
        open={friendsOpen}
        onClose={() => setFriendsOpen(false)}
        profile={profile}
        games={games}
        isLoggedIn={isLoggedIn}
        initialQuery={friendsInitialQuery}
        onSendFriendRequest={handleSendFriendRequest}
        onRespondFriendRequest={handleRespondFriendRequest}
        onCancelFriendRequest={handleCancelFriendRequest}
        onRemoveFriend={handleRemoveFriend}
        onOpenAuth={() => setAuthOpen(true)}
        onPlayGame={(game) => handleLaunchGame(game)}
        onReportPlayer={(user) => handleOpenReportPlayer(user.username, user.id, 'friends-directory')}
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
          if (activeGame) handleLaunchGame(activeGame);
        }}
        onJoinPlaytest={() => setCreateOpen(true)}
      />

      <SettingsModal
        open={settingsOpen}
        initialTab={settingsInitialTab}
        onClose={() => setSettingsOpen(false)}
        currentThemeId={profile.themeId ?? loadSavedThemeId()}
        onSelectTheme={handleSelectTheme}
        sfxEnabled={sfxEnabled}
        onToggleSfx={handleToggleSfx}
        autoOpenGameChat={autoOpenGameChat}
        onToggleAutoOpenGameChat={handleToggleAutoOpenGameChat}
        playerUsername={profile.username}
        isOwner={isLoggedIn && profile.role === 'owner'}
        authToken={authToken}
        onAccountUpdated={(account) => setProfile(hydrateProfileFromAccount(account))}
        onOpenReportPlayer={(username, userId, rId) =>
          handleOpenReportPlayer(username, userId ?? null, rId ?? null)
        }
        onOpenReportBug={handleOpenReportBug}
      />

      <ReportModal
        open={reportOpen}
        mode={reportMode}
        onClose={() => setReportOpen(false)}
        authToken={authToken}
        initialTargetUsername={reportTargetUsername}
        initialTargetUserId={reportTargetUserId}
        roomId={reportRoomId}
        pageContext={playingGame ? `Game: ${playingGame.title}` : 'Home Page'}
      />

      <CreditsModal open={creditsOpen} onClose={() => setCreditsOpen(false)} />

      {isLoggedIn && profile.role === 'owner' && (
        <AdminPanelModal
          open={adminOpen}
          onClose={() => setAdminOpen(false)}
          profile={profile}
          authToken={authToken}
          onOwnerAccountUpdated={(account) => setProfile(hydrateProfileFromAccount(account))}
        />
      )}

      {playingGame && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Play ${playingGame.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04060e]/85 backdrop-blur-sm"
          onClick={handleGoHome}
        >
          <div
            className={`w-full ${chatOpen ? 'max-w-7xl' : 'max-w-5xl'} max-h-[92vh] overflow-y-auto`}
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
                  onClick={() => setChatOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    chatOpen
                      ? 'border-blue-500/60 bg-blue-600/20 text-blue-100 hover:bg-blue-600/30'
                      : 'border-slate-700 bg-[#0d1224] text-slate-200 hover:border-blue-500 hover:text-white'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                  <span>{chatOpen ? 'Hide Chat' : 'Game Chat'}</span>
                </button>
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

            <div className={chatOpen ? 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start' : ''}>
              <div className={chatOpen ? 'lg:col-span-8 min-w-0' : ''}>
                <CustomExperiencePlayer
                  game={playingGame}
                  playerUsername={profile.username}
                  playerAvatarId={profile.equippedAvatarId}
                  playerRole={profile.role}
                  playerTags={profile.tags}
                  ownedPasses={profile.ownedPasses}
                  shootoutCash={profile.shootoutCash}
                  shootoutOwnedWeapons={profile.shootoutOwnedWeapons}
                  shootoutEquippedWeapon={profile.shootoutEquippedWeapon}
                  onSaveShootoutState={handleSaveShootoutState}
                  onEarnSuperbs={handleEarnSuperbs}
                />
              </div>

              {chatOpen && (
                <div className="lg:col-span-4 min-w-0">
                  <GameChatPanel
                    roomId={playingGame.id}
                    roomTitle={playingGame.title}
                    playerUsername={profile.username}
                    isOwner={isLoggedIn && profile.role === 'owner'}
                    authToken={authToken}
                    onAccountUpdated={(account) =>
                      setProfile(hydrateProfileFromAccount(account))
                    }
                    onReportPlayer={(username, userId, rId) =>
                      handleOpenReportPlayer(username, userId ?? null, rId ?? playingGame.id)
                    }
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {logoutConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#04060e]/85 backdrop-blur-sm"
          onClick={() => setLogoutConfirmOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-800 bg-[#0d1224] p-6 text-slate-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg border border-rose-500/35 bg-rose-500/15 flex items-center justify-center shrink-0">
                  <LogOut className="w-4 h-4 text-rose-400" aria-hidden="true" />
                </div>
                <h2 id="logout-confirm-title" className="font-display text-lg font-bold text-white">
                  Are you sure?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                aria-label="Cancel log out"
                className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Are you sure you want to log out of <strong className="text-white">{profile.username}</strong>? You can log back in anytime with your username or email and password.
            </p>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-700 hover:border-slate-500 bg-[#090d1b] text-slate-200 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Yes, Log Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
