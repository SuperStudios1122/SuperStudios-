import {useEffect, useState} from 'react';
import {
  Bug,
  Check,
  Flag,
  Headphones,
  MessageSquare,
  Palette,
  Settings,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {STUDIO_THEMES, type StudioThemeId} from '../data/themes';
import type {AuthAccountPayload} from './AuthModal';
import {GameChatPanel} from './GameChatPanel';

interface SettingsModalProps {
  open: boolean;
  initialTab?: 'themes' | 'chat';
  onClose: () => void;
  currentThemeId: StudioThemeId;
  onSelectTheme: (themeId: StudioThemeId) => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  autoOpenGameChat: boolean;
  onToggleAutoOpenGameChat: () => void;
  playerUsername: string;
  isOwner: boolean;
  authToken?: string | null;
  onAccountUpdated?: (account: AuthAccountPayload) => void;
  onOpenReportPlayer: (username?: string, userId?: string | null, roomId?: string) => void;
  onOpenReportBug: () => void;
}

export function SettingsModal({
  open,
  initialTab = 'themes',
  onClose,
  currentThemeId,
  onSelectTheme,
  sfxEnabled,
  onToggleSfx,
  autoOpenGameChat,
  onToggleAutoOpenGameChat,
  playerUsername,
  isOwner,
  authToken,
  onAccountUpdated,
  onOpenReportPlayer,
  onOpenReportBug,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'themes' | 'chat'>(initialTab);

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [initialTab, onClose, open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04060e]/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-xl border border-slate-800 bg-[#0d1224] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800/90 bg-[#0a0f1f] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg border border-blue-500/40 bg-blue-500/15 flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4 text-blue-300" aria-hidden="true" />
            </div>
            <div>
              <h2 id="settings-modal-title" className="font-display text-xl font-bold text-white">
                SuperStudios Settings
              </h2>
              <p className="text-xs text-slate-400">
                Customize your free SuperStudios theme, audio preferences, or jump into Chat &amp; Voice Chat.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 pt-4 border-b border-slate-800/80 bg-[#0b1020] flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('themes')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'themes'
                ? 'border-blue-500 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Palette className="w-4 h-4 text-blue-400" aria-hidden="true" />
            <span>Free Themes &amp; Preferences</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'chat'
                ? 'border-emerald-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Headphones className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span>Global Chat &amp; Voice Chat</span>
          </button>
        </div>

        <div className="p-6">
          {activeTab === 'themes' ? (
            <div className="space-y-7">
              {/* Free Theme Customizer */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Customize SuperStudios Theme
                    </h3>
                    <p className="text-xs text-slate-400">
                      Every SuperStudios theme is 100% free—pick one to restyle your home page, header, and game cards right away.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 text-[11px] font-semibold text-emerald-300">
                    All Themes Free
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {STUDIO_THEMES.map((theme) => {
                    const selected = currentThemeId === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => onSelectTheme(theme.id)}
                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-white bg-slate-800/70 ring-1 ring-white/40'
                            : 'border-slate-800 bg-[#090d1b] hover:border-slate-600'
                        }`}
                      >
                        {/* Live mini preview swatch */}
                        <div
                          className="h-14 rounded-lg border p-2 flex flex-col justify-between mb-3"
                          style={{
                            backgroundColor: theme.bg,
                            borderColor: theme.border,
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className="w-12 h-2 rounded-sm"
                              style={{backgroundColor: theme.surface}}
                            />
                            <span
                              className="w-4 h-2 rounded-sm"
                              style={{backgroundColor: theme.accent}}
                            />
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className="flex-1 h-4 rounded-sm border"
                              style={{
                                backgroundColor: theme.surface,
                                borderColor: theme.border,
                              }}
                            />
                            <span
                              className="w-9 h-4 rounded-sm"
                              style={{backgroundColor: theme.accent}}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-white">
                            {theme.name}
                          </span>
                          {selected ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              Active
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-400">Free</span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-400 leading-snug">{theme.tagline}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Audio & Chat Settings */}
              <div className="pt-5 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="p-4 rounded-xl border border-slate-800 bg-[#090d1b] flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {sfxEnabled ? (
                      <Volume2 className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" aria-hidden="true" />
                    )}
                    <div>
                      <p className="text-xs font-bold text-white">Game Sound Effects</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Synth chimes and arcade sound effects inside games.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleSfx}
                    aria-pressed={sfxEnabled}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                      sfxEnabled
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-700 bg-slate-900 text-slate-300'
                    }`}
                  >
                    {sfxEnabled ? 'On' : 'Muted'}
                  </button>
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-[#090d1b] flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <MessageSquare className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-bold text-white">Auto-Open Game Chat</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Show the live Game Chat &amp; Voice panel when launching a game.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleAutoOpenGameChat}
                    aria-pressed={autoOpenGameChat}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                      autoOpenGameChat
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-700 bg-slate-900 text-slate-300'
                    }`}
                  >
                    {autoOpenGameChat ? 'On' : 'Off'}
                  </button>
                </div>
              </div>

              {/* Quick Safety & Support Shortcuts */}
              <div className="pt-5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-400">
                  Need to report someone or report a technical issue?
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenReportPlayer('', null, 'settings');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-200 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                    <span>Report Player</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenReportBug();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-200 cursor-pointer"
                  >
                    <Bug className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    <span>Report Bug</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-300">
                  Talk in real time with other SuperStudios players using text or live microphone voice chat.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenReportPlayer('', null, 'global-lobby');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-200 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                  <span>Report Player</span>
                </button>
              </div>

              <GameChatPanel
                roomId="global-lobby"
                roomTitle="SuperStudios Lobby"
                playerUsername={playerUsername}
                isOwner={isOwner}
                authToken={authToken}
                onAccountUpdated={onAccountUpdated}
                onReportPlayer={(username, userId, rId) => {
                  onClose();
                  onOpenReportPlayer(username, userId, rId);
                }}
                heightClass="h-[460px]"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
