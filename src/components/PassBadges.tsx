import {Crown, Gem, ShieldCheck} from 'lucide-react';
import {GAME_PASS_CATALOG} from '../data/playerProfile';

interface PassBadgesProps {
  ownedPasses?: string[];
  compact?: boolean;
}

export function PassBadges({ownedPasses = [], compact = false}: PassBadgesProps) {
  if (!ownedPasses || ownedPasses.length === 0) return null;

  const matched = GAME_PASS_CATALOG.filter((p) => ownedPasses.includes(p.id));
  if (matched.length === 0) return null;

  return (
    <>
      {matched.map((pass) => {
        const Icon =
          pass.id === 'super-pass'
            ? Crown
            : pass.id === 'premium-pass'
              ? Gem
              : ShieldCheck;

        const styleClass =
          pass.tierColor === 'amber'
            ? 'border-amber-400/65 bg-amber-500/20 text-amber-200'
            : pass.tierColor === 'violet'
              ? 'border-violet-400/65 bg-violet-500/20 text-violet-200'
              : 'border-sky-400/65 bg-sky-500/20 text-sky-200';

        return (
          <span
            key={pass.id}
            title={`${pass.name} (Permanent)`}
            className={`inline-flex items-center gap-1 rounded border font-mono font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ${styleClass} ${
              compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
            }`}
          >
            <Icon className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} aria-hidden="true" />
            <span>{pass.shortLabel}</span>
          </span>
        );
      })}
    </>
  );
}
