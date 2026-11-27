import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, Eye, EyeOff, KeyRound, Lock, LogIn, Mail, UserPlus, X} from 'lucide-react';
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
    ownedPasses?: string[];
    tags?: string[];
    favoriteGameIds: string[];
    friends: PlayerProfile['friends'];
    redeemedCodes: string[];
    createdGames: unknown[];
    shootoutCash: number;
    shootoutOwnedWeapons: string[];
    shootoutEquippedWeapon: string;
    starlightBest: number;
    themeId?: string;
  };
}

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  currentProgress: PlayerProfile;
  onAuthSuccess: (account: AuthAccountPayload, token?: string) => void;
  initialResetToken?: string | null;
  onConsumeResetToken?: () => void;
}

export function AuthModal({
  open,
  onClose,
  currentProgress,
  onAuthSuccess,
  initialResetToken = null,
  onConsumeResetToken,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ownerPasscode, setOwnerPasscode] = useState('');
  const [showPasscodeInput, setShowPasscodeInput] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showOwnerPasscode, setShowOwnerPasscode] = useState(false);
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetLinkToken, setResetLinkToken] = useState<string | null>(null);
  const [verifyingResetLink, setVerifyingResetLink] = useState(false);
  const [emailResetConfigured, setEmailResetConfigured] = useState<boolean | null>(null);
  const [infoNotice, setInfoNotice] = useState('');
  const [error, setError] = useState('');
  const [noAccountsHint, setNoAccountsHint] = useState(false);
  const [loading, setLoading] = useState(false);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onConsumeResetTokenRef = useRef(onConsumeResetToken);
  onConsumeResetTokenRef.current = onConsumeResetToken;
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    if (!open) {
      setResetLinkToken(null);
      setVerifyingResetLink(false);
      return;
    }
    setError('');
    setInfoNotice('');
    setNoAccountsHint(false);
    setShowPasscodeInput(false);
    setOwnerPasscode('');
    setShowPassword(false);
    setShowOwnerPasscode(false);
    setShowNewPassword(false);
    setResetCode('');
    setNewPassword('');
    setConfirmNewPassword('');

    let active = true;
    fetch('/api/auth/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: {totalAccounts?: number; emailResetConfigured?: boolean} | null) => {
        if (!active || !data) return;
        if (typeof data.emailResetConfigured === 'boolean') {
          setEmailResetConfigured(data.emailResetConfigured);
        }
        if (data.totalAccounts === 0 && !initialResetToken) {
          setMode('register');
          setNoAccountsHint(true);
        }
      })
      .catch(() => {});

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKey);
    };
    // Only re-initialize modal state when open transitions; initialResetToken is handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !initialResetToken) return;
    const tokenToVerify = initialResetToken;
    setMode('reset');
    setResetLinkToken(tokenToVerify);
    setVerifyingResetLink(true);
    setError('');
    setInfoNotice('');
    onConsumeResetTokenRef.current?.();

    fetch('/api/auth/verify-reset-token', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SuperStudios',
      },
      body: JSON.stringify({token: tokenToVerify}),
    })
      .then(async (r) => {
        const data = (await r.json()) as {valid?: boolean; error?: string};
        if (!openRef.current) return;
        if (!r.ok || !data.valid) {
          setResetLinkToken(null);
          setError(data.error || 'This password reset link is invalid or has expired.');
        } else {
          setInfoNotice('Reset link verified. Choose your new password below (valid for 15 minutes).');
        }
      })
      .catch(() => {
        if (!openRef.current) return;
        setResetLinkToken(null);
        setError('Could not verify reset link. Please request a new reset email.');
      })
      .finally(() => {
        if (openRef.current) setVerifyingResetLink(false);
      });
  }, [open, initialResetToken]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoNotice('');
    setLoading(true);

    try {
      if (mode === 'login') {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'SuperStudios',
          },
          body: JSON.stringify({
            identifier: identifier.trim(),
            password,
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          noAccountsYet?: boolean;
          token?: string;
          account?: AuthAccountPayload;
        };
        if (!res.ok || !data.account) {
          if (data.noAccountsYet) {
            setNoAccountsHint(true);
          }
          setError(data.error || 'Could not log in. Check your credentials.');
          setLoading(false);
          return;
        }
        onAuthSuccess(data.account, data.token);
        setPassword('');
        onClose();
      } else if (mode === 'register') {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'SuperStudios',
          },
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
              ownedPasses: currentProgress.ownedPasses,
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
        if (!res.ok || !data.account) {
          if (data.requireOwnerPasscode) {
            setShowPasscodeInput(true);
          }
          setError(data.error || 'Could not create account.');
          setLoading(false);
          return;
        }
        onAuthSuccess(data.account, data.token);
        setPassword('');
        setOwnerPasscode('');
        onClose();
      } else if (mode === 'forgot') {
        const cleanId = resetIdentifier.trim();
        if (!cleanId) {
          setError('Enter your account email or username.');
          setLoading(false);
          return;
        }
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'SuperStudios',
          },
          body: JSON.stringify({identifier: cleanId}),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          message?: string;
          error?: string;
          emailResetConfigured?: boolean;
        };
        if (typeof data.emailResetConfigured === 'boolean') {
          setEmailResetConfigured(data.emailResetConfigured);
        }
        if (!res.ok || !data.ok) {
          setError(data.error || 'Could not send reset email.');
          setLoading(false);
          return;
        }
        setInfoNotice(
          data.message ||
            'Check your inbox for your password reset link and 6-digit code (expires in 15 minutes).'
        );
        setResetLinkToken(null);
        setMode('reset');
      } else {
        const cleanId = resetIdentifier.trim();
        const cleanCode = resetCode.trim();
        if (!resetLinkToken && (!cleanId || !/^\d{6}$/.test(cleanCode))) {
          setError('Enter your username/email and the 6-digit code sent to your email.');
          setLoading(false);
          return;
        }
        if (newPassword.length < 6 || newPassword.length > 100) {
          setError('New password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        if (newPassword !== confirmNewPassword) {
          setError('New passwords do not match.');
          setLoading(false);
          return;
        }

        const res = await fetch('/api/auth/reset-password', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'SuperStudios',
          },
          body: JSON.stringify(
            resetLinkToken
              ? {token: resetLinkToken, newPassword}
              : {identifier: cleanId, code: cleanCode, newPassword}
          ),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          token?: string;
          account?: AuthAccountPayload;
        };
        if (!res.ok || !data.account) {
          setError(data.error || 'Invalid or expired reset link or code.');
          setLoading(false);
          return;
        }
        onAuthSuccess(data.account, data.token);
        setResetLinkToken(null);
        setResetCode('');
        setNewPassword('');
        setConfirmNewPassword('');
        setMode('login');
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
              {mode === 'forgot'
                ? 'Forgot Password'
                : mode === 'reset'
                ? 'Reset Password'
                : 'SuperStudios Account'}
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
          {mode === 'login' || mode === 'register' ? (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#080c1a] border border-slate-800 mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfoNotice('');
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
                  setInfoNotice('');
                }}
                className={`py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'register' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>
          ) : (
            <div className="mb-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfoNotice('');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-300 hover:text-blue-200 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to Log In</span>
              </button>
              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError('');
                  }}
                  className="text-xs text-slate-400 hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  Resend email
                </button>
              )}
            </div>
          )}

          {noAccountsHint && mode === 'register' && (
            <div className="mb-4 p-3 rounded-lg border border-blue-500/35 bg-blue-600/10 text-xs text-blue-100 leading-relaxed">
              No saved accounts exist on this preview server yet. Create your account below to save your progress (enter your Owner email to restore Owner access).
            </div>
          )}

          {(mode === 'forgot' || mode === 'reset') && emailResetConfigured === false && (
            <div className="mb-4 p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs text-amber-100 leading-relaxed">
              Live reset email sending requires server mail settings. Add <span className="font-mono">RESEND_API_KEY</span> + <span className="font-mono">EMAIL_FROM</span> (or <span className="font-mono">GMAIL_USER</span> + <span className="font-mono">GMAIL_APP_PASSWORD</span>, or <span className="font-mono">SMTP_*</span>) in your server Secrets / environment variables.
            </div>
          )}

          {infoNotice && (
            <div className="mb-4 p-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-200 leading-relaxed">
              {infoNotice}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'login' && (
              <>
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

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-300">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setResetIdentifier(identifier.trim());
                        setError('');
                        setInfoNotice('');
                        setMode('forgot');
                      }}
                      className="text-xs font-medium text-blue-300 hover:text-blue-200 cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </>
            )}

            {mode === 'register' && (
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
                    Recovery Email (Recommended for Forgot Password)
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
                <div>
                  <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Password (at least 6 characters)
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {showPasscodeInput && (
                  <div>
                    <label htmlFor="auth-owner-passcode" className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Verification Passcode
                    </label>
                    <div className="relative">
                      <input
                        id="auth-owner-passcode"
                        type={showOwnerPasscode ? 'text' : 'password'}
                        value={ownerPasscode}
                        onChange={(e) => setOwnerPasscode(e.target.value)}
                        placeholder="Enter verification passcode"
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOwnerPasscode((prev) => !prev)}
                        aria-label={showOwnerPasscode ? 'Hide passcode' : 'Show passcode'}
                        aria-pressed={showOwnerPasscode}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-white transition-colors cursor-pointer"
                      >
                        {showOwnerPasscode ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {mode === 'forgot' && (
              <>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Enter the email address or username for your SuperStudios account and we&apos;ll email you a secure password reset link and 6-digit code (valid for 15 minutes).
                </p>
                <div>
                  <label htmlFor="auth-reset-identifier" className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Email or Username
                  </label>
                  <input
                    id="auth-reset-identifier"
                    type="text"
                    value={resetIdentifier}
                    onChange={(e) => setResetIdentifier(e.target.value)}
                    placeholder="you@example.com or username"
                    autoFocus
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setMode('reset');
                    }}
                    className="text-xs text-slate-400 hover:text-white underline underline-offset-4 cursor-pointer"
                  >
                    Already have a 6-digit code?
                  </button>
                </div>
              </>
            )}

            {mode === 'reset' && (
              <>
                {verifyingResetLink && (
                  <div className="p-3 rounded-lg border border-blue-500/35 bg-blue-500/10 text-xs text-blue-100">
                    Verifying your password reset link...
                  </div>
                )}
                {!resetLinkToken ? (
                  <>
                    <div>
                      <label htmlFor="auth-reset-id2" className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Email or Username
                      </label>
                      <input
                        id="auth-reset-id2"
                        type="text"
                        value={resetIdentifier}
                        onChange={(e) => setResetIdentifier(e.target.value)}
                        placeholder="you@example.com or username"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label htmlFor="auth-reset-code" className="block text-xs font-semibold text-slate-300 mb-1.5">
                        6-Digit Code from Email
                      </label>
                      <input
                        id="auth-reset-code"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="123456"
                        autoFocus
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm font-mono tracking-[0.25em] text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-emerald-300 font-medium">
                      Using secure one-time email reset link
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setResetLinkToken(null);
                        setInfoNotice('');
                      }}
                      className="text-xs text-slate-400 hover:text-white underline underline-offset-4 cursor-pointer"
                    >
                      Use 6-digit code instead
                    </button>
                  </div>
                )}

                <div>
                  <label htmlFor="auth-reset-newpw" className="block text-xs font-semibold text-slate-300 mb-1.5">
                    New Password (at least 6 characters)
                  </label>
                  <div className="relative">
                    <input
                      id="auth-reset-newpw"
                      type={showNewPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                      aria-pressed={showNewPassword}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {showNewPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-reset-confirmpw" className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Confirm New Password
                  </label>
                  <input
                    id="auth-reset-confirmpw"
                    type={showNewPassword ? 'text' : 'password'}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </>
            )}

            {error && (
              <div role="alert" className="text-xs text-rose-400 space-y-1.5">
                <p>{error}</p>
                {noAccountsHint && mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError('');
                    }}
                    className="text-blue-300 hover:text-blue-200 underline underline-offset-4 cursor-pointer"
                  >
                    Switch to Create Account
                  </button>
                )}
              </div>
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
              ) : mode === 'register' ? (
                <>
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>{loading ? 'Creating account...' : 'Create Account & Save Progress'}</span>
                </>
              ) : mode === 'forgot' ? (
                <>
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  <span>{loading ? 'Sending email...' : 'Send Reset Code Email'}</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  <span>{loading ? 'Resetting password...' : 'Verify Code & Reset Password'}</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

