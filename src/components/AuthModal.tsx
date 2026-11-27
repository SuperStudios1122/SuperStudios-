import {useEffect, useState} from 'react';
import {Lock, LogIn, UserPlus, X} from 'lucide-react';
import type {FriendRequestItem, PlayerProfile} from '../data/playerProfile';

export interface AuthAccountPayload {
  id: string;
  username: string;
  email: string | null;
  role: 'owner' | 'player';
  incomingFriendRequests?: FriendRequestItem[];
  outgoingFriendRequests?: FriendRequestItem[];
  progress: {
    bio: string;
    superbs: number;
    equippedAvatarId: string;
    unlockedAvatarIds: string[];
    favoriteGameIds: string[];
    friends: PlayerProfile['friends'];
    redeemedCodes: string[];
    createdGames: unknown[];
    shootoutCash: number;
    shootoutOwnedWeapons: string[];
    shootoutEquippedWeapon: string;
    starlightBest: number;
  };
}

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  currentProgress: PlayerProfile;
  onAuthSuccess: (token: string, account: AuthAccountPayload) => void;
}

export function AuthModal({
  open,
  onClose,
  currentProgress,
  onAuthSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ownerPasscode, setOwnerPasscode] = useState('');
  const [showPasscodeInput, setShowPasscodeInput] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setShowPasscodeInput(false);
    setOwnerPasscode('');

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'login') {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            identifier: identifier.trim(),
            password,
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          token?: string;
          account?: AuthAccountPayload;
        };
        if (!res.ok || !data.token || !data.account) {
          setError(data.error || 'Could not log in. Check your credentials.');
          setLoading(false);
          return;
        }
        onAuthSuccess(data.token, data.account);
        setPassword('');
        onClose();
      } else {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            username: username.trim(),
            email: email.trim(),
            password,
            ownerPasscode: showPasscodeInput ? ownerPasscode : undefined,
            initialProgress: {
              bio: currentProgress.bio,
              superbs: currentProgress.superbs,
              equippedAvatarId: currentProgress.equippedAvatarId,
              unlockedAvatarIds: currentProgress.unlockedAvatarIds,
              favoriteGameIds: currentProgress.favoriteGameIds,
              friends: currentProgress.friends,
              redeemedCodes: currentProgress.redeemedCodes,
              createdGames: currentProgress.createdGames,
              shootoutCash: currentProgress.shootoutCash,
              shootoutOwnedWeapons: currentProgress.shootoutOwnedWeapons,
              shootoutEquippedWeapon: currentProgress.shootoutEquippedWeapon,
            },
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          requireOwnerPasscode?: boolean;
          token?: string;
          account?: AuthAccountPayload;
        };
        if (!res.ok || !data.token || !data.account) {
          if (data.requireOwnerPasscode) {
            setShowPasscodeInput(true);
          }
          setError(data.error || 'Could not create account.');
          setLoading(false);
          return;
        }
        onAuthSuccess(data.token, data.account);
        setPassword('');
        setOwnerPasscode('');
        onClose();
      }
    } catch {
      setError('Network error while connecting to SuperStudios server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04060e]/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-800 bg-[#0d1224] text-slate-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-800/90 bg-[#0a0f1f] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5 text-blue-400" aria-hidden="true" />
            <h2 id="auth-modal-title" className="font-display text-xl font-bold text-white">
              SuperStudios Account
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#080c1a] border border-slate-800 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setShowPasscodeInput(false);
              }}
              className={`py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'login' ? (
              <div>
                <label htmlFor="auth-identifier" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Username or Email
                </label>
                <input
                  id="auth-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter username or email"
                  autoFocus
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="auth-username" className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Username
                  </label>
                  <input
                    id="auth-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Pick a username"
                    maxLength={20}
                    autoFocus
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Email (Optional)
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Password {mode === 'register' ? '(at least 6 characters)' : ''}
              </label>
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            {mode === 'register' && showPasscodeInput && (
              <div>
                <label htmlFor="auth-owner-passcode" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Verification Passcode
                </label>
                <input
                  id="auth-owner-passcode"
                  type="password"
                  value={ownerPasscode}
                  onChange={(e) => setOwnerPasscode(e.target.value)}
                  placeholder="Enter verification passcode"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            {error && (
              <p role="alert" className="text-xs text-rose-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {mode === 'login' ? (
                <>
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>{loading ? 'Logging in...' : 'Log In'}</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>{loading ? 'Creating account...' : 'Create Account & Save Progress'}</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
