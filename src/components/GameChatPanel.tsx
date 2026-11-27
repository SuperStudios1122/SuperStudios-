import {useCallback, useEffect, useRef, useState} from 'react';
import {
  Flag,
  Headphones,
  Megaphone,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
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

interface VoicePeerInfo {
  clientId: string;
  username: string;
  role: 'owner' | 'player';
  avatarId: string;
  tags?: string[];
  muted: boolean;
}

interface VoiceSignalPayload {
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

interface GameChatPanelProps {
  roomId: string;
  roomTitle: string;
  playerUsername: string;
  isOwner: boolean;
  authToken?: string | null;
  onAccountUpdated?: (account: AuthAccountPayload) => void;
  onReportPlayer?: (username: string, userId?: string | null, roomId?: string) => void;
  heightClass?: string;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    {urls: 'stun:stun.l.google.com:19302'},
    {urls: 'stun:stun1.l.google.com:19302'},
  ],
};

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
  onReportPlayer,
  heightClass = 'h-[480px] lg:h-[620px]',
}: GameChatPanelProps) {
  const [messages, setMessages] = useState<GameChatMessage[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<PresenceUser[]>([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [draft, setDraft] = useState('');
  const [showPlayers, setShowPlayers] = useState(false);

  // Voice Chat state
  const [myClientId, setMyClientId] = useState<string | null>(null);
  const [voiceJoined, setVoiceJoined] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceDeafened, setVoiceDeafened] = useState(false);
  const [voicePeers, setVoicePeers] = useState<VoicePeerInfo[]>([]);
  const [voiceError, setVoiceError] = useState('');
  const [micLevel, setMicLevel] = useState(0);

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

  // Voice refs
  const myClientIdRef = useRef<string | null>(null);
  myClientIdRef.current = myClientId;
  const voiceJoinedRef = useRef(voiceJoined);
  voiceJoinedRef.current = voiceJoined;
  const voiceMutedRef = useRef(voiceMuted);
  voiceMutedRef.current = voiceMuted;
  const voiceDeafenedRef = useRef(voiceDeafened);
  voiceDeafenedRef.current = voiceDeafened;
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const remoteAudioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number | null>(null);

  const closePeerConnection = useCallback((peerId: string) => {
    const pc = peerConnectionsRef.current.get(peerId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.close();
      peerConnectionsRef.current.delete(peerId);
    }
    pendingIceRef.current.delete(peerId);
    const audioEl = remoteAudioElsRef.current.get(peerId);
    if (audioEl) {
      audioEl.pause();
      audioEl.srcObject = null;
      remoteAudioElsRef.current.delete(peerId);
    }
  }, []);

  const stopMicLevelMeter = useCallback(() => {
    if (meterRafRef.current !== null) {
      window.cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const cleanupVoiceSession = useCallback(
    (notifyServer = true) => {
      if (notifyServer && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({type: 'voice:leave'}));
      }
      for (const peerId of Array.from(peerConnectionsRef.current.keys())) {
        closePeerConnection(peerId);
      }
      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          track.stop();
        }
        localStreamRef.current = null;
      }
      stopMicLevelMeter();
      setVoiceJoined(false);
      setVoiceMuted(false);
    },
    [closePeerConnection, stopMicLevelMeter]
  );

  const getOrCreatePeerConnection = useCallback(
    (remoteClientId: string): RTCPeerConnection => {
      const existing = peerConnectionsRef.current.get(remoteClientId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peerConnectionsRef.current.set(remoteClientId, pc);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (ev) => {
        if (!ev.candidate) return;
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'voice:signal',
              targetClientId: remoteClientId,
              signal: {candidate: ev.candidate.toJSON()},
            })
          );
        }
      };

      pc.ontrack = (ev) => {
        const stream = ev.streams[0];
        if (!stream) return;
        let audioEl = remoteAudioElsRef.current.get(remoteClientId);
        if (!audioEl) {
          audioEl = new Audio();
          audioEl.autoplay = true;
          audioEl.setAttribute('playsinline', 'true');
          remoteAudioElsRef.current.set(remoteClientId, audioEl);
        }
        audioEl.srcObject = stream;
        audioEl.muted = voiceDeafenedRef.current;
        audioEl.play().catch(() => {});
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeerConnection(remoteClientId);
        }
      };

      return pc;
    },
    [closePeerConnection]
  );

  const initiateOfferToPeer = useCallback(
    async (remoteClientId: string) => {
      if (!voiceJoinedRef.current || !localStreamRef.current) return;
      try {
        const pc = getOrCreatePeerConnection(remoteClientId);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN && pc.localDescription) {
          ws.send(
            JSON.stringify({
              type: 'voice:signal',
              targetClientId: remoteClientId,
              signal: {sdp: pc.localDescription},
            })
          );
        }
      } catch {
        // Ignore transient negotiation errors
      }
    },
    [getOrCreatePeerConnection]
  );

  const handleVoiceSignal = useCallback(
    async (fromClientId: string, signal: VoiceSignalPayload) => {
      if (!voiceJoinedRef.current || !localStreamRef.current) return;
      try {
        const pc = getOrCreatePeerConnection(fromClientId);
        if (signal.sdp) {
          const isOffer = signal.sdp.type === 'offer';
          const myId = myClientIdRef.current || '';
          const polite = myId < fromClientId;
          const offerCollision = isOffer && pc.signalingState !== 'stable';
          if (offerCollision && !polite) {
            return;
          }
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          const queued = pendingIceRef.current.get(fromClientId);
          if (queued) {
            pendingIceRef.current.delete(fromClientId);
            for (const c of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
            }
          }
          if (isOffer) {
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            const ws = wsRef.current;
            if (ws && ws.readyState === WebSocket.OPEN && pc.localDescription) {
              ws.send(
                JSON.stringify({
                  type: 'voice:signal',
                  targetClientId: fromClientId,
                  signal: {sdp: pc.localDescription},
                })
              );
            }
          }
        } else if (signal.candidate) {
          if (pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => {});
          } else {
            const list = pendingIceRef.current.get(fromClientId) ?? [];
            list.push(signal.candidate);
            pendingIceRef.current.set(fromClientId, list);
          }
        }
      } catch {
        // Ignore malformed or stale signal packets
      }
    },
    [getOrCreatePeerConnection]
  );

  // Sync mute state of all remote audio tags when Deafen toggles
  useEffect(() => {
    for (const audioEl of remoteAudioElsRef.current.values()) {
      audioEl.muted = voiceDeafened;
    }
  }, [voiceDeafened]);

  useEffect(() => {
    seenIdsRef.current = new Set();
    setMessages([]);
    setOnlineUsers([]);
    setOnlineCount(0);
    setVoicePeers([]);
    cleanupVoiceSession(false);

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
          clientId?: string;
          roomId?: string;
          messages?: GameChatMessage[];
          message?: GameChatMessage;
          onlineCount?: number;
          users?: PresenceUser[];
          peers?: VoicePeerInfo[];
          fromClientId?: string;
          signal?: VoiceSignalPayload;
          account?: AuthAccountPayload;
        };
        try {
          data = JSON.parse(String(event.data));
        } catch {
          return;
        }

        if (data.type === 'chat:welcome' && typeof data.clientId === 'string') {
          setMyClientId(data.clientId);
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

        if (data.type === 'voice:peers' && data.roomId === roomIdRef.current) {
          setVoicePeers(Array.isArray(data.peers) ? data.peers : []);
          return;
        }

        if (data.type === 'voice:peer-joined' && data.roomId === roomIdRef.current && data.clientId) {
          void initiateOfferToPeer(data.clientId);
          return;
        }

        if (data.type === 'voice:peer-left' && data.roomId === roomIdRef.current && data.clientId) {
          closePeerConnection(data.clientId);
          return;
        }

        if (
          data.type === 'voice:signal' &&
          data.roomId === roomIdRef.current &&
          data.fromClientId &&
          data.signal
        ) {
          void handleVoiceSignal(data.fromClientId, data.signal);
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
        cleanupVoiceSession(false);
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
      cleanupVoiceSession(false);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [cleanupVoiceSession, closePeerConnection, handleVoiceSignal, initiateOfferToPeer, roomId]);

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

  const startMicLevelMeter = (stream: MediaStream) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (!audioCtxRef.current) return;
        if (voiceMutedRef.current) {
          setMicLevel(0);
        } else {
          analyser.getByteTimeDomainData(dataArray);
          let peak = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const diff = Math.abs(dataArray[i] - 128);
            if (diff > peak) peak = diff;
          }
          setMicLevel(Math.min(100, Math.round((peak / 48) * 100)));
        }
        meterRafRef.current = window.requestAnimationFrame(tick);
      };
      meterRafRef.current = window.requestAnimationFrame(tick);
    } catch {
      // Optional meter
    }
  };

  const handleJoinVoice = async () => {
    setVoiceError('');
    if (status !== 'connected' || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setVoiceError('Wait for chat to connect before joining voice chat.');
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setVoiceError('Microphone voice chat is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      localStreamRef.current = stream;
      setVoiceJoined(true);
      voiceJoinedRef.current = true;
      setVoiceMuted(false);
      voiceMutedRef.current = false;
      startMicLevelMeter(stream);
      wsRef.current.send(JSON.stringify({type: 'voice:join', muted: false}));
    } catch {
      setVoiceError('Microphone permission denied or no mic detected. Allow mic access to talk.');
    }
  };

  const handleToggleMute = () => {
    if (!localStreamRef.current) return;
    const nextMuted = !voiceMuted;
    for (const track of localStreamRef.current.getAudioTracks()) {
      track.enabled = !nextMuted;
    }
    setVoiceMuted(nextMuted);
    voiceMutedRef.current = nextMuted;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({type: 'voice:mute', muted: nextMuted}));
    }
  };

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
      className={`flex flex-col ${heightClass} rounded-xl border border-slate-800 bg-[#0b1020] overflow-hidden`}
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-800 bg-[#0d1224] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-white truncate">Game Chat &amp; Voice</h3>
            <p className="text-[11px] text-slate-400 truncate">{roomTitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowPlayers((p) => !p)}
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-slate-800 bg-slate-900/80 hover:border-slate-600 text-[11px] font-medium text-slate-200 cursor-pointer shrink-0"
          title="View players in this room"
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

      {/* Live Voice Chat Bar */}
      <div className="px-3 py-2 border-b border-slate-800 bg-[#080d1a] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Headphones
              className={`w-3.5 h-3.5 shrink-0 ${
                voiceJoined ? 'text-emerald-400' : 'text-slate-400'
              }`}
              aria-hidden="true"
            />
            <span className="text-[11px] font-semibold text-slate-200 truncate">
              Voice Chat ({voicePeers.length})
            </span>
            {voiceJoined && !voiceMuted && (
              <div
                className="w-10 h-1.5 rounded-full bg-slate-800 overflow-hidden"
                aria-label="Microphone activity level"
              >
                <div
                  className="h-full bg-emerald-400 transition-all duration-75"
                  style={{width: `${Math.max(8, micLevel)}%`}}
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {voiceJoined ? (
              <>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={voiceMuted ? 'Unmute microphone' : 'Mute microphone'}
                  title={voiceMuted ? 'Unmute Mic' : 'Mute Mic'}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer border ${
                    voiceMuted
                      ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                      : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                  }`}
                >
                  {voiceMuted ? (
                    <MicOff className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <Mic className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{voiceMuted ? 'Muted' : 'Mic On'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setVoiceDeafened((d) => !d)}
                  aria-label={voiceDeafened ? 'Unmute voice audio' : 'Mute incoming voice audio'}
                  title={voiceDeafened ? 'Hear Players' : 'Deafen Audio'}
                  className={`p-1.5 rounded-md border cursor-pointer ${
                    voiceDeafened
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                  }`}
                >
                  {voiceDeafened ? (
                    <VolumeX className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-3 h-3" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => cleanupVoiceSession(true)}
                  aria-label="Leave voice chat"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer"
                >
                  <PhoneOff className="w-3 h-3" aria-hidden="true" />
                  <span>Leave</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleJoinVoice}
                disabled={status !== 'connected'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-[11px] font-semibold cursor-pointer"
              >
                <PhoneCall className="w-3 h-3" aria-hidden="true" />
                <span>Join Voice</span>
              </button>
            )}
          </div>
        </div>

        {voiceError && (
          <p role="alert" className="text-[11px] text-rose-300 leading-snug">
            {voiceError}
          </p>
        )}

        {voicePeers.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {voicePeers.map((peer) => (
              <div
                key={peer.clientId}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-emerald-500/35 bg-emerald-500/10 text-[11px] text-emerald-100"
              >
                <AvatarPortrait avatarId={peer.avatarId} size="sm" className="!w-4 !h-4 !rounded" />
                <span>{peer.username}</span>
                {peer.muted ? (
                  <MicOff className="w-2.5 h-2.5 text-rose-300" aria-hidden="true" />
                ) : (
                  <Mic className="w-2.5 h-2.5 text-emerald-300" aria-hidden="true" />
                )}
              </div>
            ))}
          </div>
        )}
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
              {onlineUsers.map((u) => {
                const isSelf = u.clientId === myClientId || u.username === playerUsername;
                return (
                  <div
                    key={u.clientId}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-slate-800 bg-[#0d1224] text-[11px] text-slate-200"
                  >
                    <AvatarPortrait avatarId={u.avatarId} size="sm" className="!w-4 !h-4 !rounded" />
                    <span>{u.username}</span>
                    {u.role === 'owner' && <OwnerTag compact />}
                    <PlayerTags tags={u.tags} compact />
                    {onReportPlayer && !isSelf && (
                      <button
                        type="button"
                        onClick={() => onReportPlayer(u.username, null, roomId)}
                        aria-label={`Report ${u.username}`}
                        title={`Report ${u.username}`}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer ml-0.5"
                      >
                        <Flag className="w-2.5 h-2.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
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
              Say hello or click Join Voice to talk live with players in this room.
              {isOwner ? ' Tip: Owners can send /announce <message> globally.' : ''}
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

            const isSelf = msg.senderName === playerUsername;

            return (
              <div key={msg.id} className="group flex items-start gap-2">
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
                    {onReportPlayer && !isSelf && (
                      <button
                        type="button"
                        onClick={() => onReportPlayer(msg.senderName, msg.senderId, roomId)}
                        aria-label={`Report ${msg.senderName}`}
                        title={`Report ${msg.senderName}`}
                        className="opacity-70 group-hover:opacity-100 text-slate-500 hover:text-rose-400 cursor-pointer ml-auto"
                      >
                        <Flag className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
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
      <form onSubmit={handleSend} className="p-2.5 border-t border-slate-800 bg-[#0d1224]">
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
