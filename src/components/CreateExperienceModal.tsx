import {useEffect, useState} from 'react';
import {Building2, Compass, Ghost, Play, Rocket, Sparkles, X} from 'lucide-react';
import type {GamePace, GameTheme, StudioGame} from '../data/games';
import {GameCoverArt} from './GameCoverArt';

interface CreateExperienceModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (game: StudioGame, launchImmediately: boolean) => void;
}

const GENRE_OPTIONS: Array<{
  id: StudioGame['genre'];
  label: string;
  desc: string;
  icon: typeof Building2;
  modifiers: string[];
}> = [
  {
    id: 'Tycoon',
    label: 'Tycoon',
    desc: 'Build facilities, earn passive income, and scale your empire.',
    icon: Building2,
    modifiers: ['Bonus Starting Capital ($1,500)', 'Double Shipment Contracts', 'Standard Economy'],
  },
  {
    id: 'Horror',
    label: 'Horror',
    desc: 'Explore dark corridors with your flashlight and evade stalkers.',
    icon: Ghost,
    modifiers: ['Wide Flashlight Beam', 'Speed Sprint Boost', 'Classic Survival'],
  },
  {
    id: 'Simulation',
    label: 'Simulation',
    desc: 'Pilot an orbital craft, gather starlight shards, and survive waves.',
    icon: Rocket,
    modifiers: ['Shockwave Pulse', 'Precision Thrusters', 'Standard Orbit'],
  },
  {
    id: 'Roleplay',
    label: 'Roleplay',
    desc: 'Choose a character origin and shape story outcomes.',
    icon: Compass,
    modifiers: ['Guild Favor Boost', 'Merchant Background', 'Classic Chronicle'],
  },
];

const THEMES: Array<{id: GameTheme; swatch: string}> = [
  {id: 'Cosmic Blue', swatch: 'bg-blue-500'},
  {id: 'Crimson Dusk', swatch: 'bg-rose-500'},
  {id: 'Emerald Wilds', swatch: 'bg-emerald-500'},
  {id: 'Royal Violet', swatch: 'bg-violet-500'},
];

const PACES: GamePace[] = ['Relaxed', 'Balanced', 'Intense'];

const DEFAULT_NAMES: Record<StudioGame['genre'], string> = {
  Tycoon: 'Neon Harbor Tycoon',
  Horror: 'Blackout Deck 7',
  Simulation: 'Orbital Vanguard',
  Roleplay: 'Ironvale Guilds',
};

export function CreateExperienceModal({
  open,
  onClose,
  onCreate,
}: CreateExperienceModalProps) {
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState<StudioGame['genre']>('Tycoon');
  const [theme, setTheme] = useState<GameTheme>('Cosmic Blue');
  const [pace, setPace] = useState<GamePace>('Balanced');
  const [modifier, setModifier] = useState<string>(GENRE_OPTIONS[0].modifiers[0]);
  const [tagline, setTagline] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const selectedGenreInfo = GENRE_OPTIONS.find((g) => g.id === genre) ?? GENRE_OPTIONS[0];
  const resolvedTitle = title.trim() || DEFAULT_NAMES[genre];

  const handleGenrePick = (nextGenre: StudioGame['genre']) => {
    setGenre(nextGenre);
    const info = GENRE_OPTIONS.find((g) => g.id === nextGenre);
    if (info) {
      setModifier(info.modifiers[0]);
    }
  };

  const buildGame = (launchImmediately: boolean) => {
    const artVariant = genre.toLowerCase() as StudioGame['artVariant'];
    const newGame: StudioGame = {
      id: `exp-${Date.now()}`,
      title: resolvedTitle,
      genre,
      releaseInfo: 'Made in SuperStudios',
      platforms: 'Web · SuperStudios Player',
      status: 'Playable Now',
      tagline:
        tagline.trim() ||
        `${selectedGenreInfo.desc} Configured with ${theme} and ${pace.toLowerCase()} pacing.`,
      description:
        tagline.trim() ||
        `Custom ${genre} experience created in the SuperStudios Game Maker featuring ${theme} visuals, ${pace} pacing, and ${modifier}.`,
      mechanics: [
        `${genre} core gameplay engine`,
        `World palette: ${theme}`,
        `Pacing mode: ${pace}`,
        `Active rule: ${modifier}`,
      ],
      specs: {
        frameTarget: '60 FPS',
        sessionLength: 'Instant Web Play',
        controls: genre === 'Tycoon' || genre === 'Roleplay' ? 'Mouse & Click' : 'WASD / Arrows / Mouse',
      },
      artVariant,
      playable: true,
      config: {
        theme,
        pace,
        modifier,
      },
    };

    onCreate(newGame, launchImmediately);
    setTitle('');
    setTagline('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-maker-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04060e]/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-xl border border-slate-800 bg-[#0d1224] text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Maker Header */}
        <div className="px-6 py-4 border-b border-slate-800/90 flex items-center justify-between gap-4 bg-[#0a0f1f]">
          <div>
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-blue-400" aria-hidden="true" />
              <h2 id="game-maker-title" className="font-display text-xl font-bold text-white">
                SuperStudios Game Maker
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Free to build and play — choose your options below with zero fees.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close game maker"
            className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Interactive Options */}
          <div className="lg:col-span-7 space-y-5">
            {/* Step 1: Genre Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                1. Choose Genre Template
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {GENRE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = genre === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleGenrePick(opt.id)}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-blue-500 bg-blue-600/15'
                          : 'border-slate-800 bg-[#10162c] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Icon
                          className={`w-4 h-4 ${active ? 'text-blue-400' : 'text-slate-400'}`}
                          aria-hidden="true"
                        />
                        <span className="font-display text-sm font-bold text-white">
                          {opt.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400 leading-snug">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: World Theme & Pace */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  2. World Theme
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        theme === t.id
                          ? 'border-blue-500 bg-blue-600/15 text-white'
                          : 'border-slate-800 bg-[#10162c] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${t.swatch}`} />
                      <span className="truncate">{t.id}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  3. Game Pace
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#080c1a] border border-slate-800">
                  {PACES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPace(p)}
                      className={`py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        pace === p
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Step 3: Special Rule Modifier */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                4. Starting Rule / Modifier
              </label>
              <div className="flex flex-wrap gap-2">
                {selectedGenreInfo.modifiers.map((mod) => (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => setModifier(mod)}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      modifier === mod
                        ? 'border-blue-500 bg-blue-600/15 text-white'
                        : 'border-slate-800 bg-[#10162c] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {mod}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 4: Name & Description */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="maker-title" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  5. Experience Name
                </label>
                <input
                  id="maker-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={DEFAULT_NAMES[genre]}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label htmlFor="maker-tagline" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Tagline (Optional)
                </label>
                <input
                  id="maker-tagline"
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Short description..."
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700/90 bg-[#080c1a] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Right: Live Experience Card Preview + Build Actions */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-800 bg-[#090d1b] overflow-hidden">
            <div>
              <GameCoverArt
                variant={genre.toLowerCase() as StudioGame['artVariant']}
                title={resolvedTitle}
              />
              <div className="p-5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="text-blue-300 font-medium">{genre}</span>
                  <span aria-hidden="true">·</span>
                  <span>{theme}</span>
                  <span aria-hidden="true">·</span>
                  <span>{pace}</span>
                </div>
                <h3 className="mt-2 font-display text-xl font-bold text-white">
                  {resolvedTitle}
                </h3>
                <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                  {tagline.trim() || selectedGenreInfo.desc}
                </p>

                <div className="mt-4 pt-3 border-t border-slate-800/80 text-xs text-slate-400">
                  Active Modifier: <span className="text-slate-200 font-medium">{modifier}</span>
                </div>
              </div>
            </div>

            <div className="p-5 pt-0 space-y-2.5">
              <button
                type="button"
                onClick={() => buildGame(true)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Build &amp; Play Free</span>
              </button>
              <button
                type="button"
                onClick={() => buildGame(false)}
                className="w-full px-4 py-2.5 rounded-lg border border-slate-700/80 hover:border-slate-500 text-slate-200 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Save to Games Library
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
