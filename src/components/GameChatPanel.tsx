import {useEffect, useRef, useState} from 'react';
import {Megaphone, MessageSquare, Send, Users} from 'lucide-react';
import type {AuthAccountPayload} from './AuthModal';
import {AvatarPortrait} from './AvatarPortrait';
import {OwnerTag} from './OwnerTag';
import {PassBadges} from './PassBadges';
import {PlayerTags} from './PlayerTags';

export interface GameChatMessage {
  id: string;
  roomId: string;
  kind: 'chat' | 'system' | 'announcement';
  senderId: string | null;
  senderName: string;
  senderRole: 'owner' | 'player';
  avatarId: string;
  ownedPasses: string[];
  senderTags?: string[];
  text: string;
  createdAt: string;
}

interface PresenceUser {
  clientId: string;
  username: string;
  role: 'owner' | 'player';
  avatarId: string;
  ownedPasses: string[];
  tags?: string[];
}

interface GameChatPanelProps {
  roomId: string;
  roomTitle: string;
  playerUsername: string;
  isOwner: boolean;
  authToken?: string | null;
  onAccountUpdated?: (account: AuthAccountPayload) => void;
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  } catch {
    return '';
  }
}

export function GameChatPanel({
  roomId,
  roomTitle,
  playerUsername,
  isOwner,
  authToken,
  onAccountUpdated,
}: GameChatPanelProps) {
  const [messages, setMessages] = useState<GameChatMessage[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<PresenceUser[]>([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [draft, setDraft] = useState('');
  const [showPlayers, setShowPlayers] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const roomIdRef = useRef(roomId);
  roomIdRef.current = roomId;
  const usernameRef = useRef(playerUsername);
  usernameRef.current = playerUsername;
  const authTokenRef = useRef(authToken);
  authTokenRef.current = authToken;
  const onAccountUpdatedRef = useRef(onAccountUpdated);
  onAccountUpdatedRef.current = onAccountUpdated;

  useEffect(() => {
    seenIdsRef.current = new Set();
    setMessages([]);
    setOnlineUsers([]);
    setOnlineCount(0);

    let disposed = false;
    let retryMs = 900;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/chat`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        retryMs = 900;
        setStatus('connected');
        if (authTokenRef.current) {
          ws.send(JSON.stringify({type: 'chat:auth', token: authTokenRef.current}));
        }
        ws.send(
          JSON.stringify({
            type: 'chat:join',
            roomId: roomIdRef.current,
            guestName: usernameRef.current,
          })
        );
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        let data: {
          type?: string;
          roomId?: string;
          messages?: GameChatMessage[];
          message?: GameChatMessage;
          onlineCount?: number;
          users?: PresenceUser[];
          account?: AuthAccountPayload;
        };
        try {
          data = JSON.parse(String(event.data));
        } catch {
          return;
        }

        if (data.type === 'account:updated' && data.account) {
          onAccountUpdatedRef.current?.(data.account);
          return;
        }

        if (data.type === 'chat:history' && data.roomId === roomIdRef.current && Array.isArray(data.messages)) {
          const nextSeen = new Set<string>();
          const deduped: GameChatMessage[] = [];
          for (const m of data.messages) {
            if (!m?.id || nextSeen.has(m.id)) continue;
            nextSeen.add(m.id);
            deduped.push(m);
          }
          seenIdsRef.current = nextSeen;
          setMessages(deduped);
          return;
        }

        if (data.type === 'chat:message' && data.message && data.message.roomId === roomIdRef.current) {
          const incoming = data.message;
          if (seenIdsRef.current.has(incoming.id)) return;
          seenIdsRef.current.add(incoming.id);
          setMessages((prev) => [...prev.slice(-59), incoming]);
          return;
        }

        if (data.type === 'chat:presence' && data.roomId === roomIdRef.current) {
          setOnlineCount(typeof data.onlineCount === 'number' ? data.onlineCount : 0);
          setOnlineUsers(Array.isArray(data.users) ? data.users : []);
          return;
        }

        if (data.type === 'chat:cleared' && data.roomId === roomIdRef.current) {
          seenIdsRef.current.clear();
          setMessages([]);
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (disposed) return;
        setStatus('reconnecting');
        reconnectTimer = window.setTimeout(() => {
          retryMs = Math.min(5000, Math.round(retryMs * 1.5));
          connect();
        }, retryMs);
      };
    };

    setStatus('connecting');
    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [roomId]);

  // Re-join room cleanly if logged-in identity changes while game stays open
  useEffect(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      if (authToken) {
        ws.send(JSON.stringify({type: 'chat:auth', token: authToken}));
      }
      ws.send(
        JSON.stringify({
          type: 'chat:join',
          roomId,
          guestName: playerUsername,
        })
      );
    }
  }, [authToken, playerUsername, roomId]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
  }, [messages.length]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    const ws = wsRef.current;
    if (!text || !ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({type: 'chat:send', text}));
    setDraft('');
  };

  return (
    <aside
      aria-label={`${roomTitle} live chat`}
      className="flex flex-col h-[480px] lg:h-[620px] rounded-xl border border-slate-800 bg-[#0b1020] overflow-hidden"
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-800 bg-[#0d1224] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-white truncate">Game Chat</h3>
            <p className="text-[11px] text-slate-400 truncate">{roomTitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowPlayers((p) => !p)}
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-slate-800 bg-slate-900/80 hover:border-slate-600 text-[11px] font-medium text-slate-200 cursor-pointer shrink-0"
          title="View players in this game chat"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              status === 'connected'
                ? 'bg-emerald-400'
                : status === 'connecting'
                ? 'bg-amber-400 animate-pulse'
                : 'bg-rose-400 animate-pulse'
            }`}
            aria-hidden="true"
          />
          <Users className="w-3 h-3 text-slate-400" aria-hidden="true" />
          <span className="font-mono tabular-nums">{onlineCount}</span>
        </button>
      </div>

      {/* Collapsible Online Roster */}
      {showPlayers && (
        <div className="px-3 py-2 border-b border-slate-800 bg-[#090d1b] max-h-28 overflow-y-auto">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Online in {roomTitle}
          </p>
          {onlineUsers.length === 0 ? (
            <p className="text-[11px] text-slate-500">Connecting...</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {onlineUsers.map((u) => (
                <div
                  key={u.clientId}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-slate-800 bg-[#0d1224] text-[11px] text-slate-200"
                >
                  <AvatarPortrait avatarId={u.avatarId} size="sm" className="!w-4 !h-4 !rounded" />
                  <span>{u.username}</span>
                  {u.role === 'owner' && <OwnerTag compact />}
                  <PlayerTags tags={u.tags} compact />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <MessageSquare className="w-7 h-7 text-slate-700 mb-2" aria-hidden="true" />
            <p className="text-xs font-medium text-slate-300">No messages in {roomTitle} yet</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Say hello to other players inside this game.
              {isOwner ? ' Tip: Owners can also send /announce <message> globally.' : ''}
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.kind === 'announcement') {
              return (
                <div
                  key={msg.id}
                  className="rounded-lg border border-amber-500/45 bg-amber-500/12 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 font-bold text-amber-200">
                      <Megaphone className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                      <span>Owner Announcement · {msg.senderName}</span>
                    </span>
                    <span className="text-[10px] text-amber-300/70 font-mono">
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>
                  <p className="text-amber-50 leading-snug break-words">{msg.text}</p>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex items-start gap-2">
                <AvatarPortrait
                  avatarId={msg.avatarId}
                  size="sm"
                  className="!w-7 !h-7 !rounded-md shrink-0 mt-0.5"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`text-xs font-semibold ${
                        msg.senderRole === 'owner' ? 'text-amber-200' : 'text-white'
                      }`}
                    >
                      {msg.senderName}
                    </span>
                    {msg.senderRole === 'owner' && <OwnerTag compact />}
                    <PlayerTags tags={msg.senderTags} compact />
                    <PassBadges ownedPasses={msg.ownedPasses} compact />
                    <span className="text-[10px] text-slate-500 font-mono">
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-200 leading-relaxed break-words">
                    {msg.text}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Input Composer */}
      <form
        onSubmit={handleSend}
        className="p-2.5 border-t border-slate-800 bg-[#0d1224]"
      >
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                inputRef.current?.blur();
                return;
              }
              e.stopPropagation();
            }}
            onKeyUp={(e) => e.stopPropagation()}
            maxLength={280}
            placeholder={
              status === 'connected'
                ? isOwner
                  ? 'Chat or /announce <msg>...'
                  : `Message ${roomTitle}...`
                : 'Connecting to chat...'
            }
            aria-label="In-game chat message"
            className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-700/90 bg-[#070913] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={status !== 'connected' || !draft.trim()}
            aria-label="Send chat message"
            className="p-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </form>
    </aside>
  );
}
