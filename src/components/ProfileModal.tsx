import {useEffect, useState} from 'react';
import {Coins, Eye, EyeOff, Heart, Lock, LogIn, LogOut, Mail, Sparkles, Store, UserPlus, Users, X} from 'lucide-react';
import type {StudioGame} from '../data/games';
import {
  getAvatarById,
  type PlayerProfile,
} from '../data/playerProfile';
import type {AuthAccountPayload} from './AuthModal';
import {AvatarPortrait} from './AvatarPortrait';
import {OwnerTag} from './OwnerTag';
import {PassBadges} from './PassBadges';
import {PlayerTags} from './PlayerTags';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  profile: PlayerProfile;
  games: StudioGame[];
  isLoggedIn: boolean;
  authToken?: string | null;
  saveError?: string;
  onUpdateProfile: (patch: Partial<PlayerProfile>) => Promise<boolean> | void;
  onAccountUpdated?: (account: AuthAccountPayload) => void;
  onRemoveFriend: (friendId: string) => Promise<void>;
  onOpenAvatarShop: () => void;
  onOpenSuperbsShop: () => void;
  onOpenFriends: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function ProfileModal({
  open,
  onClose,
  profile,
  games,
  isLoggedIn,
  authToken,
  saveError,
  onUpdateProfile,
  onAccountUpdated,
  onRemoveFriend,
  onOpenAvatarShop,
  onOpenSuperbsShop,
  onOpenFriends,
  onOpenAuth,
  onLogout,
}: ProfileModalProps) {
  const [usernameInput, setUsernameInput] = useState(profile.username);
  const [bioInput, setBioInput] = useState(profile.bio);
  const [savedNotice, setSavedNotice] = useState(false);

  const [recoveryEmailInput, setRecoveryEmailInput] = useState(profile.email || '');
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [emailSuccess, setEmailSuccess] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  useEffect(() => {
    if (open) {
      setUsernameInput(profile.username);
      setBioInput(profile.bio);
      setRecoveryEmailInput(profile.email || '');
      setEmailError('');
      setEmailSuccess('');
      setSavedNotice(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrentPw(false);
      setShowNewPw(false);
      setPwError('');
      setPwSuccess('');
    }
  }, [open, profile.username, profile.bio, profile.email]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const equippedAvatar = getAvatarById(profile.equippedAvatarId);

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = usernameInput.trim() || profile.username;
    const ok = await onUpdateProfile({
      username: cleanName,
      bio: bioInput.trim(),
    });
    if (ok !== false) {
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    }
  };

  const toggleFavoriteGame = (gameId: string) => {
    const exists = profile.favoriteGameIds.includes(gameId);
    const next = exists
      ? profile.favoriteGameIds.filter((id) => id !== gameId)
      : [...profile.favoriteGameIds, gameId];
    onUpdateProfile({favoriteGameIds: next});
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    if (!currentPassword || !newPassword) {
      setPwError('Enter your current password and new password.');
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 100) {
      setPwError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }

    setPwLoading(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SuperStudios',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/account/password', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({currentPassword, newPassword}),
      });
      const data = (await res.json()) as {error?: string; ok?: boolean};
      if (!res.ok || !data.ok) {
        setPwError(data.error || 'Could not update password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrentPw(false);
      setShowNewPw(false);
      setPwSuccess('Password updated successfully!');
    } catch {
      setPwError('Network error while updating password.');
    } finally {
      setPwLoading(false);
    }
  };

  const handleSaveRecoveryEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError('');
    setEmailSuccess('');
    const nextEmail = recoveryEmailInput.trim().toLowerCase();
    if (!nextEmail) {
      setEmailError('Enter an email address for password recovery.');
      return;
    }

    setEmailLoading(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SuperStudios',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/account/email', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({email: nextEmail}),
      });
      const data = (await res.json()) as {error?: string; account?: AuthAccountPayload};
      if (!res.ok || !data.account) {
        setEmailError(data.error || 'Could not update recovery email.');
        return;
      }
      onAccountUpdated?.(data.account);
      setEmailSuccess('Recovery email saved!');
    } catch {
      setEmailError('Network error while saving recovery email.');
    } finally {
      setEmailLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04060e]/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-xl border border-slate-800 bg-[#0d1224] text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800/90 bg-[#0a0f1f] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Users className="w-5 h-5 text-blue-400" aria-hidden="true" />
            <h2 id="profile-modal-title" className="font-display text-xl font-bold text-white">
              Player Profile
            </h2>
            {profile.role === 'owner' && <OwnerTag />}
            <PlayerTags tags={profile.tags} />
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10">
              <Coins className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span className="font-mono text-xs font-semibold text-amber-200 tabular-nums">
                {profile.superbs.toLocaleString()} Superbs
              </span>
            </div>

            {isLoggedIn ? (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-rose-500/60 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log In / Save</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile"
              className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-7">
          {!isLoggedIn && (
            <div className="p-4 rounded-xl border border-blue-500/35 bg-blue-600/10 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-200">
                Create an account with a password or log in to save your Superbs, avatars, weapons, and games to your account.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                Log In / Sign Up
              </button>
            </div>
          )}

          {/* Identity & Bio Form */}
          <form onSubmit={handleSaveDetails} className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-4 flex flex-col items-center text-center p-5 rounded-xl border border-slate-800 bg-[#090d1b]">
              <AvatarPortrait avatarId={equippedAvatar.id} size="xl" />
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                <p className="font-display text-base font-bold text-white">
                  {profile.username}
                </p>
                {profile.role === 'owner' && <OwnerTag compact />}
                <PlayerTags tags={profile.tags} compact />
                <PassBadges ownedPasses={profile.ownedPasses} compact />
              </div>
              <p className="mt-0.5 text-xs text-slate-400">{equippedAvatar.name}</p>
              <div className="mt-4 w-full space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAvatarShop();
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 hover:border-blue-500 text-slate-200 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                  <span>Change Avatar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSuperbsShop();
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:border-amber-400 text-amber-200 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Store className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  <span>Superbs Shop</span>
                </button>
              </div>
            </div>

            <div className="md:col-span-8 space-y-4">
              <div>
                <label htmlFor="profile-username" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Username
                </label>
                <input
                  id="profile-username"
                  type="text"
                  maxLength={20}
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label htmlFor="profile-bio" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  About Me (Description)
                </label>
                <textarea
                  id="profile-bio"
                  rows={3}
                  maxLength={200}
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  placeholder="Write a description for yourself..."
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className={`text-xs ${saveError ? 'text-rose-400' : 'text-emerald-300'}`}>
                  {saveError || (savedNotice ? 'Profile saved!' : '')}
                </span>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Save Profile
                </button>
              </div>
            </div>
          </form>

          {isLoggedIn && (
            <div className="pt-6 border-t border-slate-800/80 space-y-6">
              <form onSubmit={handleSaveRecoveryEmail} className="space-y-3">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-blue-400" aria-hidden="true" />
                  <h3 className="font-display text-base font-bold text-white">
                    Recovery Email
                  </h3>
                </div>
                <p className="text-xs text-slate-400">
                  Used to send your 6-digit verification code if you ever use Forgot Password.
                </p>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <input
                    id="profile-recovery-email"
                    type="email"
                    value={recoveryEmailInput}
                    onChange={(e) => setRecoveryEmailInput(e.target.value)}
                    disabled={profile.role === 'owner'}
                    placeholder="you@example.com"
                    aria-label="Recovery email address"
                    className="flex-1 min-w-0 px-3.5 py-2 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-70"
                  />
                  {profile.role === 'owner' ? (
                    <span className="text-xs text-amber-300 font-medium px-3 py-2 rounded-lg border border-amber-500/35 bg-amber-500/10 shrink-0">
                      Owner Email Locked
                    </span>
                  ) : (
                    <button
                      type="submit"
                      disabled={emailLoading}
                      className="px-4 py-2 rounded-lg border border-blue-500/50 bg-blue-600/20 hover:bg-blue-600 text-blue-100 hover:text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      {emailLoading ? 'Saving...' : 'Save Recovery Email'}
                    </button>
                  )}
                </div>
                {(emailError || emailSuccess) && (
                  <p className={`text-xs ${emailError ? 'text-rose-400' : 'text-emerald-300'}`}>
                    {emailError || emailSuccess}
                  </p>
                )}
              </form>

              <form
                onSubmit={handleChangePassword}
                className="pt-5 border-t border-slate-800/70 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-blue-400" aria-hidden="true" />
                  <h3 className="font-display text-base font-bold text-white">
                    Change Password
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="profile-cur-pw" className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Current Password
                    </label>
                    <div className="relative">
                      <input
                        id="profile-cur-pw"
                        type={showCurrentPw ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Current password"
                        className="w-full pl-3.5 pr-10 py-2 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw((p) => !p)}
                        aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                        aria-pressed={showCurrentPw}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showCurrentPw ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="profile-new-pw" className="block text-xs font-semibold text-slate-300 mb-1.5">
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        id="profile-new-pw"
                        type={showNewPw ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="w-full pl-3.5 pr-10 py-2 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((p) => !p)}
                        aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                        aria-pressed={showNewPw}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showNewPw ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="profile-confirm-pw" className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Confirm New Password
                    </label>
                    <input
                      id="profile-confirm-pw"
                      type={showNewPw ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat new password"
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className={`text-xs ${pwError ? 'text-rose-400' : 'text-emerald-300'}`}>
                    {pwError || pwSuccess}
                  </span>
                  <button
                    type="submit"
                    disabled={pwLoading}
                    className="px-4 py-2 rounded-lg border border-blue-500/50 bg-blue-600/20 hover:bg-blue-600 text-blue-100 hover:text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {pwLoading ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Favourite Games Selector */}
          <div className="pt-6 border-t border-slate-800/80">
            <div className="flex items-center justify-between gap-4 mb-3">
              <div className="flex items-center gap-2">
                <Heart className="w-4 h-4 text-rose-400" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-white">
                  Favourite Games
                </h3>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                {profile.favoriteGameIds.length} selected
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {games.map((g) => {
                const isFav = profile.favoriteGameIds.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleFavoriteGame(g.id)}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isFav
                        ? 'border-blue-500 bg-blue-600/15'
                        : 'border-slate-800 bg-[#10162c] hover:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-white truncate">
                        {g.title}
                      </p>
                      <p className="text-xs text-slate-400">{g.genre}</p>
                    </div>
                    <Heart
                      className={`w-4 h-4 shrink-0 ${
                        isFav ? 'text-rose-400 fill-rose-400' : 'text-slate-500'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Friends & Add Friends Search */}
          <div className="pt-6 border-t border-slate-800/80">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  Friends ({profile.friends.length})
                </h3>
                <p className="text-xs text-slate-400">
                  Search players, check their profiles, and send friend requests.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFriends();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Add Friends
                  {profile.incomingFriendRequests.length > 0
                    ? ` (${profile.incomingFriendRequests.length})`
                    : ''}
                </span>
              </button>
            </div>

            {profile.friends.length === 0 ? (
              <div className="p-5 rounded-xl border border-slate-800/80 bg-[#090d1b] text-center text-xs text-slate-400">
                You haven&apos;t added any friends yet. Click <span className="text-white font-medium">Add Friends</span> to search players by username and send friend requests.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {profile.friends.map((friend) => (
                  <div
                    key={friend.id}
                    className="p-3 rounded-xl border border-slate-800 bg-[#10162c] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarPortrait avatarId={friend.avatarId} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-semibold text-white truncate">
                            {friend.username}
                          </p>
                          {friend.role === 'owner' && <OwnerTag compact />}
                          <PlayerTags tags={friend.tags} compact />
                        </div>
                        <p className="text-xs text-slate-400 truncate">{friend.bio}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveFriend(friend.id)}
                      aria-label={`Remove ${friend.username}`}
                      className="text-xs text-slate-400 hover:text-rose-400 shrink-0 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
