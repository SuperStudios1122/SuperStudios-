import {useEffect, useState} from 'react';
import {CheckCircle2, Coins, Ticket, X} from 'lucide-react';
import {REDEEM_CODES} from '../data/playerProfile';

interface CodesModalProps {
  open: boolean;
  onClose: () => void;
  superbs: number;
  redeemedCodes: string[];
  onRedeem: (codeKey: string, reward: number) => void;
}

export function CodesModal({
  open,
  onClose,
  superbs,
  redeemedCodes,
  onRedeem,
}: CodesModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = codeInput.trim().toLowerCase();

    if (!normalized) {
      setFeedback({type: 'error', message: 'Please enter a code first.'});
      return;
    }

    const match = REDEEM_CODES[normalized];
    if (!match) {
      setFeedback({
        type: 'error',
        message: 'Invalid code. Check the spelling and try again.',
      });
      return;
    }

    if (redeemedCodes.includes(normalized)) {
      setFeedback({
        type: 'error',
        message: `You already redeemed "${match.label}".`,
      });
      return;
    }

    onRedeem(normalized, match.reward);
    setCodeInput('');
    setFeedback({
      type: 'success',
      message: `Code "${match.label}" redeemed! +${match.reward.toLocaleString()} Superbs added.`,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="codes-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04060e]/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-800 bg-[#0d1224] text-slate-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-800/90 bg-[#0a0f1f] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Ticket className="w-5 h-5 text-amber-300" aria-hidden="true" />
            <h2 id="codes-modal-title" className="font-display text-xl font-bold text-white">
              Codes
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-amber-500/30 bg-amber-500/10">
              <Coins className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              <span className="font-mono text-xs font-semibold text-amber-200 tabular-nums">
                {superbs.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close codes"
              className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-6">
          <p className="text-sm text-slate-300 leading-relaxed">
            Enter a SuperStudios promo code below to claim free <span className="text-amber-300 font-medium">Superbs</span> for the Avatar Shop.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3">
            <div>
              <label htmlFor="promo-code-input" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Enter Code
              </label>
              <input
                id="promo-code-input"
                type="text"
                value={codeInput}
                onChange={(e) => {
                  setCodeInput(e.target.value);
                  if (feedback) setFeedback(null);
                }}
                placeholder="Type your code..."
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700/90 bg-[#080c1a] font-mono text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            {feedback && (
              <div
                role="alert"
                className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
                  feedback.type === 'success'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                }`}
              >
                {feedback.type === 'success' && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                )}
                <span>{feedback.message}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Redeem Code
            </button>
          </form>

          {redeemedCodes.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-800/80">
              <p className="text-xs text-slate-400">
                Redeemed codes ({redeemedCodes.length}):{' '}
                <span className="font-mono text-slate-300">
                  {redeemedCodes
                    .map((key) => REDEEM_CODES[key]?.label ?? key)
                    .join(', ')}
                </span>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
