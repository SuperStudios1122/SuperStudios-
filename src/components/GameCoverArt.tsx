interface GameCoverArtProps {
  variant: 'tycoon' | 'horror' | 'simulation' | 'roleplay' | 'shootout' | 'doom';
  title: string;
}

export function GameCoverArt({variant, title}: GameCoverArtProps) {
  if (variant === 'doom') {
    return (
      <div
        role="img"
        aria-label={`${title} artwork`}
        className="relative w-full aspect-[16/10] overflow-hidden bg-[#12070c] border-b border-slate-800/80"
      >
        <svg viewBox="0 0 640 400" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
          <defs>
            <radialGradient id="doom-glow" cx="50%" cy="46%" r="55%">
              <stop offset="0%" stopColor="#ef4444" stopOpacity="0.48" />
              <stop offset="55%" stopColor="#7f1d1d" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#09060b" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="640" height="400" fill="#0d060a" />
          <rect width="640" height="400" fill="url(#doom-glow)" />
          {/* 1st-person corridor walls */}
          <polygon points="0,0 205,115 205,285 0,400" fill="#1b1118" stroke="#4c1d2b" strokeWidth="2" />
          <polygon points="640,0 435,115 435,285 640,400" fill="#1b1118" stroke="#4c1d2b" strokeWidth="2" />
          <rect x="205" y="115" width="230" height="170" fill="#140910" stroke="#7f1d1d" strokeWidth="2" />
          {/* Glowing Hell Portal */}
          <ellipse cx="320" cy="196" rx="52" ry="64" fill="#991b1b" fillOpacity="0.45" stroke="#f87171" strokeWidth="2.5" />
          {/* Demon Silhouette inside corridor */}
          <polygon points="292,245 304,175 320,162 336,175 348,245" fill="#2a0a12" stroke="#fb7185" strokeWidth="2" />
          <polygon points="303,172 292,150 310,164" fill="#fb7185" />
          <polygon points="337,172 348,150 330,164" fill="#fb7185" />
          <circle cx="312" cy="182" r="3" fill="#fde047" />
          <circle cx="328" cy="182" r="3" fill="#fde047" />
          {/* 1st-person Crosshair */}
          <g transform="translate(320 200)" stroke="#fde047" strokeWidth="2" fill="none">
            <circle r="14" strokeOpacity="0.85" />
            <line x1="-22" y1="0" x2="-9" y2="0" />
            <line x1="9" y1="0" x2="22" y2="0" />
            <line x1="0" y1="-22" x2="0" y2="-9" />
            <line x1="0" y1="9" x2="0" y2="22" />
          </g>
          {/* 1st-person Dual Shotgun Barrels at bottom */}
          <g>
            <polygon points="274,400 296,305 316,305 310,400" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
            <polygon points="330,400 324,305 344,305 366,400" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
            <circle cx="320" cy="296" r="10" fill="#fde047" fillOpacity="0.7" />
          </g>
        </svg>
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#101528] to-transparent" />
      </div>
    );
  }

  if (variant === 'shootout') {
    return (
      <div
        role="img"
        aria-label={`${title} artwork`}
        className="relative w-full aspect-[16/10] overflow-hidden bg-[#0a0f21] border-b border-slate-800/80"
      >
        <svg viewBox="0 0 640 400" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
          <defs>
            <radialGradient id="so-glow" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#090d1b" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="640" height="400" fill="#090d1b" />
          <rect width="640" height="400" fill="url(#so-glow)" />
          {/* Tactical cover blocks */}
          <rect x="145" y="105" width="76" height="44" rx="4" fill="#16203a" stroke="#334155" strokeWidth="2" />
          <rect x="420" y="245" width="76" height="44" rx="4" fill="#16203a" stroke="#334155" strokeWidth="2" />
          <rect x="296" y="150" width="48" height="100" rx="4" fill="#16203a" stroke="#475569" strokeWidth="2" />
          {/* Tracer fire */}
          <line x1="205" y1="260" x2="435" y2="145" stroke="#60a5fa" strokeWidth="2.5" strokeDasharray="10 8" />
          {/* Crosshair reticle */}
          <g transform="translate(435 145)" stroke="#93c5fd" strokeWidth="2" fill="none">
            <circle r="22" />
            <circle r="5" fill="#f43f5e" stroke="none" />
            <line x1="-32" y1="0" x2="-12" y2="0" />
            <line x1="12" y1="0" x2="32" y2="0" />
            <line x1="0" y1="-32" x2="0" y2="-12" />
            <line x1="0" y1="12" x2="0" y2="32" />
          </g>
          {/* Player unit */}
          <circle cx="195" cy="265" r="14" fill="#f8fafc" stroke="#3b82f6" strokeWidth="2.5" />
        </svg>
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#101528] to-transparent" />
      </div>
    );
  }

  if (variant === 'simulation') {
    return (
      <div
        role="img"
        aria-label={`${title} artwork`}
        className="relative w-full aspect-[16/10] overflow-hidden bg-[#0a1026] border-b border-slate-800/80"
      >
        <svg viewBox="0 0 640 400" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
          <defs>
            <radialGradient id="sim-glow" cx="55%" cy="48%" r="55%">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.42" />
              <stop offset="55%" stopColor="#6366f1" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#070913" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="640" height="400" fill="#090e21" />
          <rect width="640" height="400" fill="url(#sim-glow)" />
          <g stroke="rgba(148,163,184,0.12)" strokeWidth="1" fill="none">
            <ellipse cx="330" cy="200" rx="220" ry="74" transform="rotate(-14 330 200)" />
            <ellipse cx="330" cy="200" rx="140" ry="44" transform="rotate(-14 330 200)" stroke="rgba(96,165,250,0.35)" />
          </g>
          <polygon points="180,145 190,160 180,175 170,160" fill="#93c5fd" />
          <polygon points="465,120 475,135 465,150 455,135" fill="#a78bfa" />
          <polygon points="430,275 438,287 430,299 422,287" fill="#60a5fa" />
          <g transform="translate(320 198) rotate(-18)">
            <path d="M-85,0 L-10,0" stroke="#60a5fa" strokeWidth="2.5" strokeOpacity="0.65" />
            <polygon points="32,0 -18,-16 -8,0 -18,16" fill="#f8fafc" stroke="#3b82f6" strokeWidth="2" />
          </g>
        </svg>
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#101528] to-transparent" />
      </div>
    );
  }

  if (variant === 'tycoon') {
    return (
      <div
        role="img"
        aria-label={`${title} artwork`}
        className="relative w-full aspect-[16/10] overflow-hidden bg-[#0c1324] border-b border-slate-800/80"
      >
        <svg viewBox="0 0 640 400" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
          <defs>
            <radialGradient id="tyc-glow" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#090e21" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="640" height="400" fill="#090d1c" />
          <rect width="640" height="400" fill="url(#tyc-glow)" />
          {/* Isometric skyport docks & towers */}
          <g transform="translate(320 225)" strokeWidth="1.5">
            <polygon points="0,-68 120,-12 0,44 -120,-12" fill="#141e3b" stroke="#334155" />
            <polygon points="-45,-28 5,-52 55,-28 5,-4" fill="#1d2d56" stroke="#60a5fa" />
            <polygon points="-45,-28 5,-4 5,32 -45,8" fill="#162140" stroke="#475569" />
            <polygon points="55,-28 5,-4 5,32 55,8" fill="#111933" stroke="#475569" />
            <line x1="-180" y1="-70" x2="10" y2="-28" stroke="#60a5fa" strokeWidth="2" strokeDasharray="6 6" />
            <circle cx="-110" cy="-54" r="5" fill="#93c5fd" />
            <rect x="65" y="-56" width="28" height="42" rx="2" fill="#1e293b" stroke="#818cf8" />
          </g>
        </svg>
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#101528] to-transparent" />
      </div>
    );
  }

  if (variant === 'horror') {
    return (
      <div
        role="img"
        aria-label={`${title} artwork`}
        className="relative w-full aspect-[16/10] overflow-hidden bg-[#0a0b14] border-b border-slate-800/80"
      >
        <svg viewBox="0 0 640 400" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
          <defs>
            <radialGradient id="hor-cone" cx="25%" cy="55%" r="65%">
              <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.28" />
              <stop offset="45%" stopColor="#1e1b4b" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#070811" stopOpacity="0.95" />
            </radialGradient>
          </defs>
          <rect width="640" height="400" fill="#070811" />
          {/* Corridor perspective */}
          <g stroke="rgba(148,163,184,0.14)" strokeWidth="1.2" fill="none">
            <rect x="170" y="95" width="300" height="210" />
            <rect x="245" y="140" width="150" height="120" />
            <line x1="0" y1="0" x2="245" y2="140" />
            <line x1="640" y1="0" x2="395" y2="140" />
            <line x1="0" y1="400" x2="245" y2="260" />
            <line x1="640" y1="400" x2="395" y2="260" />
          </g>
          {/* Flashlight / signal sweep */}
          <polygon points="110,255 470,130 470,295" fill="url(#hor-cone)" />
          {/* Anomalous waveform */}
          <polyline
            points="250,200 278,200 292,168 308,232 324,180 338,214 352,200 390,200"
            fill="none"
            stroke="#fb7185"
            strokeWidth="2.5"
          />
        </svg>
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#101528] to-transparent" />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={`${title} artwork`}
      className="relative w-full aspect-[16/10] overflow-hidden bg-[#0b1123] border-b border-slate-800/80"
    >
      <svg viewBox="0 0 640 400" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="rp-glow" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#090d1d" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="640" height="400" fill="#090d1d" />
        <rect width="640" height="400" fill="url(#rp-glow)" />
        {/* Guild crest & frontier compass */}
        <g transform="translate(320 198)" fill="none">
          <circle r="110" stroke="rgba(167,139,250,0.35)" strokeWidth="1.5" />
          <circle r="76" stroke="rgba(96,165,250,0.3)" strokeWidth="1" strokeDasharray="8 6" />
          <polygon points="0,-90 22,-22 90,0 22,22 0,90 -22,22 -90,0 -22,-22" fill="rgba(139,92,246,0.16)" stroke="#c4b5fd" strokeWidth="1.8" />
          <circle r="14" fill="#1e1b4b" stroke="#93c5fd" strokeWidth="2" />
        </g>
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#101528] to-transparent" />
    </div>
  );
}
