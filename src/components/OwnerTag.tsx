import {Crown} from 'lucide-react';

interface OwnerTagProps {
  compact?: boolean;
}

export function OwnerTag({compact = false}: OwnerTagProps) {
  return (
    <span
      title="SuperStudios Game Owner"
      className={`inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/15 font-mono font-semibold text-amber-300 uppercase tracking-wider whitespace-nowrap shrink-0 ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
      }`}
    >
      <Crown className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} aria-hidden="true" />
      <span>Owner</span>
    </span>
  );
}
