import { MessageSquare, RotateCw, Send, Shield, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useState } from "react";
import { FaceCard, SuitIcon } from "@/components/baazi/cards";
import { VoiceCallControls, type ChatMessage } from "@/components/baazi/comms-panel";
import { SUIT_META, SUITS, type Suit, type TurupModel } from "@/lib/games/turup";

export function TurupTable({
  model,
  onTrump,
  onPlay,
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
  model: TurupModel;
  onTrump: (suit: Suit) => void;
  onPlay: (cardId: string) => void;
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

  const shown = model.trick.length ? model.trick : (model.lastTrick ?? []);
  const toggleSound = () => setSoundOff(!soundOff);

  const displayHand = handSorted
    ? [...model.yourHand].sort((a, b) => a.suit.localeCompare(b.suit) || a.rank.localeCompare(b.rank))
    : model.yourHand;

  const handleCardClick = (cardId: string) => {
    if (selectedCardId === cardId) {
      if (model.youCanAct && model.phase.kind === "play" && model.legalIds.includes(cardId)) {
        onPlay(cardId);
        setSelectedCardId(null);
      }
    } else {
      setSelectedCardId(cardId);
    }
  };

  const handlePlaySelected = () => {
    if (selectedCardId && model.youCanAct && model.phase.kind === "play" && model.legalIds.includes(selectedCardId)) {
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

  const bgImage = isPortrait
    ? "url('/assets/images/turup_clean_table_1798652319134.jpg')"
    : "url('/assets/images/turup_landscape_clean_1798652354207.jpg')";

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden bg-cover bg-center select-none"
      style={{ backgroundImage: bgImage }}
    >
      {/* Top Header Bar across full table */}
      <header className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-3 md:px-6 py-2 md:py-2.5 bg-black/45 backdrop-blur-md border-b border-gold/20">
        <div className="flex items-center gap-1.5 md:gap-2">
          <div className="flex items-center gap-1.5 font-display text-xs md:text-sm font-bold tracking-wider text-gold drop-shadow">
            <Shield className="size-3.5 md:size-4 text-amber-400" />
            <span>TURUP CHAAL: COURT PIECE</span>
            {roomCode ? <span className="text-white/70">· {roomCode}</span> : null}
          </div>
        </div>

        {/* Live Trick Score Capsule in Center-Top (No Pot, No Coins) */}
        <div className="hidden sm:flex items-center gap-2 rounded-full border border-gold/50 bg-black/80 px-4 py-1 text-xs font-bold text-gold shadow-md backdrop-blur">
          <span>TRICKS WON:</span>
          <span className="text-ivory">Team 1 ({model.tricksWon[0]})</span>
          <span className="text-gold/50">vs</span>
          <span className="text-ivory">Team 2 ({model.tricksWon[1]})</span>
          <span className="text-gold/50">·</span>
          <span className="text-amber-400">Target 7 Tricks</span>
        </div>

        <div className="flex items-center gap-1.5 md:gap-2">
          {/* Toggle Portrait / Landscape Table Orientation */}
          <button
            type="button"
            onClick={() => setIsPortrait(!isPortrait)}
            title="Toggle Vertical / Horizontal Table"
            className="rounded-lg border border-gold/40 bg-black/60 px-2 py-1 text-[11px] font-bold text-gold hover:bg-black/80 backdrop-blur flex items-center gap-1"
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
            className="rounded-lg border border-gold/40 bg-black/60 p-1.5 text-gold hover:bg-black/80 backdrop-blur"
          >
            {soundOff ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="rounded-lg border border-white/30 bg-black/60 px-2.5 md:px-3 py-1 text-xs font-semibold text-ivory hover:bg-black/80 backdrop-blur"
          >
            LEAVE TABLE
          </button>
        </div>
      </header>

        {/* Center Live Trick Cards Area */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center pointer-events-none ${
            isPortrait ? "top-[48%]" : "top-[48%]"
          }`}
        >
          {shown.length > 0 ? (
            <div className="flex items-center gap-1.5 md:gap-2 bg-black/50 p-1.5 md:p-2 rounded-2xl border border-gold/40 backdrop-blur-sm shadow-2xl">
              {shown.map((p) => (
                <div key={`${p.seat}-${p.card.id}`} className="flex flex-col items-center gap-1 animate-in zoom-in-95 duration-150">
                  <FaceCard card={p.card} size="sm" />
                  <span className="rounded bg-black/80 px-1 py-0.5 text-[8px] md:text-[9px] font-bold text-gold border border-gold/40">
                    {p.seat === model.viewer ? "YOU" : model.names[p.seat]}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          <div className="mt-1.5 rounded-full border border-gold/50 bg-black/75 px-3 py-0.5 text-[9px] md:text-[10px] font-bold tracking-widest text-gold shadow backdrop-blur">
            {model.trump ? `TRUMP: ${SUIT_META[model.trump].local.toUpperCase()}` : "CURRENT TRICK / CHAAL"}
          </div>
        </div>

        {/* Turn Notice Message Bar */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-20 pointer-events-none w-11/12 max-w-sm text-center ${
            isPortrait ? "top-[64%]" : "top-[62%]"
          }`}
        >
          <p className="rounded-full bg-black/80 px-3 py-1 text-xs font-semibold text-gold border border-gold/40 shadow-lg backdrop-blur truncate">
            {model.note}
          </p>
        </div>

        {/* Interactive Bottom Hand of Cards */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-30 w-full max-w-[96%] flex flex-col items-center pointer-events-auto ${
            isPortrait ? "bottom-12" : "bottom-11"
          }`}
        >
          {/* Phase Badge */}
          {model.phase.kind === "trump" ? (
            <div className="mb-1 rounded-full border border-gold/60 bg-black/85 px-3 py-0.5 text-[10px] font-bold text-amber-300 shadow">
              {model.youCanAct ? "⭐ YOUR 5 CARDS — CHOOSE TRUMP" : `⏳ 5 CARDS DEALT — ${model.names[model.caller]} CHOOSING TRUMP`}
            </div>
          ) : null}

          <div className="w-full flex items-end justify-center overflow-x-auto scrollbar-none py-1">
            <div
              className={`flex items-end justify-center ${
                displayHand.length > 10
                  ? isPortrait ? "-space-x-7" : "-space-x-6"
                  : displayHand.length > 7
                    ? isPortrait ? "-space-x-5" : "-space-x-4"
                    : isPortrait ? "-space-x-3" : "-space-x-2"
              }`}
            >
              {displayHand.length === 0 ? (
                <span className="rounded-lg bg-black/80 px-3 py-1 text-xs text-gold">Hand empty</span>
              ) : (
                displayHand.map((card, idx) => {
                  const total = displayHand.length;
                  const mid = (total - 1) / 2;
                  const offset = idx - mid;
                  const rot = offset * 2;
                  const legal = model.legalIds.includes(card.id);
                  const isPlayable = model.youCanAct && model.phase.kind === "play" && legal;
                  const isSelected = selectedCardId === card.id;
                  const cardSize = isPortrait && displayHand.length > 8 ? "xs" : "sm";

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
                      <FaceCard
                        card={card}
                        hot={isSelected || isPlayable}
                        muted={model.youCanAct && model.phase.kind === "play" && !legal}
                        onClick={() => handleCardClick(card.id)}
                        size={cardSize}
                      />
                      {isSelected && isPlayable ? (
                        <div className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-ink shadow">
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

        {/* Interactive Bottom Action Bar Buttons */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 md:gap-2 ${
            isPortrait ? "bottom-2" : "bottom-2"
          }`}
        >
          <button
            type="button"
            disabled={!model.youCanAct || model.phase.kind !== "play"}
            onClick={handlePlaySelected}
            className="rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 px-4 md:px-5 py-1.5 md:py-2 text-[11px] md:text-xs font-black text-ink shadow-[0_0_15px_rgba(255,215,0,0.5)] transition hover:brightness-110 disabled:opacity-40"
          >
            PLAY CARD
          </button>
          <button
            type="button"
            onClick={() => setSelectedCardId(null)}
            className="rounded-xl border border-white/20 bg-black/70 px-3 md:px-4 py-1.5 md:py-2 text-[11px] md:text-xs font-bold text-white hover:bg-black/90 backdrop-blur"
          >
            PASS
          </button>
          <button
            type="button"
            onClick={() => setHandSorted(!handSorted)}
            className="rounded-xl border border-gold/40 bg-black/70 px-3 md:px-4 py-1.5 md:py-2 text-[11px] md:text-xs font-bold text-gold hover:bg-black/90 backdrop-blur"
          >
            SORT
          </button>
          <button
            type="button"
            onClick={() => setChatOpen(!chatOpen)}
            className="rounded-xl border border-gold/40 bg-black/70 px-2.5 md:px-3 py-1.5 md:py-2 text-[11px] md:text-xs font-bold text-gold hover:bg-black/90 backdrop-blur flex items-center gap-1"
          >
            <MessageSquare className="size-3.5" />
            <span className="hidden sm:inline">CHAT</span>
          </button>
        </div>

        {/* Interactive Game Log Button (Top Left) */}
        <div className="absolute left-3 top-10 md:top-12 z-20">
          <button
            type="button"
            onClick={() => setLogOpen(!logOpen)}
            className="rounded-lg border border-gold/50 bg-black/75 px-2.5 py-1 text-[10px] md:text-[11px] font-bold text-gold shadow hover:bg-black/90 backdrop-blur"
          >
            LOG {logOpen ? "▲" : "▼"}
          </button>
          {logOpen ? (
            <div className="absolute left-0 mt-1.5 w-60 md:w-64 rounded-xl border border-gold/40 bg-[#072214]/95 p-3 text-[11px] shadow-2xl backdrop-blur text-ivory">
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-gold uppercase tracking-wider">Trick History</span>
                <button type="button" onClick={() => setLogOpen(false)} className="text-muted hover:text-white">
                  <X className="size-3.5" />
                </button>
              </div>
              <p className="text-xs text-gold/90">{model.note}</p>
              <div className="mt-2 space-y-1 text-[10px] text-muted">
                <p>Team 1 Tricks: {model.tricksWon[0]}</p>
                <p>Team 2 Tricks: {model.tricksWon[1]}</p>
                <p>Target Tricks to Win: 7</p>
              </div>
            </div>
          ) : null}
        </div>

        {/* Interactive Game Chat Drawer (Bottom Right) */}
        {chatOpen ? (
          <div className="absolute right-3 bottom-12 z-40 w-64 md:w-72 rounded-2xl border border-gold/40 bg-[#072214]/95 p-3 shadow-2xl backdrop-blur flex flex-col gap-2">
            <div className="flex items-center justify-between border-b border-gold/30 pb-1.5">
              <span className="text-xs font-bold text-gold tracking-wider">GAME CHAT</span>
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
                    <span className="text-[9px] text-gold">{m.sender}</span>
                    <span className={`rounded-xl px-2.5 py-1 text-xs ${m.self ? "bg-gold text-ink font-semibold" : "bg-black/60 text-ivory"}`}>
                      {m.text}
                    </span>
                  </div>
                ))
              )}
            </div>

            {/* Quick emoji chips */}
            <div className="flex gap-1.5 overflow-x-auto py-1">
              {["👍 Nice move!", "😂 Close game", "🔥 Playing well!", "😎 GG!"].map((quick) => (
                <button
                  key={quick}
                  type="button"
                  onClick={() => onSendChat(quick)}
                  className="whitespace-nowrap rounded-full border border-gold/40 bg-black/60 px-2 py-0.5 text-[10px] text-gold hover:bg-gold hover:text-ink"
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
                className="min-w-0 flex-1 rounded-xl border border-gold/40 bg-black/60 px-2.5 py-1 text-xs text-ivory outline-none focus:border-gold"
              />
              <button
                type="submit"
                disabled={!chatInput.trim()}
                className="rounded-xl bg-gold p-1.5 text-ink hover:brightness-105 disabled:opacity-40"
              >
                <Send className="size-3.5" />
              </button>
            </form>
          </div>
        ) : null}

        {/* Trump Selection Modal Overlay */}
        {model.youCanAct && model.phase.kind === "trump" ? (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="rounded-3xl border-2 border-gold bg-[#072214] p-4 md:p-6 shadow-2xl text-center space-y-3.5 max-w-sm md:max-w-md w-full mx-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-gold">HUKUM / TURUP</span>
                <h3 className="font-display text-xl md:text-2xl font-black text-ivory mt-0.5">Choose Trump Suit</h3>
                <p className="text-xs text-muted mt-0.5">Select the dominating suit from your 5 dealt cards</p>
              </div>

              {/* Show player's 5 dealt cards directly inside the modal */}
              <div className="flex flex-col items-center gap-1.5 bg-black/50 p-2.5 rounded-2xl border border-gold/30">
                <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wider">Aapke 5 Patte (Your 5 Cards)</span>
                <div className="flex items-center justify-center -space-x-3 sm:-space-x-4 py-1">
                  {model.yourHand.map((c) => (
                    <FaceCard key={c.id} card={c} size="xs" />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 md:gap-3">
                {SUITS.map((suit) => {
                  const meta = SUIT_META[suit];
                  const count = model.yourHand.filter((c) => c.suit === suit).length;
                  return (
                    <button
                      key={suit}
                      type="button"
                      onClick={() => onTrump(suit)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-2xl border p-2.5 md:p-3.5 shadow-xl transition transform hover:scale-105 ${
                        meta.red
                          ? "border-red-500/60 bg-red-950/40 text-red-400 hover:bg-red-900/60"
                          : "border-amber-400/60 bg-black/60 text-gold hover:bg-black/90"
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <SuitIcon suit={suit} className="size-6 md:size-7" />
                        <span className="font-bold text-xs md:text-sm text-ivory">{meta.local}</span>
                      </div>
                      <span className="text-[10px] md:text-[11px] font-semibold text-amber-200/90 bg-black/50 px-2 py-0.5 rounded-full border border-gold/20">
                        {count} {count === 1 ? "card" : "cards"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {/* Round Over / Rubber Over Modal */}
        {model.canAdvance ? (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm animate-in fade-in">
            <div className="rounded-3xl border-2 border-gold bg-[#072214] p-6 text-center space-y-4 shadow-2xl max-w-sm w-full mx-4">
              <h3 className="font-display text-2xl font-black text-gold">Hand Complete!</h3>
              <p className="text-sm text-ivory">{model.note}</p>
              <button
                type="button"
                onClick={onNext}
                className="w-full rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 py-3 text-sm font-black text-ink shadow-[0_0_20px_rgba(255,215,0,0.5)] hover:brightness-110"
              >
                Deal Next Hand
              </button>
            </div>
          </div>
        ) : null}

        {model.canRematch ? (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm animate-in fade-in">
            <div className="rounded-3xl border-2 border-gold bg-[#072214] p-6 text-center space-y-4 shadow-2xl max-w-sm w-full mx-4">
              <h3 className="font-display text-2xl font-black text-gold">Rubber Finished!</h3>
              <p className="text-sm text-ivory">{model.note}</p>
              <button
                type="button"
                onClick={onRematch}
                className="w-full rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 py-3 text-sm font-black text-ink shadow-[0_0_20px_rgba(255,215,0,0.5)] hover:brightness-110"
              >
                Play New Rubber
              </button>
            </div>
          </div>
        ) : null}
    </div>
  );
}
