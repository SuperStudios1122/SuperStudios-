import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Flag,
  Gamepad2,
  Heart,
  LogIn,
  Search,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {StudioGame} from '../data/games';
import {
  COMMUNITY_DIRECTORY,
  getAvatarById,
  type DirectoryUser,
  type PlayerProfile,
} from '../data/playerProfile';
import {AvatarPortrait} from './AvatarPortrait';
import {OwnerTag} from './OwnerTag';
import {PassBadges} from './PassBadges';
import {PlayerTags} from './PlayerTags';

interface FriendsModalProps {
  open: boolean;
  onClose: () => void;
  profile: PlayerProfile;
  games: StudioGame[];
  isLoggedIn: boolean;
  initialQuery?: string;
  onSendFriendRequest: (user: DirectoryUser) => Promise<{ok: boolean; error?: string}>;
  onRespondFriendRequest: (requesterId: string, action: 'accept' | 'decline') => Promise<void>;
  onCancelFriendRequest: (targetUserId: string) => Promise<void>;
  onRemoveFriend: (friendId: string) => Promise<void>;
  onOpenAuth: () => void;
  onPlayGame?: (game: StudioGame) => void;
  onReportPlayer?: (user: DirectoryUser) => void;
}

export function FriendsModal({
  open,
  onClose,
  profile,
  games,
  isLoggedIn,
  initialQuery = '',
  onSendFriendRequest,
  onRespondFriendRequest,
  onCancelFriendRequest,
  onRemoveFriend,
  onOpenAuth,
  onPlayGame,
  onReportPlayer,
}: FriendsModalProps) {
  const [query, setQuery] = useState(initialQuery);
  const [serverUsers, setServerUsers] = useState<DirectoryUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<DirectoryUser | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setActionError('');
    setSelectedUser(null);
    if (initialQuery) {
      setQuery(initialQuery);
    }
    setTimeout(() => searchInputRef.current?.focus(), 60);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedUser) {
          setSelectedUser(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [initialQuery, open, onClose, selectedUser]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const controller = new AbortController();
    setSearching(true);
    fetch(`/api/users/search?q=${encodeURIComponent(query.trim())}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {users?: DirectoryUser[]} | null) => {
        if (active && data?.users) {
          setServerUsers(data.users);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSearching(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [open, query]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const combined = [...serverUsers, ...COMMUNITY_DIRECTORY];
    const deduped: DirectoryUser[] = [];
    const seen = new Set<string>();

    for (const u of combined) {
      if (profile.id && u.id === profile.id) continue;
      const key = u.username.toLowerCase();
      if (key === profile.username.toLowerCase()) continue;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!q || key.includes(q)) {
        deduped.push(u);
      }
    }
    return deduped;
  }, [profile.id, profile.username, query, serverUsers]);

  if (!open) return null;

  const inspectProfile = async (user: DirectoryUser) => {
    setActionError('');
    setSelectedUser(user);
    if (user.isNpc) return;
    setLoadingProfile(true);
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(user.id)}/profile`);
      if (res.ok) {
        const data = (await res.json()) as {user?: DirectoryUser};
        if (data.user) {
          setSelectedUser(data.user);
        }
      }
    } catch {
      // Keep summary data if offline
    } finally {
      setLoadingProfile(false);
    }
  };

  const getRelation = (user: DirectoryUser) => {
    const isFriend = profile.friends.some(
      (f) => f.id === user.id || f.username.toLowerCase() === user.username.toLowerCase()
    );
    if (isFriend) return 'friend' as const;

    const hasIncoming = profile.incomingFriendRequests.some(
      (r) => r.id === user.id || r.username.toLowerCase() === user.username.toLowerCase()
    );
    if (hasIncoming) return 'incoming' as const;

    const hasOutgoing = profile.outgoingFriendRequests.some(
      (r) => r.id === user.id || r.username.toLowerCase() === user.username.toLowerCase()
    );
    if (hasOutgoing) return 'outgoing' as const;

    return 'none' as const;
  };

  const handleSendRequest = async (user: DirectoryUser) => {
    setActionError('');
    if (!isLoggedIn && !user.isNpc) {
      setActionError('Log in or create an account to send friend requests to registered players.');
      return;
    }
    setBusyId(user.id);
    const result = await onSendFriendRequest(user);
    setBusyId(null);
    if (!result.ok && result.error) {
      setActionError(result.error);
    }
  };

  const renderFriendButton = (user: DirectoryUser, fullWidth = false) => {
    const rel = getRelation(user);
    const isBusy = busyId === user.id;

    if (rel === 'friend') {
      return (
        <div className={`flex items-center gap-2 ${fullWidth ? 'w-full' : ''}`}>
          <span className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-semibold">
            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Friends</span>
          </span>
          {fullWidth && (
            <button
              type="button"
              disabled={isBusy}
              onClick={async () => {
                setBusyId(user.id);
                await onRemoveFriend(user.id);
                setBusyId(null);
              }}
              className="px-3 py-2 rounded-lg border border-slate-700 hover:border-rose-500/60 text-xs text-slate-300 hover:text-rose-300 cursor-pointer"
            >
              Remove Friend
            </button>
          )}
        </div>
      );
    }

    if (rel === 'outgoing') {
      return (
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold">
            <Clock className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>Request Sent</span>
          </span>
          <button
            type="button"
            disabled={isBusy}
            onClick={async () => {
              setBusyId(user.id);
              await onCancelFriendRequest(user.id);
              setBusyId(null);
            }}
            className="px-2.5 py-2 rounded-lg border border-slate-700 hover:border-rose-500/60 text-xs text-slate-400 hover:text-rose-300 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      );
    }

    if (rel === 'incoming') {
      return (
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={async () => {
              setBusyId(user.id);
              await onRespondFriendRequest(user.id, 'accept');
              setBusyId(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Accept Request</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={async () => {
              setBusyId(user.id);
              await onRespondFriendRequest(user.id, 'decline');
              setBusyId(null);
            }}
            className="px-3 py-2 rounded-lg border border-slate-700 hover:border-rose-500/60 text-xs text-slate-300 hover:text-rose-300 cursor-pointer"
          >
            Decline
          </button>
        </div>
      );
    }

    return (
      <button
        type="button"
        disabled={isBusy}
        onClick={() => handleSendRequest(user)}
        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          fullWidth ? 'w-full sm:w-auto' : ''
        }`}
      >
        <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{isBusy ? 'Sending...' : 'Send Friend Request'}</span>
      </button>
    );
  };

  const resolvedFavGames = selectedUser
    ? (selectedUser.favoriteGameIds ?? [])
        .map((id) => games.find((g) => g.id === id))
        .filter((g): g is StudioGame => Boolean(g))
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="friends-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04060e]/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-xl border border-slate-800 bg-[#0d1224] text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800/90 bg-[#0a0f1f] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {selectedUser ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedUser(null);
                  setActionError('');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900/70 hover:text-white text-xs text-slate-300 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to Search</span>
              </button>
            ) : (
              <Users className="w-5 h-5 text-blue-400" aria-hidden="true" />
            )}
            <h2 id="friends-modal-title" className="font-display text-xl font-bold text-white">
              {selectedUser ? `${selectedUser.username}'s Profile` : 'Add Friends & Players'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close friends modal"
            className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {!isLoggedIn && (
            <div className="p-3.5 rounded-xl border border-blue-500/35 bg-blue-600/10 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-200">
                Log in to send and receive real friend requests with other SuperStudios players.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log In</span>
              </button>
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300 flex items-center justify-between gap-3"
            >
              <span>{actionError}</span>
              {!isLoggedIn && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="underline font-semibold text-white cursor-pointer shrink-0"
                >
                  Log In Now
                </button>
              )}
            </div>
          )}

          {/* INSPECTED PLAYER PROFILE VIEW */}
          {selectedUser ? (
            <div className="space-y-6">
              <div className="p-5 rounded-xl border border-slate-800 bg-[#090d1b] flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="flex items-center gap-4 min-w-0">
                  <AvatarPortrait avatarId={selectedUser.avatarId} size="xl" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-2xl font-bold text-white truncate">
                        {selectedUser.username}
                      </h3>
                      {selectedUser.role === 'owner' && <OwnerTag />}
                      <PlayerTags tags={selectedUser.tags} />
                      <PassBadges ownedPasses={selectedUser.ownedPasses} />
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Avatar: {getAvatarById(selectedUser.avatarId).name}
                      {typeof selectedUser.friendsCount === 'number'
                        ? ` · ${selectedUser.friendsCount} Friends`
                        : ''}
                    </p>
                    <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                      {selectedUser.bio || 'Playing games on SuperStudios.'}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 flex flex-wrap items-center gap-2">
                  {renderFriendButton(selectedUser, true)}
                  {onReportPlayer && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onReportPlayer(selectedUser);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-200 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                      <span>Report</span>
                    </button>
                  )}
                </div>
              </div>

              {loadingProfile ? (
                <p className="text-xs text-slate-400">Loading player details...</p>
              ) : (
                <>
                  {/* Favourite Games */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Heart className="w-4 h-4 text-rose-400" aria-hidden="true" />
                      <h4 className="font-display text-sm font-bold text-white">
                        Favourite Games
                      </h4>
                    </div>
                    {resolvedFavGames.length === 0 ? (
                      <p className="text-xs text-slate-400">No favourite games selected yet.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {resolvedFavGames.map((g) => (
                          <div
                            key={g.id}
                            className="p-3 rounded-lg border border-slate-800 bg-[#10162c] flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-white truncate">{g.title}</p>
                              <p className="text-xs text-slate-400">{g.genre}</p>
                            </div>
                            {onPlayGame && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onPlayGame(g);
                                }}
                                className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer shrink-0"
                              >
                                Play
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Created Experiences */}
                  {selectedUser.createdGames && selectedUser.createdGames.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <Gamepad2 className="w-4 h-4 text-blue-400" aria-hidden="true" />
                        <h4 className="font-display text-sm font-bold text-white">
                          Created Experiences ({selectedUser.createdGames.length})
                        </h4>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {selectedUser.createdGames.map((g) => (
                          <div
                            key={g.id}
                            className="p-3 rounded-lg border border-slate-800 bg-[#10162c] flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-white truncate">{g.title}</p>
                              <p className="text-xs text-slate-400">{g.genre}</p>
                            </div>
                            {onPlayGame && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onPlayGame(g);
                                }}
                                className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer shrink-0"
                              >
                                Play
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <>
              {/* SEARCH BAR */}
              <div>
                <label htmlFor="friends-search-input" className="block text-xs font-semibold text-slate-300 mb-2">
                  Search Users by Username
                </label>
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="friends-search-input"
                    ref={searchInputRef}
                    type="text"
                    inputMode="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Type a player's username to check their profile..."
                    className="w-full pl-10 pr-9 py-2.5 rounded-lg border border-slate-700 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Clear player search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* INCOMING FRIEND REQUESTS */}
              {profile.incomingFriendRequests.length > 0 && (
                <div className="p-4 rounded-xl border border-blue-500/35 bg-blue-600/10 space-y-3">
                  <h3 className="font-display text-sm font-bold text-white">
                    Incoming Friend Requests ({profile.incomingFriendRequests.length})
                  </h3>
                  <div className="space-y-2">
                    {profile.incomingFriendRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-3 rounded-lg border border-slate-800 bg-[#0d1224] flex flex-wrap items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            inspectProfile({
                              id: req.id,
                              username: req.username,
                              avatarId: req.avatarId,
                              bio: req.bio,
                              favoriteGenre: 'Simulation',
                              role: req.role,
                              tags: req.tags,
                            })
                          }
                          className="flex items-center gap-3 text-left min-w-0 cursor-pointer group"
                        >
                          <AvatarPortrait avatarId={req.avatarId} size="sm" />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-white group-hover:text-blue-300 truncate">
                                {req.username}
                              </span>
                              {req.role === 'owner' && <OwnerTag compact />}
                              <PlayerTags tags={req.tags} compact />
                            </div>
                            <p className="text-xs text-slate-400 truncate">Click to check profile</p>
                          </div>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onRespondFriendRequest(req.id, 'accept')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Accept</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRespondFriendRequest(req.id, 'decline')}
                            className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-rose-500/60 text-xs text-slate-300 hover:text-rose-300 cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SEARCH RESULTS */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="font-display text-sm font-bold text-white">
                    {query.trim() ? 'Matching Players' : 'Players Directory'}
                  </h3>
                  {searching && <span className="text-xs text-slate-400">Searching...</span>}
                </div>

                {searchResults.length === 0 ? (
                  <div className="p-6 rounded-xl border border-slate-800 bg-[#090d1b] text-center text-xs text-slate-400">
                    No players found matching &ldquo;{query.trim()}&rdquo;.
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                    {searchResults.map((user) => (
                      <div
                        key={user.id}
                        className="p-3 rounded-xl border border-slate-800/90 bg-[#10162c] flex flex-wrap items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => inspectProfile(user)}
                          className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer group"
                        >
                          <AvatarPortrait avatarId={user.avatarId} size="sm" />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-white group-hover:text-blue-300 truncate">
                                {user.username}
                              </span>
                              {user.role === 'owner' && <OwnerTag compact />}
                              <PlayerTags tags={user.tags} compact />
                              <PassBadges ownedPasses={user.ownedPasses} compact />
                            </div>
                            <p className="text-xs text-slate-400 truncate">
                              {user.bio || 'SuperStudios player'}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => inspectProfile(user)}
                            className="px-3 py-2 rounded-lg border border-slate-700 hover:border-blue-500 text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
                          >
                            Check Profile
                          </button>
                          {onReportPlayer && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onReportPlayer(user);
                              }}
                              aria-label={`Report ${user.username}`}
                              title={`Report ${user.username}`}
                              className="p-2 rounded-lg border border-slate-700 hover:border-rose-500/60 text-slate-400 hover:text-rose-300 cursor-pointer"
                            >
                              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                          {renderFriendButton(user)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* OUTGOING REQUESTS & CURRENT FRIENDS */}
              {(profile.outgoingFriendRequests.length > 0 || profile.friends.length > 0) && (
                <div className="pt-4 border-t border-slate-800/80 space-y-4">
                  {profile.outgoingFriendRequests.length > 0 && (
                    <div>
                      <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                        Sent Friend Requests ({profile.outgoingFriendRequests.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {profile.outgoingFriendRequests.map((req) => (
                          <div
                            key={req.id}
                            className="p-2.5 rounded-lg border border-slate-800 bg-[#090d1b] flex items-center justify-between gap-2"
                          >
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <AvatarPortrait avatarId={req.avatarId} size="sm" />
                              <span className="text-xs font-semibold text-white truncate">
                                {req.username}
                              </span>
                              {req.role === 'owner' && <OwnerTag compact />}
                              <PlayerTags tags={req.tags} compact />
                            </div>
                            <button
                              type="button"
                              onClick={() => onCancelFriendRequest(req.id)}
                              className="text-xs text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                            >
                              Cancel
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {profile.friends.length > 0 && (
                    <div>
                      <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                        Your Friends ({profile.friends.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {profile.friends.map((friend) => (
                          <div
                            key={friend.id}
                            className="p-3 rounded-xl border border-slate-800 bg-[#090d1b] flex items-center justify-between gap-2"
                          >
                            <button
                              type="button"
                              onClick={() => inspectProfile(friend)}
                              className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer group"
                            >
                              <AvatarPortrait avatarId={friend.avatarId} size="sm" />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-semibold text-white group-hover:text-blue-300 truncate">
                                    {friend.username}
                                  </span>
                                  {friend.role === 'owner' && <OwnerTag compact />}
                                  <PlayerTags tags={friend.tags} compact />
                                </div>
                                <p className="text-[11px] text-slate-400 truncate">View profile</p>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveFriend(friend.id)}
                              className="text-xs text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
