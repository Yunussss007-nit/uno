import { MessageSquare, Mic, MicOff, PhoneCall, PhoneOff, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  ts: number;
  self?: boolean;
}

const QUICK_CHATS = ["Good luck!", "Nice move!", "UNO!", "Well played!"];

export function RemoteAudioPlayer({ stream }: { stream: MediaStream }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = stream;
    void el.play().catch(() => {});
  }, [stream]);
  return <audio ref={ref} autoPlay playsInline />;
}

export function VoiceCallControls({
  inCall,
  micMuted,
  remoteVoiceCount,
  isRoom,
  callError,
  onJoinCall,
  onLeaveCall,
  onToggleMute,
}: {
  inCall: boolean;
  micMuted: boolean;
  remoteVoiceCount: number;
  isRoom: boolean;
  callError: string | null;
  onJoinCall: () => void;
  onLeaveCall: () => void;
  onToggleMute: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!inCall ? (
        <button
          type="button"
          onClick={onJoinCall}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-baize-bright/60 bg-baize/30 px-3 py-1.5 text-xs font-semibold text-ivory transition hover:bg-baize/50"
        >
          <PhoneCall className="size-3.5" />
          Voice Call
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={onToggleMute}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              micMuted
                ? "border-crimson/60 bg-crimson/20 text-ivory"
                : "border-baize-bright/60 bg-baize/40 text-ivory"
            }`}
          >
            {micMuted ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
            {micMuted ? "Unmute" : "Mute"}
          </button>
          <button
            type="button"
            onClick={onLeaveCall}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-crimson/60 bg-crimson/25 px-3 py-1.5 text-xs font-semibold text-ivory transition hover:bg-crimson/40"
          >
            <PhoneOff className="size-3.5" />
            End Call
          </button>
          <span className="text-xs text-muted">
            {isRoom
              ? remoteVoiceCount > 0
                ? `${remoteVoiceCount} connected`
                : "Mic live · waiting for peers"
              : "Mic live (local)"}
          </span>
        </>
      )}
      {callError ? <span className="text-xs text-crimson">{callError}</span> : null}
    </div>
  );
}

export function TableChatPanel({
  open,
  messages,
  isRoom,
  unread,
  onToggle,
  onSend,
}: {
  open: boolean;
  messages: ChatMessage[];
  isRoom: boolean;
  unread: number;
  onToggle: () => void;
  onSend: (text: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, open]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setDraft("");
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggle}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-felt px-3 py-1.5 text-xs font-semibold text-ivory transition hover:border-brass/60"
      >
        <MessageSquare className="size-3.5 text-brass" />
        Chat
        {unread > 0 ? (
          <span className="ml-0.5 rounded-full bg-brass px-1.5 py-0.2 text-[11px] font-bold tabular-nums text-ink">
            {unread}
          </span>
        ) : null}
      </button>
    );
  }

  return (
    <aside className="flex h-80 flex-col rounded-xl border border-line bg-felt shadow-xl lg:h-full">
      <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
        <div>
          <h3 className="text-sm font-semibold text-ivory">Table Chat</h3>
          <p className="text-[11px] text-muted">
            {isRoom ? "Live peer-to-peer room chat" : "Local table log (invite friends for live chat)"}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-label="Close chat"
          className="rounded-lg p-1 text-muted hover:bg-felt-deep hover:text-ivory"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3 text-xs">
        {messages.length === 0 ? (
          <p className="py-6 text-center text-muted">
            No messages yet. Say hello or tap a quick phrase below.
          </p>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.self ? "items-end" : "items-start"}`}
            >
              <span className="mb-0.5 text-[11px] text-muted">{m.sender}</span>
              <p
                className={`max-w-[85%] rounded-xl px-3 py-1.5 text-xs ${
                  m.self ? "bg-brass text-ink font-medium" : "bg-felt-deep text-ivory"
                }`}
              >
                {m.text}
              </p>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      <div className="flex gap-1.5 overflow-x-auto border-t border-line/70 px-3 py-2">
        {QUICK_CHATS.map((phrase) => (
          <button
            key={phrase}
            type="button"
            onClick={() => onSend(phrase)}
            className="shrink-0 whitespace-nowrap rounded-lg border border-line bg-felt-deep px-2.5 py-1 text-[11px] font-medium text-ivory hover:border-brass/60"
          >
            {phrase}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex gap-2 border-t border-line p-2.5">
        <input
          type="text"
          value={draft}
          maxLength={240}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write a message..."
          className="min-w-0 flex-1 rounded-lg border border-line bg-felt-deep px-3 py-1.5 text-xs text-ivory outline-none focus:border-brass"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label="Send message"
          className="grid size-8 shrink-0 place-items-center rounded-lg bg-brass text-ink disabled:opacity-40"
        >
          <Send className="size-3.5" />
        </button>
      </form>
    </aside>
  );
}
