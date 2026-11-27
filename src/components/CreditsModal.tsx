import {useEffect} from 'react';
import {Award, X} from 'lucide-react';

interface CreditsModalProps {
  open: boolean;
  onClose: () => void;
}

interface CreditEntry {
  idea: string;
  creator: 'Ali' | 'Fahad';
}

const CREDIT_ENTRIES: CreditEntry[] = [
  {idea: 'SuperStudios name idea', creator: 'Ali'},
  {idea: 'Superbs idea', creator: 'Fahad'},
  {idea: 'Game idea', creator: 'Ali'},
  {idea: 'Owner tag idea', creator: 'Ali'},
  {idea: 'Verification tag idea', creator: 'Fahad'},
  {idea: 'Add friends', creator: 'Ali'},
  {idea: 'Logo idea', creator: 'Ali'},
  {idea: 'Chat idea', creator: 'Ali'},
  {idea: 'Voice chat idea', creator: 'Ali'},
];

export function CreditsModal({open, onClose}: CreditsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="credits-modal-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#04060e]/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border ss-surface p-6 text-slate-100 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg border border-indigo-500/45 bg-indigo-500/15 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5 text-indigo-300" aria-hidden="true" />
            </div>
            <div>
              <h2 id="credits-modal-title" className="font-display text-xl font-bold text-white">
                SuperStudios Credits
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                The creators behind the ideas that built SuperStudios.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close credits modal"
            className="p-1.5 rounded-lg border ss-surface-alt text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="mt-5 space-y-2.5" aria-label="SuperStudios credits list">
          {CREDIT_ENTRIES.map((entry) => (
            <li
              key={entry.idea}
              className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg border ss-surface-alt"
            >
              <span className="text-sm font-medium text-slate-200">{entry.idea}:</span>
              <span
                className={`text-sm font-bold tracking-wide ${
                  entry.creator === 'Fahad' ? 'text-cyan-300' : 'text-amber-300'
                }`}
              >
                {entry.creator}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg ss-accent-btn text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
