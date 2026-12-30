import { createFileRoute } from "@tanstack/react-router";
import type { User } from "firebase/auth";
import {
  Bot,
  Check,
  Copy,
  Crown,
  LogOut,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FaceCard, SuitIcon, UnoFace } from "@/components/baazi/cards";
import {
  RemoteAudioPlayer,
  TableChatPanel,
  VoiceCallControls,
  type ChatMessage,
} from "@/components/baazi/comms-panel";
import { TurupTable } from "@/components/baazi/turup-table";
import { UnoTable } from "@/components/baazi/uno-table";
import {
  ensureUserProfile,
  recordMatchResult,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuthState,
  type UserProfile,
} from "@/lib/firebase";
import {
  applyTurup,
  botPlay,
  botTrump,
  freshRubber,
  toTurupModel,
  type SeatKind as TurupSeatKind,
  type Suit,
  type TurupAct,
  type TurupModel,
  type TurupState,
} from "@/lib/games/turup";
import {
  applyUno,
  botStep,
  newMatch,
  toUnoModel,
  type SeatKind as UnoSeatKind,
  type UColor,
  type UnoAct,
  type UnoModel,
  type UnoState,
} from "@/lib/games/uno";
import { P2PRoom, type PeerInfo } from "@/lib/multiplayer";
import {
  playCardSnap,
  playDrawSound,
  playUnoChime,
  playWinFanfare,
  setSoundMuted,
} from "@/lib/sound";

export const Route = createFileRoute("/")({
  component: BaaziApp,
});

type GameKind = "turup" | "uno";
type GameAct = TurupAct | UnoAct;
type GameState = { kind: "turup"; state: TurupState } | { kind: "uno"; state: UnoState };
type GameModel = TurupModel | UnoModel;

type WireMsg =
  | { t: "state"; seq: number; models: Record<string, GameModel> }
  | { t: "act"; act: GameAct }
  | { t: "chat"; msg: ChatMessage }
  | { t: "backToLobby" };

const BOT_NAMES = ["Sam", "Maya", "Alex", "Zoe", "Leo", "Mia", "Noah", "Elena", "Liam", "Sophia"];

function makeId(len = 6): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function getInitialRoomFromUrl(): string {
  if (typeof window === "undefined") return "";
  const raw = new URLSearchParams(window.location.search).get("room") ?? "";
  return raw.replace(/[^a-zA-Z0-9_-]/g, "").toUpperCase().slice(0, 12);
}

function loadPlayerName(fallback: string): string {
  if (typeof window === "undefined") return fallback;
  try {
    const saved = window.localStorage.getItem("baazi.name")?.trim();
    return saved || fallback;
  } catch {
    return fallback;
  }
}

function BaaziApp() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [playerName, setPlayerName] = useState<string>(() => loadPlayerName("Kabir"));
  const [selectedGame, setSelectedGame] = useState<GameKind>("turup");
  const [modeModalGame, setModeModalGame] = useState<GameKind | null>(null);
  const [unoBotSeats, setUnoBotSeats] = useState<number>(4);
  const [soundOff, setSoundOff] = useState(false);
  const [dailyClaimed, setDailyClaimed] = useState(false);

  // Solo game state
  const [soloState, setSoloState] = useState<GameState | null>(null);

  // Room / P2P state
  const [joinCode, setJoinCode] = useState<string>(() => getInitialRoomFromUrl());
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [selfId] = useState<string>(() => `p_${makeId(8)}`);
  const [peers, setPeers] = useState<PeerInfo[]>([]);
  const [signalingReady, setSignalingReady] = useState(false);
  const [copied, setCopied] = useState(false);

  // Authoritative host state in P2P mode
  const [hostGame, setHostGame] = useState<GameState | null>(null);
  const [seatPeerIds, setSeatPeerIds] = useState<(string | null)[]>([]);
  const [roomModel, setRoomModel] = useState<GameModel | null>(null);

  // Chat & Voice Call state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inCall, setInCall] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  const roomRef = useRef<P2PRoom | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const seqRef = useRef(0);
  const hostGameRef = useRef<GameState | null>(null);
  const seatPeerIdsRef = useRef<(string | null)[]>([]);
  const isHostRef = useRef(false);
  const recordedWinKeyRef = useRef<string | null>(null);

  useEffect(() => {
    hostGameRef.current = hostGame;
  }, [hostGame]);

  useEffect(() => {
    seatPeerIdsRef.current = seatPeerIds;
  }, [seatPeerIds]);

  // Subscribe to Firebase Google Auth
  useEffect(() => {
    const unsub = subscribeAuthState((user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        if (user.displayName) setPlayerName(user.displayName);
        void ensureUserProfile(user)
          .then((p) => setProfile(p))
          .catch(() => {});
      } else {
        setProfile(null);
      }
    });
    return unsub;
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Google sign-in failed";
      if (!message.includes("popup-closed-by-user")) {
        setAuthError(message);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutGoogle();
    } finally {
      setAuthBusy(false);
    }
  };

  const saveName = useCallback((name: string) => {
    setPlayerName(name);
    try {
      window.localStorage.setItem("baazi.name", name);
    } catch {
      // ignore storage failures
    }
  }, []);

  const cleanName = playerName.trim() || "Kabir";

  const toggleSound = () => {
    const next = !soundOff;
    setSoundOff(next);
    setSoundMuted(next);
  };

  // Deterministic host
  const allPeerIds = useMemo(() => {
    const ids = new Set<string>([selfId, ...peers.map((p) => p.id)]);
    return [...ids].sort();
  }, [peers, selfId]);

  const hostId = allPeerIds[0] ?? selfId;
  const isHost = hostId === selfId;

  useEffect(() => {
    isHostRef.current = isHost;
  }, [isHost]);

  const broadcastModels = useCallback(
    (game: GameState, seats: (string | null)[]) => {
      const room = roomRef.current;
      if (!room) return;
      seqRef.current += 1;
      const models: Record<string, GameModel> = {};
      seats.forEach((pid, seatIdx) => {
        if (!pid) return;
        const canAdvance = seatIdx === 0;
        models[pid] =
          game.kind === "turup"
            ? toTurupModel(game.state, seatIdx, { canAdvance })
            : toUnoModel(game.state, seatIdx, { canAdvance });
      });
      if (models[selfId]) setRoomModel(models[selfId]);
      room.send({ t: "state", seq: seqRef.current, models } satisfies WireMsg);
    },
    [selfId],
  );

  const stopLocalVoice = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    roomRef.current?.setAudioStream(null);
    setInCall(false);
    setMicMuted(false);
  }, []);

  const joinVoiceCall = async () => {
    setCallError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCallError("Microphone not supported");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
      roomRef.current?.setAudioStream(stream);
      setInCall(true);
      setMicMuted(false);
    } catch {
      setCallError("Microphone access denied");
    }
  };

  const toggleMicMute = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !micMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
  };

  // P2P Room setup
  useEffect(() => {
    if (!activeRoomCode) return;
    const room = new P2PRoom({
      room: activeRoomCode,
      selfId,
      name: cleanName,
      onConnected: () => setSignalingReady(true),
      onPeersChanged: (nextPeers) => {
        setPeers(nextPeers);
        if (isHostRef.current && hostGameRef.current) {
          broadcastModels(hostGameRef.current, seatPeerIdsRef.current);
        }
      },
      onRemoteStream: (peerId, stream) => {
        setRemoteStreams((prev) => {
          const next = { ...prev };
          if (stream) next[peerId] = stream;
          else delete next[peerId];
          return next;
        });
      },
      onMessage: (from, raw) => {
        if (!raw || typeof raw !== "object") return;
        const msg = raw as WireMsg;
        if (msg.t === "state") {
          const mine = msg.models[selfId];
          if (mine) setRoomModel(mine);
        } else if (msg.t === "chat") {
          setMessages((prev) => [...prev.slice(-99), { ...msg.msg, self: false }]);
        } else if (msg.t === "backToLobby") {
          setRoomModel(null);
          setHostGame(null);
        } else if (msg.t === "act" && isHostRef.current) {
          const current = hostGameRef.current;
          if (!current) return;
          const seatIdx = seatPeerIdsRef.current.indexOf(from);
          if (seatIdx < 0) return;
          const updated: GameState =
            current.kind === "turup"
              ? { kind: "turup", state: applyTurup(current.state, seatIdx, msg.act as TurupAct) }
              : { kind: "uno", state: applyUno(current.state, seatIdx, msg.act as UnoAct) };
          setHostGame(updated);
          broadcastModels(updated, seatPeerIdsRef.current);
        }
      },
    });
    roomRef.current = room;
    if (localStreamRef.current) {
      room.setAudioStream(localStreamRef.current);
    }
    void room.join();

    return () => {
      room.close();
      roomRef.current = null;
      setPeers([]);
      setRemoteStreams({});
      setSignalingReady(false);
      setHostGame(null);
      setRoomModel(null);
    };
  }, [activeRoomCode, cleanName, selfId, broadcastModels]);

  useEffect(() => {
    const initial = getInitialRoomFromUrl();
    if (initial) setActiveRoomCode(initial);
  }, []);

  // Bot turn runner for Solo
  useEffect(() => {
    if (!soloState) return;
    if (soloState.kind === "turup") {
      const s = soloState.state;
      if (s.phase.kind === "trump" && s.kinds[s.caller] === "bot") {
        const timer = window.setTimeout(() => {
          const suit = botTrump(s.hands[s.caller] ?? []);
          playCardSnap();
          setSoloState((prev) =>
            prev?.kind === "turup"
              ? { kind: "turup", state: applyTurup(prev.state, prev.state.caller, { k: "trump", suit }) }
              : prev,
          );
        }, 550);
        return () => window.clearTimeout(timer);
      }
      if (s.phase.kind === "play" && s.kinds[s.turn] === "bot") {
        const timer = window.setTimeout(() => {
          const cardId = botPlay(s, s.turn);
          if (!cardId) return;
          playCardSnap();
          setSoloState((prev) =>
            prev?.kind === "turup"
              ? { kind: "turup", state: applyTurup(prev.state, prev.state.turn, { k: "play", cardId }) }
              : prev,
          );
        }, 550);
        return () => window.clearTimeout(timer);
      }
    } else {
      const s = soloState.state;
      if (s.kinds[s.turn] === "bot" && s.phase.kind !== "roundOver" && s.phase.kind !== "matchOver") {
        const timer = window.setTimeout(() => {
          setSoloState((prev) => {
            if (prev?.kind !== "uno") return prev;
            const next = botStep(prev.state);
            if (next) playCardSnap();
            return next ? { kind: "uno", state: next } : prev;
          });
        }, 550);
        return () => window.clearTimeout(timer);
      }
    }
  }, [soloState]);

  // Bot turn runner for P2P host
  useEffect(() => {
    if (!activeRoomCode || !isHost || !hostGame) return;
    if (hostGame.kind === "turup") {
      const s = hostGame.state;
      if (s.phase.kind === "trump" && s.kinds[s.caller] === "bot") {
        const timer = window.setTimeout(() => {
          const suit = botTrump(s.hands[s.caller] ?? []);
          const next: GameState = {
            kind: "turup",
            state: applyTurup(s, s.caller, { k: "trump", suit }),
          };
          setHostGame(next);
          broadcastModels(next, seatPeerIdsRef.current);
        }, 550);
        return () => window.clearTimeout(timer);
      }
      if (s.phase.kind === "play" && s.kinds[s.turn] === "bot") {
        const timer = window.setTimeout(() => {
          const cardId = botPlay(s, s.turn);
          if (!cardId) return;
          const next: GameState = {
            kind: "turup",
            state: applyTurup(s, s.turn, { k: "play", cardId }),
          };
          setHostGame(next);
          broadcastModels(next, seatPeerIdsRef.current);
        }, 550);
        return () => window.clearTimeout(timer);
      }
    } else {
      const s = hostGame.state;
      if (s.kinds[s.turn] === "bot" && s.phase.kind !== "roundOver" && s.phase.kind !== "matchOver") {
        const timer = window.setTimeout(() => {
          const stepped = botStep(s);
          if (!stepped) return;
          const next: GameState = { kind: "uno", state: stepped };
          setHostGame(next);
          broadcastModels(next, seatPeerIdsRef.current);
        }, 550);
        return () => window.clearTimeout(timer);
      }
    }
  }, [activeRoomCode, isHost, hostGame, broadcastModels]);

  const activeModel: GameModel | null = soloState
    ? soloState.kind === "turup"
      ? toTurupModel(soloState.state, 0, { canAdvance: true })
      : toUnoModel(soloState.state, 0, { canAdvance: true })
    : roomModel;

  // Record wins to Firestore
  useEffect(() => {
    if (!activeModel || !authUser) return;
    if (activeModel.game === "turup" && activeModel.phase.kind === "rubber") {
      const key = `turup:${activeModel.scores.join("-")}:${activeModel.phase.winnerTeam}`;
      if (recordedWinKeyRef.current === key) return;
      recordedWinKeyRef.current = key;
      const won = activeModel.phase.winnerTeam === activeModel.myTeam;
      if (won) playWinFanfare();
      void recordMatchResult(authUser.uid, "turup", won)
        .then(() =>
          setProfile((p) =>
            p
              ? {
                  ...p,
                  gamesPlayed: p.gamesPlayed + 1,
                  turupWins: p.turupWins + (won ? 1 : 0),
                }
              : p,
          ),
        )
        .catch(() => {});
    } else if (activeModel.game === "uno" && activeModel.phase.kind === "matchOver") {
      const key = `uno:${activeModel.scores.join("-")}:${activeModel.phase.winner}`;
      if (recordedWinKeyRef.current === key) return;
      recordedWinKeyRef.current = key;
      const won = activeModel.phase.winner === activeModel.viewer;
      if (won) playWinFanfare();
      void recordMatchResult(authUser.uid, "uno", won)
        .then(() =>
          setProfile((p) =>
            p
              ? {
                  ...p,
                  gamesPlayed: p.gamesPlayed + 1,
                  unoWins: p.unoWins + (won ? 1 : 0),
                }
              : p,
          ),
        )
        .catch(() => {});
    } else {
      recordedWinKeyRef.current = null;
    }
  }, [activeModel, authUser]);

  const startSolo = (kind: GameKind, unoVariant: "casual" | "nomercy" = "casual") => {
    setSelectedGame(kind);
    playCardSnap();
    if (kind === "turup") {
      const names = [cleanName, BOT_NAMES[0]!, BOT_NAMES[1]!, BOT_NAMES[2]!];
      const kinds: TurupSeatKind[] = ["human", "bot", "bot", "bot"];
      setSoloState({ kind: "turup", state: freshRubber(names, kinds) });
    } else {
      const count = unoBotSeats;
      const names = [cleanName, ...BOT_NAMES.slice(0, count - 1)];
      const kinds: UnoSeatKind[] = names.map((_, i) => (i === 0 ? "human" : "bot"));
      setSoloState({ kind: "uno", state: newMatch(names, kinds, unoVariant) });
    }
  };

  const playActSound = (act: GameAct) => {
    if (act.k === "draw") playDrawSound();
    else if (act.k === "uno") playUnoChime();
    else playCardSnap();
  };

  const dispatchSoloAct = (act: GameAct) => {
    playActSound(act);
    setSoloState((prev) => {
      if (!prev) return prev;
      if (prev.kind === "turup") {
        return { kind: "turup", state: applyTurup(prev.state, 0, act as TurupAct) };
      }
      return { kind: "uno", state: applyUno(prev.state, 0, act as UnoAct) };
    });
  };

  const dispatchRoomAct = (act: GameAct) => {
    if (!activeRoomCode) return;
    playActSound(act);
    if (isHost && hostGame) {
      const seatIdx = seatPeerIds.indexOf(selfId);
      if (seatIdx < 0) return;
      const next: GameState =
        hostGame.kind === "turup"
          ? { kind: "turup", state: applyTurup(hostGame.state, seatIdx, act as TurupAct) }
          : { kind: "uno", state: applyUno(hostGame.state, seatIdx, act as UnoAct) };
      setHostGame(next);
      broadcastModels(next, seatPeerIds);
    } else {
      roomRef.current?.send({ t: "act", act } satisfies WireMsg, hostId);
    }
  };

  const sendChatMessage = (text: string) => {
    const msg: ChatMessage = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sender: cleanName,
      text,
      ts: Date.now(),
      self: true,
    };
    setMessages((prev) => [...prev.slice(-99), msg]);
    if (activeRoomCode) {
      roomRef.current?.send({ t: "chat", msg: { ...msg, self: false } } satisfies WireMsg);
    }
  };

  const startRoomGame = (kind: GameKind) => {
    if (!isHost) return;
    playCardSnap();
    const connectedPeers = peers.filter((p) => p.connectionState === "connected");
    const participants: { id: string | null; name: string; kind: "human" | "bot" }[] = [
      { id: selfId, name: cleanName, kind: "human" },
      ...connectedPeers.slice(0, 3).map((p) => ({
        id: p.id,
        name: p.name || "Player",
        kind: "human" as const,
      })),
    ];

    const targetSeats = kind === "turup" ? 4 : Math.max(2, participants.length);
    let botIdx = 0;
    while (participants.length < targetSeats) {
      participants.push({
        id: null,
        name: BOT_NAMES[botIdx % BOT_NAMES.length]!,
        kind: "bot",
      });
      botIdx += 1;
    }

    const names = participants.map((p) => p.name);
    const kinds = participants.map((p) => p.kind);
    const seatIds = participants.map((p) => p.id);

    const next: GameState =
      kind === "turup"
        ? { kind: "turup", state: freshRubber(names, kinds) }
        : { kind: "uno", state: newMatch(names, kinds) };

    setSeatPeerIds(seatIds);
    setHostGame(next);
    broadcastModels(next, seatIds);
  };

  const leaveRoom = () => {
    stopLocalVoice();
    setActiveRoomCode(null);
    setHostGame(null);
    setRoomModel(null);
    setMessages([]);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("room");
      window.history.replaceState({}, "", url.toString());
    }
  };

  const createRoom = () => {
    const code = makeId(6);
    setJoinCode(code);
    setMessages([]);
    setActiveRoomCode(code);
  };

  const joinRoomByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.replace(/[^a-zA-Z0-9_-]/g, "").toUpperCase();
    if (!cleaned) return;
    setMessages([]);
    setActiveRoomCode(cleaned);
  };

  const copyShareLink = async () => {
    if (!activeRoomCode || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("room", activeRoomCode);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  const remoteAudioNodes = Object.entries(remoteStreams).map(([peerId, stream]) => (
    <RemoteAudioPlayer key={peerId} stream={stream} />
  ));

  // Active Game Screen (Solo or P2P)
  if (activeModel) {
    const onExit = () => {
      if (soloState) {
        stopLocalVoice();
        setSoloState(null);
      } else if (isHost) {
        roomRef.current?.send({ t: "backToLobby" } satisfies WireMsg);
        setHostGame(null);
        setRoomModel(null);
      } else {
        leaveRoom();
      }
    };

    const dispatch = soloState ? dispatchSoloAct : dispatchRoomAct;

    return (
      <main className="fixed inset-0 z-50 flex h-dvh w-screen flex-col overflow-hidden bg-black select-none">
        {remoteAudioNodes}

        {activeModel.game === "turup" ? (
          <TurupTable
            model={activeModel}
            onTrump={(suit: Suit) => dispatch({ k: "trump", suit })}
            onPlay={(cardId: string) => dispatch({ k: "play", cardId })}
            onNext={() => dispatch({ k: "next" })}
            onRematch={() => dispatch({ k: "rematch" })}
            onLeave={onExit}
            roomCode={activeRoomCode}
            messages={messages}
            inCall={inCall}
            micMuted={micMuted}
            remoteVoiceCount={Object.keys(remoteStreams).length}
            callError={callError}
            onJoinCall={joinVoiceCall}
            onLeaveCall={stopLocalVoice}
            onToggleMute={toggleMicMute}
            onSendChat={sendChatMessage}
          />
        ) : (
          <UnoTable
            model={activeModel}
            onPlay={(cardId: string) => dispatch({ k: "play", cardId })}
            onDraw={() => dispatch({ k: "draw" })}
            onKeep={() => dispatch({ k: "keep" })}
            onColor={(color: UColor) => dispatch({ k: "color", color })}
            onUno={() => dispatch({ k: "uno" })}
            onNext={() => dispatch({ k: "next" })}
            onRematch={() => dispatch({ k: "rematch" })}
            onLeave={onExit}
            roomCode={activeRoomCode}
            messages={messages}
            inCall={inCall}
            micMuted={micMuted}
            remoteVoiceCount={Object.keys(remoteStreams).length}
            callError={callError}
            onJoinCall={joinVoiceCall}
            onLeaveCall={stopLocalVoice}
            onToggleMute={toggleMicMute}
            onSendChat={sendChatMessage}
          />
        )}
      </main>
    );
  }

  // Room Lobby Screen
  if (activeRoomCode) {
    const connectedCount = peers.filter((p) => p.connectionState === "connected").length;
    return (
      <main className="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center gap-6 px-4 py-6 rise">
        {remoteAudioNodes}

        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="mahogany-rail rounded-2xl p-2">
            <div className="felt-oval rounded-xl border border-gold/35 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-gold">
                    Multiplayer Royal Table
                  </p>
                  <h1 className="font-display mt-1 text-3xl font-bold tracking-wider text-ivory">
                    Room {activeRoomCode}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <VoiceCallControls
                    inCall={inCall}
                    micMuted={micMuted}
                    remoteVoiceCount={Object.keys(remoteStreams).length}
                    isRoom={true}
                    callError={callError}
                    onJoinCall={joinVoiceCall}
                    onLeaveCall={stopLocalVoice}
                    onToggleMute={toggleMicMute}
                  />
                  <button
                    type="button"
                    onClick={copyShareLink}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-gold/50 bg-[#072214]/85 px-3 py-1.5 text-xs font-semibold text-gold hover:bg-[#0c2e1b]"
                  >
                    {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                    {copied ? "Link Copied" : "Copy Invite Link"}
                  </button>
                </div>
              </div>

              <p className="mt-2 text-sm text-muted">
                {signalingReady
                  ? "Room is live. Share the code or invite link with friends to join this table."
                  : "Connecting to room..."}
              </p>

              <div className="mt-5 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Seated Players ({1 + peers.length})
                </p>
                <div className="flex items-center justify-between rounded-xl bg-[#072214]/75 px-3.5 py-2.5 text-sm">
                  <span className="font-semibold text-ivory">
                    {cleanName}{" "}
                    <span className="text-xs font-normal text-gold">
                      (You{isHost ? " · Host" : ""})
                    </span>
                  </span>
                  <span className="text-xs text-baize-bright">Online</span>
                </div>
                {peers.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl bg-[#072214]/50 px-3.5 py-2.5 text-sm"
                  >
                    <span className="font-medium text-ivory">
                      {p.name || "Player"}
                      {p.id === hostId ? (
                        <span className="ml-1.5 text-xs text-gold">(Host)</span>
                      ) : null}
                    </span>
                    <span className="text-xs tabular-nums text-muted">
                      {p.connectionState === "connected"
                        ? `Connected${p.rttMs ? ` · ${p.rttMs}ms` : ""}`
                        : p.connectionState}
                    </span>
                  </div>
                ))}
              </div>

              {isHost ? (
                <div className="mt-6 space-y-3">
                  <p className="text-xs text-muted">
                    Empty seats are filled automatically by AI players.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => startRoomGame("turup")}
                      className="rounded-xl bg-gold px-4 py-3 text-sm font-semibold text-ink shadow hover:brightness-105"
                    >
                      Start Court Piece
                    </button>
                    <button
                      type="button"
                      onClick={() => startRoomGame("uno")}
                      className="rounded-xl bg-ivory px-4 py-3 text-sm font-semibold text-ink shadow hover:brightness-95"
                    >
                      Start UNO
                    </button>
                  </div>
                  {connectedCount === 0 ? (
                    <p className="text-center text-xs text-muted">
                      You can start immediately with AI teammates or wait for friends to join.
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="mt-6 rounded-xl bg-[#072214]/60 px-4 py-3 text-center text-sm text-gold">
                  Waiting for the host to start the match...
                </p>
              )}

              <button
                type="button"
                onClick={leaveRoom}
                className="mt-4 w-full rounded-xl border border-line py-2.5 text-xs font-semibold text-muted hover:text-ivory"
              >
                Leave Room
              </button>
            </div>
          </div>

          <TableChatPanel
            open={true}
            messages={messages}
            isRoom={true}
            unread={0}
            onToggle={() => {}}
            onSend={sendChatMessage}
          />
        </div>
      </main>
    );
  }

  // Home Screen exactly matching Screenshot 3
  const totalWins = (profile?.turupWins ?? 0) + (profile?.unoWins ?? 0);

  return (
    <main className="mx-auto flex min-h-dvh max-w-7xl flex-col justify-between gap-6 px-4 py-5 rise">
      {remoteAudioNodes}

      {/* Top Navigation Bar matching Screenshot 3 */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-gold/30 pb-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="grid size-10 place-items-center rounded-xl border border-gold/60 bg-[#072214] text-gold shadow-md">
              <SuitIcon suit="S" className="size-6" />
            </span>
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight text-ivory">
                TASH & UNO: ROYAL ARENA
              </h1>
              <p className="text-[11px] text-muted">Classic Indian Card Games & High-Stakes UNO</p>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-6 ml-6 text-xs font-semibold tracking-wider text-muted">
            <a href="#home" className="text-gold hover:text-ivory transition-colors">HOME</a>
            <a href="#tournaments" className="hover:text-ivory transition-colors">TOURNAMENTS</a>
            <a href="#shop" className="hover:text-ivory transition-colors">SHOP</a>
            <a href="#events" className="hover:text-ivory transition-colors">EVENTS</a>
            <a href="#club" className="hover:text-ivory transition-colors">CLUB</a>
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Currency Pills */}
          <div className="flex items-center gap-3 rounded-full border border-gold/40 bg-[#072214] px-4 py-1.5 text-xs font-semibold text-gold shadow">
            <span className="flex items-center gap-1.5">
              <span>🪙</span>
              <span className="tabular-nums text-ivory">48,200</span>
            </span>
            <span className="text-gold/40">|</span>
            <span className="flex items-center gap-1.5">
              <span className="text-blue-400">💎</span>
              <span className="tabular-nums text-ivory">250 Gems</span>
            </span>
          </div>

          <button
            type="button"
            onClick={toggleSound}
            aria-label="Toggle sound"
            className="rounded-xl border border-gold/30 bg-[#072214] p-2 text-gold hover:bg-[#0c2e1b]"
          >
            {soundOff ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>

          {/* User Profile / Google Auth */}
          {authUser ? (
            <div className="flex items-center gap-2.5 rounded-full border border-gold/50 bg-[#072214] pl-1.5 pr-3 py-1">
              {authUser.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt={cleanName}
                  referrerPolicy="no-referrer"
                  className="size-8 rounded-full object-cover border border-gold"
                />
              ) : (
                <span className="grid size-8 place-items-center rounded-full bg-gold text-xs font-bold text-ink">
                  {cleanName.charAt(0).toUpperCase()}
                </span>
              )}
              <div className="text-left">
                <p className="text-xs font-bold text-ivory leading-none">{cleanName.toUpperCase()}</p>
                <p className="text-[10px] text-gold leading-none mt-0.5">LVL 24 · VIP</p>
              </div>
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSignOut}
                className="ml-2 text-[11px] font-medium text-muted hover:text-ivory"
              >
                Logout
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!authReady || authBusy}
              onClick={handleGoogleSignIn}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-white px-4 py-2 text-xs font-semibold text-stone-900 shadow transition hover:bg-stone-100 disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              {authBusy ? "Connecting..." : "Continue with Google"}
            </button>
          )}
        </div>
      </header>

      {authError ? (
        <p className="rounded-xl border border-crimson/50 bg-crimson/15 px-4 py-2 text-xs text-ivory">
          {authError}
        </p>
      ) : null}

      {/* Mode Selection Header matching Screenshot 3 */}
      <div className="text-center py-1">
        <h2 className="font-display text-2xl md:text-3xl font-bold tracking-wider text-gold">
          SELECT YOUR GAME MODE
        </h2>
        <p className="text-xs text-muted mt-0.5">Enter the Royal Court of Cards and Colors</p>
      </div>

      {/* Two Gorgeous Showcase Cards matching Screenshot 3 */}
      <section className="grid gap-6 md:grid-cols-2">
        {/* Play Tash Card */}
        <button
          type="button"
          onClick={() => setModeModalGame("turup")}
          className={`gold-border-glow felt-oval relative overflow-hidden rounded-3xl p-6 text-left transition transform hover:scale-[1.01] ${
            selectedGame === "turup" ? "ring-2 ring-gold shadow-2xl" : "opacity-90 hover:opacity-100"
          }`}
        >
          <div className="absolute inset-0 bg-radial from-gold/20 via-transparent to-transparent pointer-events-none" />
          <div className="relative z-10 flex flex-col items-center text-center gap-4">
            <div className="flex -space-x-8">
              <div className="-rotate-12 transition-transform hover:rotate-0">
                <FaceCard card={{ id: "K", suit: "S", rank: "K" }} size="sm" />
              </div>
              <div className="-rotate-4 transition-transform hover:rotate-0">
                <FaceCard card={{ id: "Q", suit: "H", rank: "Q" }} size="sm" />
              </div>
              <div className="rotate-4 transition-transform hover:rotate-0">
                <FaceCard card={{ id: "J", suit: "C", rank: "J" }} size="sm" />
              </div>
              <div className="rotate-12 transition-transform hover:rotate-0">
                <FaceCard card={{ id: "A", suit: "D", rank: "A" }} size="sm" />
              </div>
            </div>

            <div>
              <h3 className="font-display text-3xl font-extrabold tracking-wider text-gold drop-shadow-[0_0_12px_rgba(255,215,0,0.6)]">
                TURUP CHAAL
              </h3>
              <p className="text-xs font-semibold text-ivory mt-1">
                Classic 4-Player Court Piece (Rang) Trick Game
              </p>
              <p className="text-[11px] text-gold/80 mt-1 tracking-widest">
                2v2 TEAMS · TRUMP SELECTION · 7 TRICKS TO WIN
              </p>
            </div>

            <div className="rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 px-8 py-3 text-xs font-extrabold text-ink shadow-[0_0_20px_rgba(255,215,0,0.5)]">
              SELECT MODE · ENTER ARENA
            </div>
          </div>
        </button>

        {/* Play UNO Card */}
        <button
          type="button"
          onClick={() => setModeModalGame("uno")}
          className={`gold-border-glow relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0e1624] to-[#070b12] p-6 text-left transition transform hover:scale-[1.01] ${
            selectedGame === "uno" ? "ring-2 ring-blue-400 shadow-2xl shadow-blue-500/20" : "opacity-90 hover:opacity-100"
          }`}
        >
          <div className="absolute inset-0 bg-radial from-blue-500/25 via-purple-500/10 to-transparent pointer-events-none" />
          <div className="relative z-10 flex flex-col items-center text-center gap-4">
            <div className="flex -space-x-8">
              <div className="-rotate-12 transition-transform hover:rotate-0">
                <UnoFace card={{ id: "u1", color: "red", kind: "d2" }} size="sm" />
              </div>
              <div className="-rotate-4 transition-transform hover:rotate-0">
                <UnoFace card={{ id: "u2", color: "blue", kind: "skip" }} size="sm" />
              </div>
              <div className="rotate-4 transition-transform hover:rotate-0">
                <UnoFace card={{ id: "u3", color: "green", kind: "rev" }} size="sm" />
              </div>
              <div className="rotate-12 transition-transform hover:rotate-0">
                <UnoFace card={{ id: "u4", color: "yellow", kind: "n", n: 7 }} size="sm" />
              </div>
            </div>

            <div>
              <h3 className="font-display text-3xl font-extrabold tracking-wider text-blue-300 drop-shadow-[0_0_12px_rgba(96,165,250,0.6)]">
                PLAY UNO
              </h3>
              <p className="text-xs font-semibold text-ivory mt-1">
                Vibrant High-Stakes Neon Action
              </p>
              <p className="text-[11px] text-blue-300/80 mt-1 tracking-widest">
                CLASSIC · 2V2 TEAM · SPEED MODE
              </p>
            </div>

            <div className="rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-cyan-400 px-8 py-3 text-xs font-extrabold text-white shadow-[0_0_20px_rgba(59,130,246,0.6)]">
              SELECT MODE · QUICK START
            </div>
          </div>
        </button>
      </section>

      {/* Game Mode Selection Modal */}
      {modeModalGame ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="mahogany-rail w-full max-w-lg rounded-3xl p-6 shadow-2xl relative">
            <div className="felt-oval rounded-2xl border border-gold/50 p-6 text-center space-y-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-gold">
                  {modeModalGame === "turup" ? "Turup Chaal (Court Piece)" : "High-Stakes UNO Arena"}
                </span>
                <h3 className="font-display text-3xl font-extrabold text-ivory mt-1">
                  Choose How You Want To Play
                </h3>
                <p className="text-xs text-muted mt-1">
                  Play solo against smart AI bots or host/join a multiplayer room with friends
                </p>
              </div>

              <div className="grid gap-3">
                {modeModalGame === "uno" ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl bg-[#072214]/90 px-4 py-2.5 border border-blue-400/40 text-xs text-ivory shadow">
                      <span className="font-semibold text-gold">Player Count (Up to 10 Players):</span>
                      <select
                        value={unoBotSeats}
                        onChange={(e) => setUnoBotSeats(Number(e.target.value))}
                        className="rounded-lg bg-felt px-3 py-1 text-xs font-bold text-gold outline-none border border-gold/50 cursor-pointer"
                      >
                        {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                          <option key={n} value={n}>{n} Players</option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGame("uno");
                        setModeModalGame(null);
                        startSolo("uno", "casual");
                      }}
                      className="w-full rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-500 p-4 text-left shadow-lg transition hover:brightness-105"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-lg font-bold text-white">Casual UNO Mode ({unoBotSeats} Players)</span>
                        <span className="rounded-lg bg-white/25 px-2.5 py-1 text-xs font-semibold text-white">Classic</span>
                      </div>
                      <p className="text-xs text-white/80 mt-0.5">Traditional rules, matching colors and numbers, friendly matches</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGame("uno");
                        setModeModalGame(null);
                        startSolo("uno", "nomercy");
                      }}
                      className="w-full rounded-2xl border border-rose-500/60 bg-[#240e14] p-4 text-left shadow-lg transition hover:bg-[#38151f]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-lg font-bold text-rose-400">No Mercy UNO Mode ({unoBotSeats} Players)</span>
                        <span className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-xs font-semibold text-rose-300">Ruthless</span>
                      </div>
                      <p className="text-xs text-muted mt-0.5">Stacking draw cards, hand limits, and merciless rule action</p>
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGame(modeModalGame);
                        setModeModalGame(null);
                        startSolo(modeModalGame);
                      }}
                      className="rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 p-4 text-left shadow-lg transition hover:brightness-105"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-lg font-bold text-ink">Single Player (vs AI)</span>
                        <span className="rounded-lg bg-ink/25 px-2.5 py-1 text-xs font-semibold text-ink">Instant</span>
                      </div>
                      <p className="text-xs text-ink/80 mt-0.5">Practice your skills instantly against intelligent bot opponents</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGame(modeModalGame);
                        setModeModalGame(null);
                        createRoom();
                      }}
                      className="rounded-2xl border border-gold/60 bg-[#072214] p-4 text-left shadow-lg transition hover:bg-[#0c2e1b]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-lg font-bold text-gold">Host a Private Room</span>
                        <span className="rounded-lg bg-gold/20 px-2.5 py-1 text-xs font-semibold text-gold">Multiplayer</span>
                      </div>
                      <p className="text-xs text-muted mt-0.5">Create a private room, share the code or invite link with friends</p>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSelectedGame(modeModalGame);
                    setModeModalGame(null);
                    createRoom();
                  }}
                  className="rounded-2xl border border-gold/40 bg-[#072214] p-3 text-left shadow transition hover:bg-[#0c2e1b]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-gold">Multiplayer Room / Quick Match</span>
                    <span className="rounded-lg bg-gold/20 px-2 py-0.5 text-[10px] font-semibold text-gold">P2P</span>
                  </div>
                  <p className="text-[11px] text-muted mt-0.5">Host or join a multiplayer table with live voice chat</p>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setModeModalGame(null)}
                className="w-full rounded-xl border border-line py-3 text-xs font-semibold text-muted hover:text-ivory"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Multiplayer / Solo Action Bar matching Screenshot 3 */}
      <section className="rounded-2xl border border-gold/30 bg-[#072214]/90 p-5 space-y-4 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-gold/40 bg-[#0c2e1b] p-1 text-xs">
            <button
              type="button"
              onClick={() => {}}
              className="rounded-lg bg-gold px-3.5 py-1.5 font-bold text-ink shadow"
            >
              MULTIPLEX / ROOMS
            </button>
          </div>

          <label className="flex items-center gap-2 text-xs text-muted">
            <span>Your Name</span>
            <input
              type="text"
              value={playerName}
              maxLength={20}
              onChange={(e) => saveName(e.target.value)}
              placeholder="Kabir"
              className="w-32 rounded-xl border border-gold/40 bg-felt px-3 py-1 text-sm text-ivory outline-none focus:border-gold"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={createRoom}
            className="rounded-xl border border-gold/60 bg-felt-deep px-4 py-3 text-xs font-bold text-gold transition hover:bg-baize/30"
          >
            CREATE PRIVATE ROOM
          </button>
          <button
            type="button"
            onClick={() => startSolo(selectedGame)}
            className="rounded-xl bg-gold px-4 py-3 text-xs font-bold text-ink shadow transition hover:brightness-105"
          >
            QUICK MATCH (VS AI)
          </button>
          <form onSubmit={joinRoomByCode} className="flex gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Enter Room Code"
              maxLength={12}
              className="min-w-0 flex-1 rounded-xl border border-gold/40 bg-felt-deep px-3 py-2 text-xs uppercase tracking-wider text-ivory outline-none focus:border-gold"
            />
            <button
              type="submit"
              disabled={!joinCode.trim()}
              className="rounded-xl bg-ivory px-4 py-2 text-xs font-bold text-ink disabled:opacity-40"
            >
              JOIN
            </button>
          </form>
        </div>
      </section>

      {/* Daily Rewards & Footer matching Screenshot 3 */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-gold/30 pt-4 text-xs text-muted">
        <div className="flex items-center gap-3 rounded-xl border border-gold/30 bg-[#072214] px-4 py-2">
          <span className="text-xl">🪙</span>
          <div>
            <p className="font-semibold text-ivory leading-none">DAILY REWARDS</p>
            <p className="text-[11px] text-gold mt-0.5">
              {dailyClaimed ? "Claimed for Today!" : "Claim Bonus · Day 5/7"}
            </p>
          </div>
          <button
            type="button"
            disabled={dailyClaimed}
            onClick={() => setDailyClaimed(true)}
            className="ml-3 rounded-lg bg-gold px-3 py-1.5 text-xs font-bold text-ink disabled:opacity-50"
          >
            {dailyClaimed ? "CLAIMED" : "CLAIM NOW"}
          </button>
        </div>

        <div className="text-right">
          <p className="font-semibold text-ivory">🟢 42,850 PLAYERS ONLINE · 12,410 ACTIVE TABLES</p>
          <p className="text-[11px] text-gold mt-0.5">TOURNAMENT: ROYAL GRAND PRIX — LIVE NOW</p>
        </div>
      </footer>
    </main>
  );
}
