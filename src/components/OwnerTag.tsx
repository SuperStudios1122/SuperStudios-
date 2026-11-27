import {Crown} from 'lucide-react';

interface OwnerTagProps {
  compact?: boolean;
  label?: string;
}

export function OwnerTag({compact = false, label = 'Owner'}: OwnerTagProps) {
  return (
    <span
      title="Exclusive SuperStudios Owner Tag"
      className={`inline-flex items-center gap-1 rounded border border-amber-400/70 bg-gradient-to-r from-amber-500/25 via-yellow-500/20 to-amber-500/25 font-mono font-bold text-amber-200 uppercase tracking-wider whitespace-nowrap shrink-0 shadow-[0_0_12px_rgba(245,158,11,0.18)] ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
      }`}
    >
      <Crown className={compact ? 'w-2.5 h-2.5 text-amber-300' : 'w-3.5 h-3.5 text-amber-300'} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
