import {useEffect} from 'react';
import {Play, X} from 'lucide-react';
import type {StudioGame} from '../data/games';
import {GameCoverArt} from './GameCoverArt';
import {OwnerTag} from './OwnerTag';
import {PlayerTags} from './PlayerTags';

interface GameDetailModalProps {
  game: StudioGame | null;
  onClose: () => void;
  onLaunchDemo: () => void;
  onJoinPlaytest: (gameTitle: string) => void;
}

export function GameDetailModal({
  game,
  onClose,
  onLaunchDemo,
  onJoinPlaytest,
}: GameDetailModalProps) {
  useEffect(() => {
    if (!game) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game, onClose]);

  if (!game) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#04060e]/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-800 bg-[#0d1224] text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <GameCoverArt variant={game.artVariant} title={game.title} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close game details"
            className="absolute top-4 right-4 p-2 rounded-lg bg-[#070913]/85 border border-slate-700/80 text-slate-200 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="text-blue-300 font-medium">{game.genre}</span>
            <span aria-hidden="true">·</span>
            <span>{game.platforms}</span>
            <span aria-hidden="true">·</span>
            <span>{game.releaseInfo}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-200">{game.status}</span>
          </div>

          <h3 id="game-modal-title" className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white">
            {game.title}
          </h3>
          {game.creatorName && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>Created by {game.creatorName}</span>
              {game.creatorRole === 'owner' && <OwnerTag compact />}
              <PlayerTags tags={game.creatorTags} compact />
            </div>
          )}
          <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
            {game.description}
          </p>

          <div className="mt-6 pt-6 border-t border-slate-800/80">
            <h4 className="font-display text-sm font-semibold text-white">
              Core Mechanics
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              {game.mechanics.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="font-mono text-xs text-blue-400 mt-1 tabular-nums">
                    0{idx + 1}.
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <span className="text-xs text-slate-400 block">Frame Target</span>
              <span className="font-mono text-white tabular-nums">{game.specs.frameTarget}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block">Session Length</span>
              <span className="font-mono text-white tabular-nums">{game.specs.sessionLength}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block">Input Support</span>
              <span className="font-mono text-white">{game.specs.controls}</span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-slate-700/80 text-slate-300 hover:text-white hover:bg-slate-800/60 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Close
            </button>
            {game.playable ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLaunchDemo();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Play {game.title}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJoinPlaytest(game.title);
                }}
                className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Request Playtest Access
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
