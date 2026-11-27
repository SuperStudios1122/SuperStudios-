import {useEffect, useState} from 'react';
import {Check, Coins, Crown, Gem, Lock, ShieldCheck, Sparkles, Store, X} from 'lucide-react';
import {
  GAME_PASS_CATALOG,
  type GamePassItem,
  type PlayerProfile,
} from '../data/playerProfile';

interface SuperbsShopModalProps {
  open: boolean;
  onClose: () => void;
  profile: PlayerProfile;
  isLoggedIn: boolean;
  onBuyPass: (pass: GamePassItem) => Promise<{ok: boolean; error?: string}>;
  onOpenAvatarShop: () => void;
  onOpenCodes: () => void;
  onOpenAuth: () => void;
}

export function SuperbsShopModal({
  open,
  onClose,
  profile,
  isLoggedIn,
  onBuyPass,
  onOpenAvatarShop,
  onOpenCodes,
  onOpenAuth,
}: SuperbsShopModalProps) {
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(null);

  useEffect(() => {
    if (!open) return;
    setFeedback(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handlePurchase = async (pass: GamePassItem) => {
    setFeedback(null);
    setBuyingId(pass.id);
    const res = await onBuyPass(pass);
    setBuyingId(null);
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `${pass.name} unlocked permanently! Your account perks are now active.`,
      });
    } else {
      setFeedback({
        type: 'err',
        text: res.error || 'Could not complete purchase.',
      });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="superbs-shop-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04060e]/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-xl border border-slate-800 bg-[#0d1224] text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800/90 bg-[#0a0f1f] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg border border-amber-400/40 bg-amber-500/15 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5 text-amber-300" aria-hidden="true" />
            </div>
            <div>
              <h2 id="superbs-shop-title" className="font-display text-xl font-bold text-white">
                Superbs Shop — Permanent Game Passes
              </h2>
              <p className="text-xs text-slate-400">
                High-tier permanent passes that stay on your account forever across Shootout &amp; Super Doom.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10">
              <Coins className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span className="font-mono text-sm font-semibold text-amber-200 tabular-nums">
                {profile.superbs.toLocaleString()} Superbs
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Superbs Shop"
              className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {!isLoggedIn && (
            <div className="p-3.5 rounded-xl border border-blue-500/35 bg-blue-600/10 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-200">
                Log in to save purchased permanent Game Passes permanently to your SuperStudios account.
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

          {feedback && (
            <div
              role="status"
              className={`p-3.5 rounded-xl border text-xs font-medium ${
                feedback.type === 'ok'
                  ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-500/45 bg-rose-500/10 text-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Game Passes Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {GAME_PASS_CATALOG.map((pass) => {
              const owned = profile.ownedPasses.includes(pass.id);
              const canAfford = profile.superbs >= pass.price;
              const isBusy = buyingId === pass.id;

              const Icon =
                pass.id === 'super-pass'
                  ? Crown
                  : pass.id === 'premium-pass'
                    ? Gem
                    : ShieldCheck;

              const borderStyle =
                pass.tierColor === 'amber'
                  ? owned
                    ? 'border-amber-400 bg-[#171207]'
                    : 'border-amber-500/50 bg-[#13100a]'
                  : pass.tierColor === 'violet'
                    ? owned
                      ? 'border-violet-400 bg-[#140e24]'
                      : 'border-violet-500/40 bg-[#110e22]'
                    : owned
                      ? 'border-sky-400 bg-[#0b1628]'
                      : 'border-slate-800 bg-[#10162c]';

              const iconColor =
                pass.tierColor === 'amber'
                  ? 'text-amber-300 border-amber-400/40 bg-amber-500/15'
                  : pass.tierColor === 'violet'
                    ? 'text-violet-300 border-violet-400/40 bg-violet-500/15'
                    : 'text-sky-300 border-sky-400/40 bg-sky-500/15';

              return (
                <div
                  key={pass.id}
                  className={`p-5 rounded-xl border flex flex-col justify-between gap-5 ${borderStyle}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className={`w-11 h-11 rounded-lg border flex items-center justify-center shrink-0 ${iconColor}`}>
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        Permanent Pass
                      </span>
                    </div>

                    <h3 className="mt-4 font-display text-xl font-bold text-white">
                      {pass.name}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                      {pass.tagline}
                    </p>

                    <ul className="mt-4 space-y-2 text-xs text-slate-200">
                      {pass.perks.map((perk, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-slate-800/80">
                    <div className="mb-3 flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-slate-400">Price</span>
                      <span className="text-amber-300 font-bold">
                        {pass.price.toLocaleString()} Superbs
                      </span>
                    </div>

                    {owned ? (
                      <button
                        type="button"
                        disabled
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-emerald-500/20 border border-emerald-500/45 text-emerald-200 text-xs font-semibold"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Owned Forever</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford || isBusy}
                        onClick={() => handlePurchase(pass)}
                        className={`w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                          canAfford
                            ? pass.tierColor === 'amber'
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                              : 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer'
                            : 'bg-slate-800/90 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        {!canAfford && <Lock className="w-3.5 h-3.5" aria-hidden="true" />}
                        <span>
                          {isBusy
                            ? 'Unlocking...'
                            : canAfford
                              ? `Buy Permanent (${pass.price.toLocaleString()})`
                              : `Need ${(pass.price - profile.superbs).toLocaleString()} More`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Shop Navigation & Earning Tip */}
          <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              Earn Superbs by eliminating rivals in <strong className="text-slate-200">Shootout</strong>, clearing demon sectors in <strong className="text-slate-200">Super Doom</strong>, or redeeming <strong className="text-slate-200">Codes</strong>.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCodes();
                }}
                className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-emerald-500/60 text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
              >
                Redeem Codes
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAvatarShop();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 hover:border-blue-500 text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>Open Avatar Shop</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
