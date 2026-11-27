import {useCallback, useEffect, useState} from 'react';
import {
  BadgeCheck,
  Bug,
  CheckCircle2,
  Coins,
  Crown,
  Crosshair,
  Flag,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  Terminal,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AVATAR_CATALOG,
  GAME_PASS_CATALOG,
  PLAYER_TAG_CATALOG,
  type PlayerProfile,
} from '../data/playerProfile';
import type {AuthAccountPayload} from './AuthModal';
import {AvatarPortrait} from './AvatarPortrait';
import {OwnerTag} from './OwnerTag';
import {PassBadges} from './PassBadges';
import {PlayerTags} from './PlayerTags';

interface AdminPlayerSummary {
  id: string;
  username: string;
  role: 'owner' | 'player';
  superbs: number;
  equippedAvatarId: string;
  unlockedAvatarIds: string[];
  ownedPasses: string[];
  tags: string[];
  shootoutCash: number;
  shootoutOwnedWeapons: string[];
  shootoutEquippedWeapon: string;
  createdGamesCount: number;
  friendsCount: number;
}

interface CommandLogEntry {
  id: string;
  ok: boolean;
  text: string;
  time: string;
}

interface AdminPlayerReport {
  id: string;
  type: 'player';
  targetUsername: string;
  reason: string;
  details: string;
  roomId: string | null;
  reporterUsername: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt: string;
}

interface AdminBugReport {
  id: string;
  type: 'bug';
  category: string;
  title: string;
  description: string;
  pageContext: string | null;
  reporterUsername: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt: string;
}

interface AdminPanelModalProps {
  open: boolean;
  onClose: () => void;
  profile: PlayerProfile;
  authToken?: string | null;
  onOwnerAccountUpdated: (account: AuthAccountPayload) => void;
}

const WEAPON_OPTIONS = [
  {id: 'smg', label: 'VX-9 SMG'},
  {id: 'shotgun', label: 'Breacher-12 Shotgun'},
  {id: 'rifle', label: 'MK-4 Carbine'},
  {id: 'sniper', label: 'X-Rail Sniper'},
  {id: 'lmg', label: 'Titan LMG'},
  {id: 'all', label: 'All Shootout Weapons'},
];

const COMMAND_EXAMPLES = [
  '/give tag @all verified',
  '/give superbs @all 5000',
  '/give pass @all super-pass',
  '/give avatar @all all',
  '/give weapon @all all',
  '/give all @all',
  '/remove tag PlayerName verified',
  '/announce Owner event: double rewards live now!',
];

export function AdminPanelModal({
  open,
  onClose,
  profile,
  authToken,
  onOwnerAccountUpdated,
}: AdminPanelModalProps) {
  const [players, setPlayers] = useState<AdminPlayerSummary[]>([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [busy, setBusy] = useState(false);
  const [target, setTarget] = useState<string>('@all');
  const [superbsAmount, setSuperbsAmount] = useState('5000');
  const [selectedPass, setSelectedPass] = useState('super-pass');
  const [selectedAvatar, setSelectedAvatar] = useState('all');
  const [selectedPresetTag, setSelectedPresetTag] = useState('verified');
  const [customTagInput, setCustomTagInput] = useState('');
  const [cashAmount, setCashAmount] = useState('5000');
  const [selectedWeapon, setSelectedWeapon] = useState('all');
  const [announcementText, setAnnouncementText] = useState('');
  const [commandInput, setCommandInput] = useState('');
  const [logs, setLogs] = useState<CommandLogEntry[]>([]);
  const [adminTab, setAdminTab] = useState<'commands' | 'reports'>('commands');
  const [playerReports, setPlayerReports] = useState<AdminPlayerReport[]>([]);
  const [bugReports, setBugReports] = useState<AdminBugReport[]>([]);

  const shopAvatars = AVATAR_CATALOG.filter((a) => !a.ownerOnly);

  const appendLog = useCallback((ok: boolean, text: string) => {
    setLogs((prev) => [
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        ok,
        text,
        time: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', second: '2-digit'}),
      },
      ...prev.slice(0, 29),
    ]);
  }, []);

  const fetchPlayers = useCallback(async () => {
    setLoadingPlayers(true);
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/admin/players', {
        credentials: 'include',
        headers,
      });
      const data = (await res.json()) as {error?: string; players?: AdminPlayerSummary[]};
      if (!res.ok) {
        appendLog(false, data.error || 'Failed to load player directory.');
        return;
      }
      if (Array.isArray(data.players)) {
        setPlayers(data.players);
      }
    } catch {
      appendLog(false, 'Network error while fetching players.');
    } finally {
      setLoadingPlayers(false);
    }
  }, [appendLog, authToken]);

  const fetchReports = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/admin/reports', {
        credentials: 'include',
        headers,
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        playerReports?: AdminPlayerReport[];
        bugReports?: AdminBugReport[];
      };
      if (Array.isArray(data.playerReports)) setPlayerReports(data.playerReports);
      if (Array.isArray(data.bugReports)) setBugReports(data.bugReports);
    } catch {
      // Ignore transient errors
    }
  }, [authToken]);

  useEffect(() => {
    if (!open || profile.role !== 'owner') return;
    fetchPlayers();
    fetchReports();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fetchPlayers, fetchReports, onClose, open, profile.role]);

  if (!open || profile.role !== 'owner') return null;

  const runCommand = async (payload: Record<string, unknown>) => {
    setBusy(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SuperStudios',
      };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/admin/command', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        error?: string;
        summary?: string;
        players?: AdminPlayerSummary[];
        ownerAccount?: AuthAccountPayload;
      };
      if (!res.ok) {
        appendLog(false, data.error || 'Command failed.');
        return;
      }
      if (data.summary) appendLog(true, data.summary);
      if (Array.isArray(data.players)) setPlayers(data.players);
      if (data.ownerAccount) onOwnerAccountUpdated(data.ownerAccount);
    } catch {
      appendLog(false, 'Network error while executing command.');
    } finally {
      setBusy(false);
    }
  };

  const handleConsoleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const line = commandInput.trim();
    if (!line) return;

    if (line.toLowerCase() === '/help' || line.toLowerCase() === 'help') {
      appendLog(
        true,
        'Commands: /give tag <player|@all> <tag> | /remove tag <player|@all> <tag|all> | /give verified <player|@all> | /give superbs <player|@all> <amt> | /set superbs <player|@all> <amt> | /give pass <player|@all> <vip|premium|super|all> | /give avatar <player|@all> <id|all> | /give cash <player|@all> <amt> | /give weapon <player|@all> <id|all> | /give all <player|@all> | /announce <text> | /clearchat'
      );
      setCommandInput('');
      return;
    }

    setCommandInput('');
    void runCommand({commandLine: line});
  };

  const selectedPlayerObj =
    target === '@all' ? null : players.find((p) => p.id === target || p.username === target) ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-panel-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04060e]/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-xl border border-amber-500/40 bg-[#0d1224] p-6 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg border border-amber-400/50 bg-amber-500/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-amber-300" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="admin-panel-title" className="font-display text-xl font-bold text-white">
                  Owner Admin Panel
                </h2>
                <OwnerTag />
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Grant Superbs, permanent Game Passes, Avatars, Shootout arsenal, or run live commands for any player.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                fetchPlayers();
                fetchReports();
              }}
              disabled={loadingPlayers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900/70 hover:border-slate-500 text-xs font-medium text-slate-200 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingPlayers ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Panel"
              className="p-2 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Admin Panel Tabs */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
          <button
            type="button"
            onClick={() => setAdminTab('commands')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              adminTab === 'commands'
                ? 'bg-amber-500 text-slate-950'
                : 'border border-slate-800 bg-[#090d1b] text-slate-300 hover:text-white'
            }`}
          >
            Commands &amp; Gifts
          </button>
          <button
            type="button"
            onClick={() => {
              setAdminTab('reports');
              fetchReports();
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              adminTab === 'reports'
                ? 'bg-rose-600 text-white'
                : 'border border-slate-800 bg-[#090d1b] text-slate-300 hover:text-white'
            }`}
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Reports Inbox (
              {playerReports.filter((r) => r.status === 'open').length +
                bugReports.filter((r) => r.status === 'open').length}{' '}
              open)
            </span>
          </button>
        </div>

        {adminTab === 'reports' ? (
          <div className="mt-5 space-y-6">
            {/* Player Reports */}
            <div className="rounded-xl border border-rose-500/35 bg-[#090d1b] p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <Flag className="w-4 h-4 text-rose-400" aria-hidden="true" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-rose-200">
                    Player Reports ({playerReports.length})
                  </h3>
                </div>
              </div>
              {playerReports.length === 0 ? (
                <p className="text-xs text-slate-400">No player reports submitted yet.</p>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {playerReports.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-3 rounded-lg border border-slate-800 bg-[#0d1224] space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-white">Target: {rep.targetUsername}</span>
                          <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-rose-200 text-[11px]">
                            {rep.reason}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            by {rep.reporterUsername}
                            {rep.roomId ? ` · room: ${rep.roomId}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={rep.status}
                            aria-label={`Status for report ${rep.id}`}
                            onChange={async (e) => {
                              const headers: Record<string, string> = {
                                'Content-Type': 'application/json',
                                'X-Requested-With': 'SuperStudios',
                              };
                              if (authToken) headers.Authorization = `Bearer ${authToken}`;
                              const res = await fetch(`/api/admin/reports/${encodeURIComponent(rep.id)}`, {
                                method: 'PATCH',
                                credentials: 'include',
                                headers,
                                body: JSON.stringify({status: e.target.value}),
                              });
                              if (res.ok) {
                                const data = (await res.json()) as {
                                  playerReports?: AdminPlayerReport[];
                                  bugReports?: AdminBugReport[];
                                };
                                if (data.playerReports) setPlayerReports(data.playerReports);
                                if (data.bugReports) setBugReports(data.bugReports);
                              }
                            }}
                            className="px-2 py-1 rounded border border-slate-700 bg-[#090d1b] text-[11px] text-white"
                          >
                            <option value="open">Open</option>
                            <option value="reviewed">Reviewed</option>
                            <option value="resolved">Resolved</option>
                          </select>
                          <button
                            type="button"
                            aria-label={`Delete report ${rep.id}`}
                            onClick={async () => {
                              const headers: Record<string, string> = {
                                'X-Requested-With': 'SuperStudios',
                              };
                              if (authToken) headers.Authorization = `Bearer ${authToken}`;
                              const res = await fetch(`/api/admin/reports/${encodeURIComponent(rep.id)}`, {
                                method: 'DELETE',
                                credentials: 'include',
                                headers,
                              });
                              if (res.ok) {
                                const data = (await res.json()) as {
                                  playerReports?: AdminPlayerReport[];
                                  bugReports?: AdminBugReport[];
                                };
                                if (data.playerReports) setPlayerReports(data.playerReports);
                                if (data.bugReports) setBugReports(data.bugReports);
                              }
                            }}
                            className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{rep.details}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bug Reports */}
            <div className="rounded-xl border border-amber-500/35 bg-[#090d1b] p-4">
              <div className="flex items-center gap-2 mb-3">
                <Bug className="w-4 h-4 text-amber-300" aria-hidden="true" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">
                  Bug Reports ({bugReports.length})
                </h3>
              </div>
              {bugReports.length === 0 ? (
                <p className="text-xs text-slate-400">No bug reports submitted yet.</p>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {bugReports.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-3 rounded-lg border border-slate-800 bg-[#0d1224] space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-white">{rep.title}</span>
                          <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-200 text-[11px]">
                            {rep.category}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            by {rep.reporterUsername}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={rep.status}
                            aria-label={`Status for bug ${rep.id}`}
                            onChange={async (e) => {
                              const headers: Record<string, string> = {
                                'Content-Type': 'application/json',
                                'X-Requested-With': 'SuperStudios',
                              };
                              if (authToken) headers.Authorization = `Bearer ${authToken}`;
                              const res = await fetch(`/api/admin/reports/${encodeURIComponent(rep.id)}`, {
                                method: 'PATCH',
                                credentials: 'include',
                                headers,
                                body: JSON.stringify({status: e.target.value}),
                              });
                              if (res.ok) {
                                const data = (await res.json()) as {
                                  playerReports?: AdminPlayerReport[];
                                  bugReports?: AdminBugReport[];
                                };
                                if (data.playerReports) setPlayerReports(data.playerReports);
                                if (data.bugReports) setBugReports(data.bugReports);
                              }
                            }}
                            className="px-2 py-1 rounded border border-slate-700 bg-[#090d1b] text-[11px] text-white"
                          >
                            <option value="open">Open</option>
                            <option value="reviewed">Reviewed</option>
                            <option value="resolved">Resolved</option>
                          </select>
                          <button
                            type="button"
                            aria-label={`Delete bug report ${rep.id}`}
                            onClick={async () => {
                              const headers: Record<string, string> = {
                                'X-Requested-With': 'SuperStudios',
                              };
                              if (authToken) headers.Authorization = `Bearer ${authToken}`;
                              const res = await fetch(`/api/admin/reports/${encodeURIComponent(rep.id)}`, {
                                method: 'DELETE',
                                credentials: 'include',
                                headers,
                              });
                              if (res.ok) {
                                const data = (await res.json()) as {
                                  playerReports?: AdminPlayerReport[];
                                  bugReports?: AdminBugReport[];
                                };
                                if (data.playerReports) setPlayerReports(data.playerReports);
                                if (data.bugReports) setBugReports(data.bugReports);
                              }
                            }}
                            className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{rep.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>

        {/* Target Player Picker */}
        <div className="mt-5 rounded-xl border border-slate-800 bg-[#090d1b] p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-blue-400" aria-hidden="true" />
              <label htmlFor="admin-target-select" className="text-xs font-semibold text-white">
                Target Player ({players.length} registered)
              </label>
            </div>

            <select
              id="admin-target-select"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="w-full sm:w-80 px-3 py-2 rounded-lg border border-slate-700 bg-[#0d1224] text-xs font-medium text-white focus:outline-none focus:border-amber-400"
            >
              <option value="@all">@all — Everyone ({players.length} accounts)</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.username} {p.role === 'owner' ? '[Owner]' : ''} · {p.superbs.toLocaleString()} Superbs
                </option>
              ))}
            </select>
          </div>

          {selectedPlayerObj && (
            <div className="mt-3 pt-3 border-t border-slate-800/80 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <AvatarPortrait
                    avatarId={selectedPlayerObj.equippedAvatarId}
                    size="sm"
                    className="!w-8 !h-8 !rounded-md"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-white">{selectedPlayerObj.username}</span>
                      {selectedPlayerObj.role === 'owner' && <OwnerTag compact />}
                      <PlayerTags tags={selectedPlayerObj.tags} compact />
                      <PassBadges ownedPasses={selectedPlayerObj.ownedPasses} compact />
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {selectedPlayerObj.unlockedAvatarIds.length} avatars ·{' '}
                      {selectedPlayerObj.shootoutOwnedWeapons.length} Shootout weapons ·{' '}
                      {selectedPlayerObj.friendsCount} friends
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono">
                  <span className="text-amber-300">{selectedPlayerObj.superbs.toLocaleString()} Superbs</span>
                  <span className="text-emerald-300">${selectedPlayerObj.shootoutCash.toLocaleString()} Cash</span>
                </div>
              </div>

              {selectedPlayerObj.tags && selectedPlayerObj.tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-400 mr-1">Active Tags:</span>
                  {selectedPlayerObj.tags.map((tag) => {
                    const lockedOwnerVerified =
                      selectedPlayerObj.role === 'owner' && tag === 'verified';
                    const def = PLAYER_TAG_CATALOG.find((t) => t.id === tag.toLowerCase());
                    return (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-700 bg-[#0d1224] text-[11px] text-slate-200"
                      >
                        <span>{def ? def.label : tag}</span>
                        {!lockedOwnerVerified && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void runCommand({
                                action: 'remove_tag',
                                target: selectedPlayerObj.id,
                                tagId: tag,
                              })
                            }
                            aria-label={`Remove ${def ? def.label : tag} tag from ${selectedPlayerObj.username}`}
                            className="text-slate-400 hover:text-rose-400 cursor-pointer ml-0.5"
                          >
                            <X className="w-3 h-3" aria-hidden="true" />
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Gift Builder Grid */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Superbs */}
          <div className="rounded-xl border border-slate-800 bg-[#090d1b] p-4">
            <div className="flex items-center gap-2 mb-3">
              <Coins className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">
                Give Superbs
              </h3>
            </div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {[500, 2500, 10000, 50000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runCommand({action: 'give_superbs', target, amount: amt})
                  }
                  className="px-2.5 py-1 rounded-md border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-[11px] font-mono text-amber-200 cursor-pointer"
                >
                  +{amt.toLocaleString()}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={10000000}
                value={superbsAmount}
                onChange={(e) => setSuperbsAmount(e.target.value)}
                aria-label="Custom Superbs amount"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-700 bg-[#0d1224] text-xs font-mono text-white focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runCommand({
                    action: 'give_superbs',
                    target,
                    amount: Number(superbsAmount) || 0,
                  })
                }
                className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Give
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runCommand({
                    action: 'set_superbs',
                    target,
                    amount: Number(superbsAmount) || 0,
                  })
                }
                className="px-3 py-2 rounded-lg border border-slate-700 hover:border-slate-500 bg-[#0d1224] text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Set
              </button>
            </div>
          </div>

          {/* Permanent Game Passes */}
          <div className="rounded-xl border border-slate-800 bg-[#090d1b] p-4">
            <div className="flex items-center gap-2 mb-3">
              <Crown className="w-4 h-4 text-violet-300" aria-hidden="true" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-violet-200">
                Grant Permanent Game Passes
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={selectedPass}
                onChange={(e) => setSelectedPass(e.target.value)}
                aria-label="Select Game Pass"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-700 bg-[#0d1224] text-xs text-white focus:outline-none focus:border-violet-400"
              >
                {GAME_PASS_CATALOG.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.price.toLocaleString()} Superbs value)
                  </option>
                ))}
                <option value="all">All 3 Permanent Passes</option>
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runCommand({action: 'give_pass', target, passId: selectedPass})
                }
                className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Grant Pass
              </button>
            </div>
            <p className="mt-2.5 text-[11px] text-slate-400">
              Granted passes save permanently to the recipient&apos;s account and unlock in-game bonuses immediately.
            </p>
          </div>

          {/* Avatars */}
          <div className="rounded-xl border border-slate-800 bg-[#090d1b] p-4">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-sky-300" aria-hidden="true" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-200">
                Unlock Shop Avatars
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={selectedAvatar}
                onChange={(e) => setSelectedAvatar(e.target.value)}
                aria-label="Select Shop Avatar"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-700 bg-[#0d1224] text-xs text-white focus:outline-none focus:border-sky-400"
              >
                <option value="all">All 6 Shop Avatars</option>
                {shopAvatars.map((av) => (
                  <option key={av.id} value={av.id}>
                    {av.name} ({av.price} Superbs)
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runCommand({action: 'give_avatar', target, avatarId: selectedAvatar})
                }
                className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Unlock
              </button>
            </div>
          </div>

          {/* Shootout Cash & Weapons */}
          <div className="rounded-xl border border-slate-800 bg-[#090d1b] p-4">
            <div className="flex items-center gap-2 mb-3">
              <Crosshair className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                Shootout Cash &amp; Weapons
              </h3>
            </div>
            <div className="flex items-center gap-2 mb-2.5">
              <input
                type="number"
                min={1}
                max={1000000}
                value={cashAmount}
                onChange={(e) => setCashAmount(e.target.value)}
                aria-label="Shootout cash amount"
                className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#0d1224] text-xs font-mono text-white"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runCommand({
                    action: 'give_cash',
                    target,
                    amount: Number(cashAmount) || 0,
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Give Cash
              </button>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={selectedWeapon}
                onChange={(e) => setSelectedWeapon(e.target.value)}
                aria-label="Select Shootout weapon"
                className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#0d1224] text-xs text-white"
              >
                {WEAPON_OPTIONS.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runCommand({action: 'give_weapon', target, weaponId: selectedWeapon})
                }
                className="px-3 py-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-bold cursor-pointer shrink-0"
              >
                Unlock Weapon
              </button>
            </div>
          </div>

          {/* Give & Manage Player Tags */}
          <div className="md:col-span-2 rounded-xl border border-sky-500/35 bg-[#090d1b] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-sky-300" aria-hidden="true" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-sky-200">
                  Give &amp; Manage Player Tags
                </h3>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runCommand({action: 'give_tag', target, tagId: 'verified'})
                }
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-sky-400/60 bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 text-[11px] font-bold cursor-pointer"
              >
                <BadgeCheck className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                <span>Give Verified Tag</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center gap-2">
                <select
                  value={selectedPresetTag}
                  onChange={(e) => setSelectedPresetTag(e.target.value)}
                  aria-label="Select preset tag"
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-700 bg-[#0d1224] text-xs text-white focus:outline-none focus:border-sky-400"
                >
                  {PLAYER_TAG_CATALOG.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label} — {t.description}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runCommand({action: 'give_tag', target, tagId: selectedPresetTag})
                  }
                  className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Give Tag
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runCommand({action: 'remove_tag', target, tagId: selectedPresetTag})
                  }
                  className="px-3 py-2 rounded-lg border border-slate-700 hover:border-rose-500/60 bg-[#0d1224] text-xs font-semibold text-slate-300 hover:text-rose-200 cursor-pointer shrink-0"
                >
                  Remove
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={18}
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  placeholder="Custom tag (e.g. Champion, VIP Host)..."
                  aria-label="Custom tag name"
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-700 bg-[#0d1224] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  disabled={busy || !customTagInput.trim()}
                  onClick={() => {
                    const tagVal = customTagInput.trim();
                    if (!tagVal) return;
                    setCustomTagInput('');
                    void runCommand({action: 'give_tag', target, tagId: tagVal});
                  }}
                  className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Give Custom
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* One-Click Everything Bundle + Global Announcement */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 flex flex-col justify-between">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">
                SuperStudios Everything Bundle
              </h3>
              <p className="mt-1 text-[11px] text-amber-100/80 leading-relaxed">
                Gives +25,000 Superbs, all 3 Game Passes, all Shop Avatars, +$25,000 Shootout cash, and all Shootout weapons at once.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runCommand({action: 'give_everything', target})}
              className="mt-3 w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
            >
              Give Everything to {target === '@all' ? 'Everyone' : selectedPlayerObj?.username || target}
            </button>
          </div>

          <div className="md:col-span-7 rounded-xl border border-slate-800 bg-[#090d1b] p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-amber-300" aria-hidden="true" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    Global Game Chat Controls
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runCommand({action: 'clear_chat'})}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-[11px] font-medium text-rose-200 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Clear All Chats</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={announcementText}
                  onChange={(e) => setAnnouncementText(e.target.value)}
                  maxLength={280}
                  placeholder="Broadcast an Owner banner across every active game chat..."
                  aria-label="Global game announcement"
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-700 bg-[#0d1224] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  disabled={busy || !announcementText.trim()}
                  onClick={() => {
                    const msg = announcementText.trim();
                    if (!msg) return;
                    setAnnouncementText('');
                    void runCommand({action: 'announce', message: msg});
                  }}
                  className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Announce
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Slash Command Console */}
        <div className="mt-5 rounded-xl border border-slate-800 bg-[#070913] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Admin Command Console
              </h3>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">Type /help for syntax</span>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-3">
            {COMMAND_EXAMPLES.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => setCommandInput(cmd)}
                className="px-2 py-1 rounded-md border border-slate-800 bg-[#0d1224] hover:border-slate-600 text-[11px] font-mono text-slate-300 cursor-pointer"
              >
                {cmd}
              </button>
            ))}
          </div>

          <form onSubmit={handleConsoleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder='/give superbs PlayerName 5000  or  /give all @all'
              aria-label="Admin slash command input"
              className="flex-1 min-w-0 px-3 py-2.5 rounded-lg border border-slate-700 bg-[#0d1224] text-xs font-mono text-emerald-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              disabled={busy || !commandInput.trim()}
              className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold cursor-pointer shrink-0"
            >
              Run Command
            </button>
          </form>

          {logs.length > 0 && (
            <div className="mt-3 max-h-36 overflow-y-auto space-y-1.5 border-t border-slate-800/80 pt-3">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className={`flex items-start gap-2 text-xs font-mono ${
                    entry.ok ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  <CheckCircle2
                    className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                      entry.ok ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-slate-500 shrink-0">[{entry.time}]</span>
                  <span className="break-words">{entry.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
          </>
        )}
      </div>
    </div>
  );
}
