import {BadgeCheck, Flame, Shield, ShieldAlert, Sparkles, Star, Tag, Zap} from 'lucide-react';
import {PLAYER_TAG_CATALOG} from '../data/playerProfile';

interface PlayerTagsProps {
  tags?: string[];
  compact?: boolean;
}

const COLOR_STYLES: Record<string, string> = {
  sky: 'border-sky-400/75 bg-sky-500/20 text-sky-200',
  rose: 'border-rose-400/70 bg-rose-500/20 text-rose-200',
  emerald: 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200',
  violet: 'border-violet-400/70 bg-violet-500/20 text-violet-200',
  cyan: 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200',
  indigo: 'border-indigo-400/70 bg-indigo-500/20 text-indigo-200',
  orange: 'border-orange-400/70 bg-orange-500/20 text-orange-200',
};

export function PlayerTags({tags = [], compact = false}: PlayerTagsProps) {
  if (!tags || tags.length === 0) return null;

  // Render Verified first, then other preset tags, then custom tags
  const unique = Array.from(new Set(tags.filter((t) => typeof t === 'string' && t.trim().length > 0)));
  if (unique.length === 0) return null;

  const sorted = [...unique].sort((a, b) => {
    if (a === 'verified') return -1;
    if (b === 'verified') return 1;
    return 0;
  });

  return (
    <>
      {sorted.map((tagId) => {
        const preset = PLAYER_TAG_CATALOG.find((t) => t.id === tagId.toLowerCase());
        const label = preset ? preset.label : tagId;
        const styleClass = preset
          ? COLOR_STYLES[preset.color]
          : 'border-teal-400/65 bg-teal-500/15 text-teal-200';

        const iconClass = compact ? 'w-2.5 h-2.5' : 'w-3 h-3';

        let Icon = Tag;
        if (tagId === 'verified') Icon = BadgeCheck;
        else if (tagId === 'admin') Icon = Shield;
        else if (tagId === 'mod') Icon = ShieldAlert;
        else if (tagId === 'vip-star') Icon = Star;
        else if (tagId === 'pro') Icon = Zap;
        else if (tagId === 'tester') Icon = Sparkles;
        else if (tagId === 'og') Icon = Flame;

        return (
          <span
            key={tagId}
            title={preset ? preset.description : `${label} tag`}
            className={`inline-flex items-center gap-1 rounded border font-mono font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ${styleClass} ${
              compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
            }`}
          >
            <Icon className={iconClass} aria-hidden="true" />
            <span>{label}</span>
          </span>
        );
      })}
    </>
  );
}
