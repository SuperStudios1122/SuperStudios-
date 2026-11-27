import {useEffect, useState} from 'react';
import {Bug, CheckCircle2, Flag, Send, X} from 'lucide-react';

export type ReportMode = 'player' | 'bug';

interface ReportModalProps {
  open: boolean;
  mode: ReportMode;
  onClose: () => void;
  authToken?: string | null;
  initialTargetUsername?: string;
  initialTargetUserId?: string | null;
  roomId?: string | null;
  pageContext?: string | null;
}

const PLAYER_REPORT_REASONS = [
  'Harassment or Abusive Chat',
  'Cheating or Exploiting',
  'Scamming or Spam',
  'Inappropriate Username or Content',
  'Impersonation',
  'Other',
] as const;

const BUG_CATEGORIES = [
  'Search Bar / Navigation',
  'Game Gameplay',
  'Voice Chat / Audio',
  'Text Chat',
  'Themes / Settings',
  'Account / Login',
  'Other',
] as const;

export function ReportModal({
  open,
  mode,
  onClose,
  authToken,
  initialTargetUsername = '',
  initialTargetUserId = null,
  roomId = null,
  pageContext = 'Home Page',
}: ReportModalProps) {
  const [targetUsername, setTargetUsername] = useState(initialTargetUsername);
  const [reason, setReason] = useState<string>(PLAYER_REPORT_REASONS[0]);
  const [details, setDetails] = useState('');

  const [category, setCategory] = useState<string>(BUG_CATEGORIES[0]);
  const [bugTitle, setBugTitle] = useState('');
  const [bugDescription, setBugDescription] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTargetUsername(initialTargetUsername);
    setReason(PLAYER_REPORT_REASONS[0]);
    setDetails('');
    setCategory(BUG_CATEGORIES[0]);
    setBugTitle('');
    setBugDescription('');
    setError('');
    setSubmittedId(null);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [initialTargetUsername, mode, onClose, open]);

  if (!open) return null;

  const isPlayer = mode === 'player';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SuperStudios',
    };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    if (isPlayer) {
      if (targetUsername.trim().length < 2) {
        setError('Enter the username of the player you want to report.');
        return;
      }
      if (details.trim().length < 5) {
        setError('Please describe what happened (at least 5 characters).');
        return;
      }
      setSubmitting(true);
      try {
        const res = await fetch('/api/reports/player', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            targetUsername: targetUsername.trim(),
            targetUserId: initialTargetUsername === targetUsername.trim() ? initialTargetUserId : null,
            reason,
            details: details.trim(),
            roomId,
          }),
        });
        const data = (await res.json()) as {ok?: boolean; reportId?: string; error?: string};
        if (!res.ok || !data.ok) {
          setError(data.error || 'Could not submit player report.');
          return;
        }
        setSubmittedId(data.reportId || 'submitted');
      } catch {
        setError('Network error while sending player report.');
      } finally {
        setSubmitting(false);
      }
    } else {
      if (bugTitle.trim().length < 3) {
        setError('Please enter a short bug summary (at least 3 characters).');
        return;
      }
      if (bugDescription.trim().length < 8) {
        setError('Please describe what happened and how to reproduce the bug.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await fetch('/api/reports/bug', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            category,
            title: bugTitle.trim(),
            description: bugDescription.trim(),
            pageContext,
          }),
        });
        const data = (await res.json()) as {ok?: boolean; reportId?: string; error?: string};
        if (!res.ok || !data.ok) {
          setError(data.error || 'Could not submit bug report.');
          return;
        }
        setSubmittedId(data.reportId || 'submitted');
      } catch {
        setError('Network error while sending bug report.');
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#04060e]/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-800 bg-[#0d1224] p-6 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                isPlayer
                  ? 'border-rose-500/45 bg-rose-500/15'
                  : 'border-amber-500/45 bg-amber-500/15'
              }`}
            >
              {isPlayer ? (
                <Flag className="w-5 h-5 text-rose-400" aria-hidden="true" />
              ) : (
                <Bug className="w-5 h-5 text-amber-300" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 id="report-modal-title" className="font-display text-xl font-bold text-white">
                {isPlayer ? 'Report Player' : 'Report a Bug'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {isPlayer
                  ? 'Send a player safety report directly to the SuperStudios Owner.'
                  : 'Found something broken on SuperStudios? Let us know so we can fix it.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {submittedId ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6 text-emerald-400" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                {isPlayer ? 'Player Report Sent' : 'Bug Report Sent'}
              </h3>
              <p className="mt-1.5 text-sm text-slate-300">
                {isPlayer
                  ? `Thank you! Your report for ${targetUsername} has been logged for review.`
                  : 'Thank you for helping improve SuperStudios! Your bug report is logged for review.'}
              </p>
              <p className="mt-2 text-xs font-mono text-slate-400">Reference ID: {submittedId}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {isPlayer ? (
              <>
                <div>
                  <label
                    htmlFor="report-target-username"
                    className="block text-xs font-semibold text-slate-300 mb-1.5"
                  >
                    Player Username
                  </label>
                  <input
                    id="report-target-username"
                    type="text"
                    maxLength={32}
                    value={targetUsername}
                    onChange={(e) => setTargetUsername(e.target.value)}
                    placeholder="Enter the player's username..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="report-player-reason"
                    className="block text-xs font-semibold text-slate-300 mb-1.5"
                  >
                    Reason
                  </label>
                  <select
                    id="report-player-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700 bg-[#080c1a] text-sm text-white focus:outline-none focus:border-rose-500"
                  >
                    {PLAYER_REPORT_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="report-player-details"
                    className="block text-xs font-semibold text-slate-300 mb-1.5"
                  >
                    What happened?
                  </label>
                  <textarea
                    id="report-player-details"
                    rows={4}
                    maxLength={600}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Describe the behavior, chat message, or game where this happened..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-500 resize-none"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="report-bug-category"
                    className="block text-xs font-semibold text-slate-300 mb-1.5"
                  >
                    Bug Area
                  </label>
                  <select
                    id="report-bug-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700 bg-[#080c1a] text-sm text-white focus:outline-none focus:border-amber-400"
                  >
                    {BUG_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="report-bug-title"
                    className="block text-xs font-semibold text-slate-300 mb-1.5"
                  >
                    Short Summary
                  </label>
                  <input
                    id="report-bug-title"
                    type="text"
                    maxLength={100}
                    value={bugTitle}
                    onChange={(e) => setBugTitle(e.target.value)}
                    placeholder="e.g. Search filter doesn't scroll or mic won't unmute"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="report-bug-desc"
                    className="block text-xs font-semibold text-slate-300 mb-1.5"
                  >
                    Details &amp; Steps to Reproduce
                  </label>
                  <textarea
                    id="report-bug-desc"
                    rows={4}
                    maxLength={1200}
                    value={bugDescription}
                    onChange={(e) => setBugDescription(e.target.value)}
                    placeholder="Tell us what you clicked, what you expected, and what actually happened..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-700 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none"
                  />
                </div>
              </>
            )}

            {error && (
              <p role="alert" className="text-xs text-rose-400">
                {error}
              </p>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                  isPlayer
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-amber-600 hover:bg-amber-500'
                }`}
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Sending...'
                    : isPlayer
                    ? 'Submit Player Report'
                    : 'Submit Bug Report'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
