import {getAvatarById} from '../data/playerProfile';

interface AvatarPortraitProps {
  avatarId: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-8 h-8',
  md: 'w-11 h-11',
  lg: 'w-16 h-16',
  xl: 'w-24 h-24',
};

export function AvatarPortrait({
  avatarId,
  size = 'md',
  className = '',
}: AvatarPortraitProps) {
  const avatar = getAvatarById(avatarId);

  return (
    <div
      className={`${SIZE_CLASSES[size]} rounded-xl overflow-hidden shrink-0 flex items-center justify-center ${
        avatar.ownerOnly
          ? 'border border-amber-400/80 bg-[#120d05] shadow-[0_0_16px_rgba(245,158,11,0.22)]'
          : 'border border-slate-700/90 bg-[#080d1d]'
      } ${className}`}
      aria-label={`${avatar.name} avatar`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full block">
        <defs>
          <radialGradient id={`av-bg-${avatar.id}-${size}`} cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor={avatar.primaryColor} stopOpacity="0.32" />
            <stop offset="100%" stopColor="#070a17" stopOpacity="1" />
          </radialGradient>
        </defs>
        <rect width="100" height="100" fill={`url(#av-bg-${avatar.id}-${size})`} />

        {/* Shoulders / Armor */}
        <path
          d="M16 96 C18 74, 34 68, 50 68 C66 68, 82 74, 84 96 Z"
          fill="#151e38"
          stroke={avatar.primaryColor}
          strokeWidth="2.5"
        />
        <path
          d="M34 72 L50 82 L66 72"
          fill="none"
          stroke={avatar.secondaryColor}
          strokeWidth="2"
        />

        {/* Crest / Hood / Horns behind head */}
        {avatar.crestStyle === 'hood' && (
          <path
            d="M22 64 C20 26, 36 14, 50 12 C64 14, 80 26, 78 64 Z"
            fill="#1e1b4b"
            stroke={avatar.primaryColor}
            strokeWidth="2.5"
          />
        )}
        {avatar.crestStyle === 'horns' && (
          <g fill={avatar.secondaryColor}>
            <polygon points="28,36 16,14 36,26" />
            <polygon points="72,36 84,14 64,26" />
          </g>
        )}
        {avatar.crestStyle === 'antennae' && (
          <g stroke={avatar.secondaryColor} strokeWidth="2.5" strokeLinecap="round">
            <line x1="27" y1="36" x2="22" y2="14" />
            <line x1="73" y1="36" x2="78" y2="14" />
            <circle cx="22" cy="14" r="2.5" fill={avatar.secondaryColor} />
            <circle cx="78" cy="14" r="2.5" fill={avatar.secondaryColor} />
          </g>
        )}
        {avatar.crestStyle === 'fin' && (
          <polygon
            points="45,10 55,10 53,28 47,28"
            fill={avatar.primaryColor}
            stroke={avatar.secondaryColor}
            strokeWidth="1.5"
          />
        )}
        {avatar.crestStyle === 'crest' && (
          <polygon
            points="50,8 58,24 42,24"
            fill={avatar.secondaryColor}
          />
        )}
        {avatar.crestStyle === 'sovereign' && (
          <g>
            <circle
              cx="50"
              cy="45"
              r="34"
              fill="none"
              stroke="#fbbf24"
              strokeOpacity="0.32"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <polygon
              points="31,24 35,8 43,17 50,5 57,17 65,8 69,24"
              fill="#f59e0b"
              stroke="#fef08a"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <circle cx="50" cy="17" r="2.2" fill="#ffffff" />
            <circle cx="38" cy="19" r="1.6" fill="#fef08a" />
            <circle cx="62" cy="19" r="1.6" fill="#fef08a" />
          </g>
        )}
        {avatar.crestStyle === 'apex' && (
          <g>
            {/* Radiant obsidian-crimson wing blades */}
            <polygon
              points="28,44 8,22 14,12 32,26"
              fill="#e11d48"
              stroke="#fde047"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <polygon
              points="72,44 92,22 86,12 68,26"
              fill="#e11d48"
              stroke="#fde047"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Floating apex diamond sigil */}
            <polygon
              points="50,4 58,14 50,23 42,14"
              fill="#fde047"
              stroke="#ffffff"
              strokeWidth="1.4"
            />
          </g>
        )}

        {/* Helmet Base */}
        <rect
          x="26"
          y="22"
          width="48"
          height="46"
          rx="18"
          fill="#11182e"
          stroke={avatar.primaryColor}
          strokeWidth="2.6"
        />

        {/* Visor Styles */}
        {avatar.visorStyle === 'tactical' && (
          <rect
            x="33"
            y="36"
            width="34"
            height="13"
            rx="5"
            fill={avatar.primaryColor}
            stroke={avatar.secondaryColor}
            strokeWidth="1.6"
          />
        )}
        {avatar.visorStyle === 'cyclops' && (
          <rect
            x="31"
            y="37"
            width="38"
            height="10"
            rx="5"
            fill={avatar.secondaryColor}
          />
        )}
        {avatar.visorStyle === 'twin' && (
          <g fill={avatar.secondaryColor}>
            <polygon points="33,38 47,41 45,48 33,46" />
            <polygon points="67,38 53,41 55,48 67,46" />
          </g>
        )}
        {avatar.visorStyle === 'stealth' && (
          <g fill={avatar.secondaryColor}>
            <circle cx="40" cy="43" r="4" />
            <circle cx="60" cy="43" r="4" />
          </g>
        )}
        {avatar.visorStyle === 'halo' && (
          <path
            d="M33 43 Q50 34 67 43 Q50 52 33 43 Z"
            fill={avatar.secondaryColor}
          />
        )}
        {avatar.visorStyle === 'crown' && (
          <polygon
            points="32,38 40,42 50,36 60,42 68,38 64,49 36,49"
            fill={avatar.secondaryColor}
          />
        )}
        {avatar.visorStyle === 'apex' && (
          <g>
            <polygon
              points="31,37 50,43 69,37 64,49 50,46 36,49"
              fill={avatar.secondaryColor}
            />
            <polygon points="46,35 54,35 50,41" fill="#f43f5e" />
          </g>
        )}

        {/* Chin vent */}
        <line
          x1="43"
          y1="57"
          x2="57"
          y2="57"
          stroke={avatar.primaryColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
