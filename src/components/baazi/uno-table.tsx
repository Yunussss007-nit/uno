import { MessageSquare, RotateCcw, RotateCw, Send, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useState } from "react";
import { UnoBack, UnoFace } from "@/components/baazi/cards";
import { VoiceCallControls, type ChatMessage } from "@/components/baazi/comms-panel";
import { COLOR_LABEL, UCOLORS, type UColor, type UnoModel } from "@/lib/games/uno";

function getOpponentPosition(index: number, total: number, isPortrait: boolean): React.CSSProperties {
  if (total === 1) {
    return { left: "50%", top: isPortrait ? "13%" : "10%", transform: "translateX(-50%)" };
  }
  if (total === 2) {
    const lefts = ["28%", "72%"];
    return { left: lefts[index], top: isPortrait ? "13%" : "10%", transform: "translateX(-50%)" };
  }
  if (total === 3) {
    if (index === 0) return { left: "50%", top: isPortrait ? "12%" : "9%", transform: "translateX(-50%)" };
    if (index === 1) return { left: isPortrait ? "3%" : "4%", top: isPortrait ? "32%" : "36%", transform: "none" };
    return { right: isPortrait ? "3%" : "4%", top: isPortrait ? "32%" : "36%", transform: "none" };
  }
  // For 4 to 9 opponents, distribute along the elliptical upper perimeter
  const t = index / (total - 1);
  const angle = Math.PI * (0.88 - 0.76 * t);
  const rx = isPortrait ? 42 : 44;
  const ry = isPortrait ? 24 : 30;
  const cx = 50;
  const cy = isPortrait ? 36 : 40;
  const x = cx + rx * Math.cos(angle);
  const y = cy - ry * Math.sin(angle);
  return { left: `${x}%`, top: `${y}%`, transform: "translate(-50%, -50%)" };
}

export function UnoTable({
  model,
  onPlay,
  onDraw,
  onKeep,
  onColor,
  onUno,
  onNext,
  onRematch,
  onLeave,
  roomCode,
  messages,
  inCall,
  micMuted,
  remoteVoiceCount,
  callError,
  onJoinCall,
  onLeaveCall,
  onToggleMute,
  onSendChat,
}: {
  model: UnoModel;
  onPlay: (cardId: string) => void;
  onDraw: () => void;
  onKeep: () => void;
  onColor: (color: UColor) => void;
  onUno: () => void;
  onNext: () => void;
  onRematch: () => void;
  onLeave: () => void;
  roomCode: string | null;
  messages: ChatMessage[];
  inCall: boolean;
  micMuted: boolean;
  remoteVoiceCount: number;
  callError: string | null;
  onJoinCall: () => void;
  onLeaveCall: () => void;
  onToggleMute: () => void;
  onSendChat: (text: string) => void;
}) {
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [logOpen, setLogOpen] = useState(false);
  const [soundOff, setSoundOff] = useState(false);
  const [handSorted, setHandSorted] = useState(false);

  // Auto-detect portrait on mobile, allow manual toggle
  const [isPortrait, setIsPortrait] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.innerHeight > window.innerWidth;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
    };
  }, []);

  const toggleSound = () => setSoundOff(!soundOff);

  const displayHand = handSorted
    ? [...model.yourHand].sort((a, b) => (a.color ?? "").localeCompare(b.color ?? "") || a.kind.localeCompare(b.kind))
    : model.yourHand;

  const handleCardClick = (cardId: string) => {
    if (selectedCardId === cardId) {
      if (model.youCanAct && model.legalIds.includes(cardId)) {
        onPlay(cardId);
        setSelectedCardId(null);
      }
    } else {
      setSelectedCardId(cardId);
    }
  };

  const handlePlaySelected = () => {
    if (selectedCardId && model.youCanAct && model.legalIds.includes(selectedCardId)) {
      onPlay(selectedCardId);
      setSelectedCardId(null);
    } else {
      const firstLegal = model.yourHand.find((c) => model.legalIds.includes(c.id));
      if (firstLegal) {
        onPlay(firstLegal.id);
      }
    }
  };

  const handleSendChat = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput.trim());
    setChatInput("");
  };

  // Clean table images without any baked-in cards or text
  const bgImage = isPortrait
    ? "url('/assets/images/uno_clean_portrait.jpg')"
    : "url('/assets/images/uno_clean_landscape.jpg')";

  const opponents = model.names
    .map((name, idx) => ({
      name,
      idx,
      count: model.counts[idx] ?? 0,
      score: model.scores[idx] ?? 0,
      isTurn: model.turn === idx,
      isBot: model.kinds[idx] === "bot",
    }))
    .filter((o) => o.idx !== model.viewer);

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden bg-cover bg-center select-none"
      style={{ backgroundImage: bgImage }}
    >
      {/* Top Header Bar across full table */}
      <header className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-3 md:px-6 py-2 md:py-2.5 bg-black/45 backdrop-blur-md border-b border-cyan-400/20">
        <div className="flex items-center gap-1.5 md:gap-2">
          <div className="flex items-center gap-1.5 font-display text-xs md:text-sm font-black tracking-wider text-cyan-300 drop-shadow-[0_0_8px_rgba(0,240,255,0.7)]">
            <Sparkles className="size-3.5 md:size-4 text-cyan-400" />
            <span>TASH UNO</span>
            <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] md:text-[10px] font-bold text-rose-300 border border-rose-500/30">
              {model.variant === "nomercy" ? "NO MERCY" : "CASUAL"}
            </span>
            {roomCode ? <span className="text-white/70">· {roomCode}</span> : null}
          </div>
        </div>

        <div className="flex items-center gap-1.5 md:gap-2">
          {/* Toggle Portrait / Landscape Table Orientation */}
          <button
            type="button"
            onClick={() => setIsPortrait(!isPortrait)}
            title="Toggle Vertical / Horizontal Table"
            className="rounded-lg border border-cyan-400/40 bg-black/60 px-2 py-1 text-[11px] font-bold text-cyan-300 hover:bg-black/80 backdrop-blur flex items-center gap-1"
          >
            <RotateCw className="size-3" />
            <span className="hidden sm:inline">{isPortrait ? "Horizontal" : "Vertical"}</span>
          </button>

          <VoiceCallControls
            inCall={inCall}
            micMuted={micMuted}
            remoteVoiceCount={remoteVoiceCount}
            isRoom={Boolean(roomCode)}
            callError={callError}
            onJoinCall={onJoinCall}
            onLeaveCall={onLeaveCall}
            onToggleMute={onToggleMute}
          />
          <button
            type="button"
            onClick={toggleSound}
            aria-label="Toggle sound"
            className="rounded-lg border border-cyan-400/40 bg-black/60 p-1.5 text-cyan-300 hover:bg-black/80 backdrop-blur"
          >
            {soundOff ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="rounded-lg border border-white/30 bg-black/60 px-2.5 md:px-3 py-1 text-xs font-semibold text-ivory hover:bg-black/80 backdrop-blur"
          >
            QUIT GAME
          </button>
        </div>
      </header>

        {/* Dynamic Opponents Seated Around the Table (Face-Down Cards ONLY) */}
        {opponents.map((opp, idx) => {
          const posStyle = getOpponentPosition(idx, opponents.length, isPortrait);
          return (
            <div
              key={opp.idx}
              style={posStyle}
              className="absolute z-20 flex flex-col items-center pointer-events-none transition-all duration-300"
            >
              {/* Opponent Avatar with turn indicator glow */}
              <div className="relative flex items-center justify-center">
                <div
                  className={`size-9 md:size-11 rounded-full border-2 bg-gradient-to-tr from-slate-900 to-slate-800 flex items-center justify-center text-[11px] md:text-xs font-black text-ivory shadow-lg ${
                    opp.isTurn
                      ? "border-cyan-400 ring-4 ring-cyan-400/50 shadow-[0_0_15px_#00f0ff] animate-pulse"
                      : "border-white/30"
                  }`}
                >
                  {opp.isBot ? "🤖" : opp.name.slice(0, 2).toUpperCase()}
                </div>
                {opp.isTurn ? (
                  <span className="absolute -bottom-1 whitespace-nowrap rounded-full bg-cyan-400 px-1.5 py-0.2 text-[8px] font-black text-ink shadow-[0_0_8px_#00f0ff]">
                    THINKING...
                  </span>
                ) : null}
              </div>

              {/* Name and Score Tag */}
              <div className="mt-0.5 flex flex-col items-center">
                <span className="rounded-full bg-black/85 px-2 py-0.5 text-[8px] md:text-[9px] font-bold text-white border border-white/20 backdrop-blur shadow">
                  {opp.name} · {opp.score} pts
                </span>
              </div>

              {/* Opponent Face-Down Cards (Mini Uno Card Backs ONLY - NO FACE UP CARDS) */}
              <div className="mt-0.5 flex items-center -space-x-4">
                {Array.from({ length: Math.min(opp.count, 4) }).map((_, cIdx) => (
                  <div
                    key={cIdx}
                    style={{ transform: `rotate(${(cIdx - 1.5) * 8}deg)` }}
                    className="shadow-md"
                  >
                    <UnoBack size="xs" />
                  </div>
                ))}
              </div>

              {/* Card Count Pill / Uno alert */}
              <div className="mt-0.5">
                {opp.count === 1 ? (
                  <span className="rounded-full bg-gradient-to-r from-red-600 to-orange-500 px-2 py-0.5 text-[8px] md:text-[9px] font-black text-yellow-200 border border-yellow-300 shadow-[0_0_10px_#ef4444] animate-bounce">
                    🚨 UNO! (1 Card)
                  </span>
                ) : (
                  <span className="rounded-full bg-black/80 px-2 py-0.2 text-[8px] md:text-[9px] font-semibold text-cyan-300 border border-cyan-400/30">
                    {opp.count} cards
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {/* Center Live Discard & Draw Area */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex items-center gap-5 md:gap-7 pointer-events-auto ${
            isPortrait ? "top-[48%]" : "top-[50%]"
          }`}
        >
          {/* Active Discard Card */}
          <div className="flex flex-col items-center">
            {model.top ? (
              <div className="transition-transform transform hover:scale-105 filter drop-shadow-[0_0_15px_rgba(0,240,255,0.6)]">
                <UnoFace card={model.top} size={isPortrait ? "sm" : "md"} />
              </div>
            ) : null}
            <span className="mt-1 rounded-full bg-black/75 px-2 py-0.5 text-[8px] md:text-[9px] font-bold text-cyan-300 border border-cyan-400/30">
              DISCARD PILE
            </span>
          </div>

          {/* Central 4-Color Ring Indicator */}
          <div className="flex flex-col items-center">
            <div
              className={`size-11 md:size-14 rounded-full border-4 border-white/80 p-1 flex items-center justify-center shadow-[0_0_20px_rgba(0,240,255,0.6)] bg-black/60 backdrop-blur transition-all ${
                model.color === "red"
                  ? "shadow-[0_0_20px_#ef4444]"
                  : model.color === "yellow"
                    ? "shadow-[0_0_20px_#facc15]"
                    : model.color === "green"
                      ? "shadow-[0_0_20px_#22c55e]"
                      : model.color === "blue"
                        ? "shadow-[0_0_20px_#3b82f6]"
                        : ""
              }`}
            >
              <div
                className={`size-full rounded-full flex items-center justify-center transition-colors ${
                  model.color === "red"
                    ? "bg-red-500"
                    : model.color === "yellow"
                      ? "bg-yellow-400 text-ink"
                      : model.color === "green"
                        ? "bg-green-500"
                        : model.color === "blue"
                          ? "bg-blue-500"
                          : "bg-gradient-to-tr from-red-500 via-yellow-400 to-blue-500"
                }`}
              >
                {model.dir === 1 ? (
                  <RotateCw className="size-4 md:size-5 text-white animate-spin [animation-duration:8s]" />
                ) : (
                  <RotateCcw className="size-4 md:size-5 text-white animate-spin [animation-duration:8s]" />
                )}
              </div>
            </div>
            <span className="mt-1 rounded-full bg-black/75 px-2 py-0.5 text-[8px] md:text-[9px] font-bold text-white/90 border border-white/20 uppercase">
              {model.color ? COLOR_LABEL[model.color] : "Wild"}
            </span>
          </div>

          {/* Draw Deck with Clickable Action */}
          <button
            type="button"
            onClick={model.canDraw ? onDraw : undefined}
            disabled={!model.canDraw}
            className="group flex flex-col items-center transition transform hover:scale-105 disabled:opacity-75 cursor-pointer"
          >
            <div className="filter drop-shadow-[0_0_15px_rgba(0,240,255,0.4)]">
              <UnoBack size={isPortrait ? "sm" : "md"} />
            </div>
            <span className="mt-1 rounded-full bg-black/80 px-2 py-0.5 text-[8px] md:text-[9px] font-bold text-cyan-300 border border-cyan-400/40 group-hover:bg-cyan-400 group-hover:text-ink">
              DRAW ({model.drawLeft})
            </span>
          </button>
        </div>

        {/* Interactive Bottom Hand of Uno Cards */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-30 w-full max-w-[96%] flex flex-col items-center pointer-events-auto ${
            isPortrait ? "bottom-12" : "bottom-11"
          }`}
        >
          {/* Turn Notice Message */}
          <div className="mb-1 rounded-full bg-black/85 px-3 py-0.5 text-[10px] md:text-xs font-semibold text-cyan-300 border border-cyan-400/40 shadow-lg backdrop-blur truncate max-w-sm">
            {model.youCanAct ? "⭐ YOUR TURN — SELECT A CARD TO PLAY" : model.note}
          </div>

          <div className="w-full flex items-end justify-center overflow-x-auto scrollbar-none py-1">
            <div
              className={`flex items-end justify-center ${
                displayHand.length > 10
                  ? isPortrait ? "-space-x-6" : "-space-x-6"
                  : displayHand.length > 6
                    ? isPortrait ? "-space-x-5" : "-space-x-5"
                    : isPortrait ? "-space-x-3" : "-space-x-3"
              }`}
            >
              {displayHand.length === 0 ? (
                <span className="rounded-lg bg-black/80 px-3 py-1 text-xs text-cyan-300">Hand empty</span>
              ) : (
                displayHand.map((card, idx) => {
                  const total = displayHand.length;
                  const mid = (total - 1) / 2;
                  const offset = idx - mid;
                  const rot = offset * 2;
                  const legal = model.legalIds.includes(card.id);
                  const isPlayable = model.youCanAct && legal;
                  const isSelected = selectedCardId === card.id;
                  const cardSize = isPortrait && displayHand.length > 7 ? "xs" : "sm";

                  return (
                    <div
                      key={card.id}
                      style={{
                        transform: isSelected
                          ? `translateY(-22px) rotate(0deg) scale(1.08)`
                          : `rotate(${rot}deg)`,
                        zIndex: isSelected ? 40 : idx,
                      }}
                      className="transition-all duration-200 shrink-0"
                    >
                      <UnoFace
                        card={card}
                        hot={isSelected || isPlayable}
                        muted={model.youCanAct && !legal}
                        onClick={() => handleCardClick(card.id)}
                        size={cardSize}
                      />
                      {isSelected && isPlayable ? (
                        <div className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-cyan-400 px-1.5 py-0.5 text-[9px] font-black text-ink shadow-[0_0_10px_#00f0ff]">
                          + PLAY CARD
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Interactive Bottom Action Bar */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 md:gap-2 ${
            isPortrait ? "bottom-2" : "bottom-2"
          }`}
        >
          {/* Neon Orange UNO! Callout button */}
          <button
            type="button"
            onClick={onUno}
            disabled={!model.canUno}
            className={`rounded-xl px-4 md:px-5 py-1.5 md:py-2 text-[11px] md:text-xs font-black shadow transition ${
              model.canUno
                ? "bg-gradient-to-r from-orange-500 via-amber-400 to-red-500 text-ink shadow-[0_0_20px_rgba(255,100,0,0.8)] animate-pulse"
                : "bg-black/60 text-white/50 border border-white/20 opacity-60"
            }`}
          >
            UNO!
          </button>
          <button
            type="button"
            disabled={!model.youCanAct}
            onClick={handlePlaySelected}
            className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 md:px-5 py-1.5 md:py-2 text-[11px] md:text-xs font-black text-ink shadow-[0_0_15px_rgba(0,240,255,0.6)] transition hover:brightness-110 disabled:opacity-40"
          >
            PLAY CARD
          </button>
          <button
            type="button"
            onClick={model.canKeep ? onKeep : () => setSelectedCardId(null)}
            className="rounded-xl border border-white/20 bg-black/70 px-3 md:px-4 py-1.5 md:py-2 text-[11px] md:text-xs font-bold text-white hover:bg-black/90 backdrop-blur"
          >
            PASS
          </button>
          <button
            type="button"
            onClick={() => setHandSorted(!handSorted)}
            className="rounded-xl border border-cyan-400/40 bg-black/70 px-3 md:px-4 py-1.5 md:py-2 text-[11px] md:text-xs font-bold text-cyan-300 hover:bg-black/90 backdrop-blur"
          >
            SORT
          </button>
          <button
            type="button"
            onClick={() => setChatOpen(!chatOpen)}
            className="rounded-xl border border-cyan-400/40 bg-black/70 px-2.5 md:px-3 py-1.5 md:py-2 text-[11px] md:text-xs font-bold text-cyan-300 hover:bg-black/90 backdrop-blur flex items-center gap-1"
          >
            <MessageSquare className="size-3.5" />
            <span className="hidden sm:inline">CHAT</span>
          </button>
        </div>

        {/* Interactive Game Log (Top Left) */}
        <div className="absolute left-3 top-10 md:top-12 z-20">
          <button
            type="button"
            onClick={() => setLogOpen(!logOpen)}
            className="rounded-lg border border-cyan-400/50 bg-black/75 px-2.5 py-1 text-[10px] md:text-[11px] font-bold text-cyan-300 shadow hover:bg-black/90 backdrop-blur"
          >
            LOG {logOpen ? "▲" : "▼"}
          </button>
          {logOpen ? (
            <div className="absolute left-0 mt-1.5 w-60 md:w-64 rounded-xl border border-cyan-400/40 bg-[#071322]/95 p-3 text-[11px] shadow-2xl backdrop-blur text-ivory">
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-cyan-300 uppercase tracking-wider">Play History</span>
                <button type="button" onClick={() => setLogOpen(false)} className="text-muted hover:text-white">
                  <X className="size-3.5" />
                </button>
              </div>
              <p className="text-xs text-cyan-300/90">{model.note}</p>
              <div className="mt-2 space-y-1 text-[10px] text-muted">
                {model.names.map((n, i) => (
                  <div key={n} className="flex justify-between">
                    <span>{i === model.viewer ? "You" : n}</span>
                    <span className="text-cyan-300 font-bold">{model.counts[i]} cards · {model.scores[i]} pts</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* Interactive Game Chat Drawer (Bottom Right) */}
        {chatOpen ? (
          <div className="absolute right-3 bottom-12 z-40 w-64 md:w-72 rounded-2xl border border-cyan-400/40 bg-[#071322]/95 p-3 shadow-2xl backdrop-blur flex flex-col gap-2">
            <div className="flex items-center justify-between border-b border-cyan-400/30 pb-1.5">
              <span className="text-xs font-bold text-cyan-300 tracking-wider">GAME CHAT</span>
              <button type="button" onClick={() => setChatOpen(false)} className="text-muted hover:text-white">
                <X className="size-4" />
              </button>
            </div>

            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 text-xs">
              {messages.length === 0 ? (
                <p className="text-[11px] text-muted italic">No messages yet. Send a quick chat below!</p>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className={`flex flex-col ${m.self ? "items-end" : "items-start"}`}>
                    <span className="text-[9px] text-cyan-300">{m.sender}</span>
                    <span className={`rounded-xl px-2.5 py-1 text-xs ${m.self ? "bg-cyan-400 text-ink font-semibold" : "bg-black/60 text-ivory"}`}>
                      {m.text}
                    </span>
                  </div>
                ))
              )}
            </div>

            {/* Quick emoji chips */}
            <div className="flex gap-1.5 overflow-x-auto py-1">
              {["UNO!", "🔥 Reverse!", "😂 +4 Take it!", "GG!"].map((quick) => (
                <button
                  key={quick}
                  type="button"
                  onClick={() => onSendChat(quick)}
                  className="whitespace-nowrap rounded-full border border-cyan-400/40 bg-black/60 px-2 py-0.5 text-[10px] text-cyan-300 hover:bg-cyan-400 hover:text-ink"
                >
                  {quick}
                </button>
              ))}
            </div>

            <form onSubmit={handleSendChat} className="flex gap-1.5">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Send a message..."
                maxLength={80}
                className="min-w-0 flex-1 rounded-xl border border-cyan-400/40 bg-black/60 px-2.5 py-1 text-xs text-ivory outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={!chatInput.trim()}
                className="rounded-xl bg-cyan-400 p-1.5 text-ink hover:brightness-105 disabled:opacity-40"
              >
                <Send className="size-3.5" />
              </button>
            </form>
          </div>
        ) : null}

        {/* Wild Color Selection Modal */}
        {model.mustColor ? (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="rounded-3xl border-2 border-cyan-400 bg-[#071322] p-5 md:p-6 shadow-2xl text-center space-y-4 max-w-xs md:max-w-sm w-full mx-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">WILD ACTION</span>
                <h3 className="font-display text-xl md:text-2xl font-black text-ivory mt-0.5">Select Next Color</h3>
                <p className="text-xs text-muted mt-1">Choose the active color for the table</p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 md:gap-3">
                {UCOLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => onColor(color)}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl p-3 md:p-4 shadow-xl font-black text-xs md:text-sm text-white transition transform hover:scale-105 ${
                      color === "red"
                        ? "bg-red-600 shadow-[0_0_15px_#ef4444]"
                        : color === "yellow"
                          ? "bg-yellow-500 text-ink shadow-[0_0_15px_#facc15]"
                          : color === "green"
                            ? "bg-green-600 shadow-[0_0_15px_#22c55e]"
                            : "bg-blue-600 shadow-[0_0_15px_#3b82f6]"
                    }`}
                  >
                    <span>{COLOR_LABEL[color]}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* Round Over / Match Over Modal */}
        {model.canAdvance ? (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm animate-in fade-in">
            <div className="rounded-3xl border-2 border-cyan-400 bg-[#071322] p-6 text-center space-y-4 shadow-2xl max-w-sm w-full mx-4">
              <h3 className="font-display text-2xl font-black text-cyan-300">Round Won!</h3>
              <p className="text-sm text-ivory">{model.note}</p>
              <button
                type="button"
                onClick={onNext}
                className="w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 py-3 text-sm font-black text-ink shadow-[0_0_20px_rgba(0,240,255,0.7)] hover:brightness-110"
              >
                Deal Next Round
              </button>
            </div>
          </div>
        ) : null}

        {model.canRematch ? (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm animate-in fade-in">
            <div className="rounded-3xl border-2 border-cyan-400 bg-[#071322] p-6 text-center space-y-4 shadow-2xl max-w-sm w-full mx-4">
              <h3 className="font-display text-2xl font-black text-cyan-300">Match Finished!</h3>
              <p className="text-sm text-ivory">{model.note}</p>
              <button
                type="button"
                onClick={onRematch}
                className="w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 py-3 text-sm font-black text-ink shadow-[0_0_20px_rgba(0,240,255,0.7)] hover:brightness-110"
              >
                Play New Match
              </button>
            </div>
          </div>
        ) : null}
    </div>
  );
}
