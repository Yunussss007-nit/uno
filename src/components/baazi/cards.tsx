import { ArrowLeftRight, Ban, Crown } from "lucide-react";
import { SUIT_META, type Rank, type Suit, type TCard } from "@/lib/games/turup";
import type { UCard, UColor } from "@/lib/games/uno";
import { cardLabel } from "@/lib/games/uno";

export function SuitIcon({ suit, className }: { suit: Suit; className?: string }) {
  const props = { viewBox: "0 0 24 24", className, "aria-hidden": true as const };
  if (suit === "H") {
    return (
      <svg {...props}>
        <path
          fill="currentColor"
          d="M12 20.6s-7.2-4.6-7.2-9.4a4 4 0 0 1 7.2-2.4 4 4 0 0 1 7.2 2.4c0 4.8-7.2 9.4-7.2 9.4z"
        />
      </svg>
    );
  }
  if (suit === "D") {
    return (
      <svg {...props}>
        <path fill="currentColor" d="M12 2.8 19.6 12 12 21.2 4.4 12z" />
      </svg>
    );
  }
  if (suit === "C") {
    return (
      <svg {...props}>
        <circle cx="12" cy="7.5" r="3.4" fill="currentColor" />
        <circle cx="7.8" cy="13.2" r="3.4" fill="currentColor" />
        <circle cx="16.2" cy="13.2" r="3.4" fill="currentColor" />
        <path fill="currentColor" d="M10.8 13h2.4l1.3 7.2h-5z" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <path
        fill="currentColor"
        d="M12 2.8c3.1 3.7 6.8 5.8 6.8 9.8a6.8 6.8 0 0 1-13.6 0c0-4 3.7-6.1 6.8-9.8z"
      />
      <path fill="currentColor" d="M10.7 15.8h2.6l1.3 5.2h-5.2z" />
    </svg>
  );
}

// Traditional playing card pip positions (x%, y%, flipped?)
type PipPos = [number, number, boolean?];
const PIP_LAYOUT: Partial<Record<Rank, PipPos[]>> = {
  "2": [
    [50, 22],
    [50, 78, true],
  ],
  "3": [
    [50, 20],
    [50, 50],
    [50, 80, true],
  ],
  "4": [
    [32, 22],
    [68, 22],
    [32, 78, true],
    [68, 78, true],
  ],
  "5": [
    [32, 22],
    [68, 22],
    [50, 50],
    [32, 78, true],
    [68, 78, true],
  ],
  "6": [
    [32, 20],
    [68, 20],
    [32, 50],
    [68, 50],
    [32, 80, true],
    [68, 80, true],
  ],
  "7": [
    [32, 20],
    [68, 20],
    [50, 35],
    [32, 50],
    [68, 50],
    [32, 80, true],
    [68, 80, true],
  ],
  "8": [
    [32, 20],
    [68, 20],
    [50, 35],
    [32, 50],
    [68, 50],
    [50, 65, true],
    [32, 80, true],
    [68, 80, true],
  ],
  "9": [
    [32, 18],
    [68, 18],
    [32, 39],
    [68, 39],
    [50, 50],
    [32, 61, true],
    [68, 61, true],
    [32, 82, true],
    [68, 82, true],
  ],
  "10": [
    [32, 18],
    [68, 18],
    [50, 29],
    [32, 39],
    [68, 39],
    [32, 61, true],
    [68, 61, true],
    [50, 71, true],
    [32, 82, true],
    [68, 82, true],
  ],
};

export function FaceCard({
  card,
  hot,
  muted,
  onClick,
  size = "md",
}: {
  card: TCard;
  hot?: boolean;
  muted?: boolean;
  onClick?: () => void;
  size?: "md" | "sm" | "xs";
}) {
  const red = SUIT_META[card.suit].red;
  const isXs = size === "xs";
  const dim = size === "sm" || isXs;
  const isCourt = card.rank === "J" || card.rank === "Q" || card.rank === "K";
  const isAce = card.rank === "A";
  const pips = PIP_LAYOUT[card.rank];

  const sizeClass = isXs ? "h-16 w-11" : dim ? "h-20 w-14" : "h-28 w-20";

  const cls = [
    "relative shrink-0 select-none overflow-hidden rounded-xl border border-amber-500/60 bg-[#0C0E14] shadow-2xl transition-transform duration-150",
    sizeClass,
    red ? "text-[#E63946]" : "text-[#F1C40F]",
    hot
      ? "-translate-y-2.5 border-amber-400 ring-2 ring-amber-400/90 shadow-[0_0_20px_rgba(241,196,15,0.6)]"
      : "",
    muted ? "opacity-45 saturate-75" : "",
    onClick ? "hover:-translate-y-2 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer" : "",
  ].join(" ");

  const cornerClass = isXs ? "text-[9px] leading-none" : dim ? "text-[11px] leading-none" : "text-[13px] leading-none";
  const cornerPipClass = isXs ? "size-2" : dim ? "size-2.5" : "size-3";

  const body = (
    <div className="relative flex h-full w-full flex-col justify-between p-1.5 bg-[radial-gradient(ellipse_at_center,rgba(26,31,44,0.8)_0%,rgba(12,14,20,0.95)_100%)]">
      {/* Ornate Gold Border Accent */}
      <div className="absolute inset-1 rounded-lg border border-amber-500/30 pointer-events-none" />

      {/* Top-left index */}
      <span
        className={`absolute left-2 top-1.5 z-10 flex flex-col items-center font-bold tracking-tight ${cornerClass}`}
      >
        <span>{card.rank}</span>
        <SuitIcon suit={card.suit} className={cornerPipClass} />
      </span>

      {/* Bottom-right inverted index */}
      <span
        className={`absolute bottom-1.5 right-2 z-10 flex rotate-180 flex-col items-center font-bold tracking-tight ${cornerClass}`}
      >
        <span>{card.rank}</span>
        <SuitIcon suit={card.suit} className={cornerPipClass} />
      </span>

      {/* Center artwork: Pips, Court Frame, or Ornate Ace */}
      {isAce ? (
        <div className="grid h-full w-full place-items-center z-10">
          <div className="grid place-items-center rounded-full border border-amber-500/40 bg-amber-500/10 p-2 shadow-inner">
            <SuitIcon suit={card.suit} className={dim ? "size-7" : "size-10"} />
          </div>
        </div>
      ) : isCourt ? (
        <div className="absolute inset-x-3 inset-y-3 z-10 flex flex-col items-center justify-center rounded-md border border-amber-500/40 bg-[#151922] shadow-inner">
          <Crown className={`${dim ? "size-3.5" : "size-4"} text-amber-400`} />
          <span className={`font-display font-bold leading-none text-amber-200 ${dim ? "text-base" : "text-xl"}`}>
            {card.rank}
          </span>
          <SuitIcon suit={card.suit} className={dim ? "size-3.5" : "size-5"} />
        </div>
      ) : pips && !dim ? (
        <div className="pointer-events-none absolute inset-x-3.5 inset-y-2.5 z-10">
          {pips.map(([x, y, flip], idx) => (
            <span
              key={idx}
              style={{ left: `${x}%`, top: `${y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 ${flip ? "rotate-180" : ""}`}
            >
              <SuitIcon suit={card.suit} className="size-3.5" />
            </span>
          ))}
        </div>
      ) : (
        <div className="grid h-full w-full place-items-center z-10">
          <SuitIcon suit={card.suit} className="size-5" />
        </div>
      )}
    </div>
  );

  const label = `${card.rank} of ${SUIT_META[card.suit].local}`;
  if (!onClick) {
    return (
      <div className={cls} aria-label={label}>
        {body}
      </div>
    );
  }
  return (
    <button type="button" className={cls} onClick={onClick} aria-label={label}>
      {body}
    </button>
  );
}

export function CardBack({ size = "md" }: { size?: "md" | "sm" }) {
  const dim = size === "sm";
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-xl border border-amber-500/70 bg-[#0C0E14] p-1 shadow-2xl ${
        dim ? "h-16 w-11" : "h-32 w-22"
      }`}
      aria-hidden="true"
    >
      <div className="absolute inset-1 rounded-lg border border-amber-500/40" />
      <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(30,20,10,0.9)_0%,rgba(10,12,18,0.98)_100%)]">
        <div className={`rotate-45 border border-amber-400/80 bg-amber-950/80 shadow-inner grid place-items-center ${dim ? "size-3" : "size-6"}`}>
          <div className="size-1.5 rounded-full bg-amber-400" />
        </div>
      </div>
    </div>
  );
}

const UNO_BG: Record<UColor, string> = {
  red: "bg-[#D72600] text-white",
  yellow: "bg-[#EAB308] text-stone-950",
  green: "bg-[#2E9E3B] text-white",
  blue: "bg-[#0B63CE] text-white",
};

const UNO_INK: Record<UColor, string> = {
  red: "text-[#D72600]",
  yellow: "text-[#CA8A04]",
  green: "text-[#2E9E3B]",
  blue: "text-[#0B63CE]",
};

function WildQuadOval({ size = "md" }: { size?: "md" | "sm" | "xs" }) {
  const isXs = size === "xs";
  const dim = size === "sm" || isXs;
  return (
    <div
      className={`relative overflow-hidden rounded-full border-2 border-amber-300 shadow-inner -rotate-[22deg] ${
        isXs ? "h-8 w-6" : dim ? "h-10 w-7" : "h-16 w-11"
      }`}
    >
      <div className="grid h-full w-full grid-cols-2 grid-rows-2">
        <span className="bg-[#D72600]" />
        <span className="bg-[#0B63CE]" />
        <span className="bg-[#EAB308]" />
        <span className="bg-[#2E9E3B]" />
      </div>
    </div>
  );
}

function WildCornerGlyph() {
  return (
    <span className="inline-grid size-3.5 -rotate-12 grid-cols-2 grid-rows-2 overflow-hidden rounded-full border border-amber-300">
      <span className="bg-[#D72600]" />
      <span className="bg-[#0B63CE]" />
      <span className="bg-[#EAB308]" />
      <span className="bg-[#2E9E3B]" />
    </span>
  );
}

function DrawTwoGlyph({ color, dim }: { color: UColor | null; dim: boolean }) {
  const fill = color ? UNO_BG[color] : "bg-stone-700 text-white";
  return (
    <div className={`relative ${dim ? "h-7 w-6" : "h-10 w-8"}`}>
      <span
        className={`absolute left-0 top-1.5 block rounded border-2 border-white shadow ${fill} ${
          dim ? "h-5 w-3.5" : "h-7 w-5"
        }`}
      />
      <span
        className={`absolute right-0 top-0 block rounded border-2 border-white shadow ${fill} ${
          dim ? "h-5 w-3.5" : "h-7 w-5"
        }`}
      />
    </div>
  );
}

function WildFourGlyph({ dim }: { dim: boolean }) {
  return (
    <div className={`relative ${dim ? "h-8 w-8" : "h-11 w-11"}`}>
      <span
        className={`absolute left-0.5 top-2 block -rotate-12 rounded border border-white bg-[#D72600] shadow ${
          dim ? "h-4 w-2.5" : "h-6 w-4"
        }`}
      />
      <span
        className={`absolute left-2 top-0.5 block -rotate-3 rounded border border-white bg-[#0B63CE] shadow ${
          dim ? "h-4 w-2.5" : "h-6 w-4"
        }`}
      />
      <span
        className={`absolute right-2 top-2 block rotate-6 rounded border border-white bg-[#EAB308] shadow ${
          dim ? "h-4 w-2.5" : "h-6 w-4"
        }`}
      />
      <span
        className={`absolute right-0.5 top-1 block rotate-12 rounded border border-white bg-[#2E9E3B] shadow ${
          dim ? "h-4 w-2.5" : "h-6 w-4"
        }`}
      />
    </div>
  );
}

export function UnoFace({
  card,
  hot,
  muted,
  onClick,
  size = "md",
}: {
  card: UCard;
  hot?: boolean;
  muted?: boolean;
  onClick?: () => void;
  size?: "md" | "sm" | "xs";
}) {
  const isXs = size === "xs";
  const dim = size === "sm" || isXs;
  const wild = card.color === null;
  const sizeClass = isXs ? "h-17 w-12" : dim ? "h-22 w-15" : "h-32 w-22";
  const outerCls = [
    "relative shrink-0 select-none rounded-2xl border border-amber-500/60 bg-[#0C0E14] p-1 shadow-2xl transition-transform duration-150",
    sizeClass,
    hot ? "-translate-y-2.5 ring-2 ring-amber-400 shadow-[0_0_20px_rgba(241,196,15,0.6)]" : "",
    muted ? "opacity-45 saturate-75" : "",
    onClick ? "hover:-translate-y-2 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer" : "",
  ].join(" ");

  const innerBg = wild ? "bg-[#18181B] text-white" : UNO_BG[card.color!];
  const cornerText =
    card.kind === "n"
      ? String(card.n)
      : card.kind === "d2"
        ? "+2"
        : card.kind === "w4"
          ? "+4"
          : "";
  const needsUnderline = card.kind === "n" && (card.n === 6 || card.n === 9);

  const cornerNode =
    card.kind === "skip" ? (
      <Ban className={isXs ? "size-2.5" : dim ? "size-3" : "size-3.5"} strokeWidth={2.7} />
    ) : card.kind === "rev" ? (
      <ArrowLeftRight className={isXs ? "size-2.5" : dim ? "size-3" : "size-3.5"} strokeWidth={2.7} />
    ) : card.kind === "w" ? (
      <WildCornerGlyph />
    ) : (
      <span className="[text-shadow:1px_1px_0_rgba(0,0,0,0.45)]">{cornerText}</span>
    );

  const centerNode =
    card.kind === "w" ? (
      <WildQuadOval size={size} />
    ) : card.kind === "w4" ? (
      <WildFourGlyph dim={dim} />
    ) : card.kind === "d2" ? (
      <DrawTwoGlyph color={card.color} dim={dim} />
    ) : card.kind === "skip" ? (
      <Ban
        className={`${isXs ? "size-5" : dim ? "size-6" : "size-8"} ${card.color ? UNO_INK[card.color] : "text-stone-900"}`}
        strokeWidth={2.8}
      />
    ) : card.kind === "rev" ? (
      <ArrowLeftRight
        className={`${isXs ? "size-5" : dim ? "size-6" : "size-8"} ${card.color ? UNO_INK[card.color] : "text-stone-900"}`}
        strokeWidth={2.8}
      />
    ) : (
      <span
        className={`font-black leading-none tracking-tight ${isXs ? "text-xl" : dim ? "text-2xl" : "text-4xl"} ${
          card.color ? UNO_INK[card.color] : "text-stone-900"
        } ${needsUnderline ? "underline decoration-2 underline-offset-2" : ""}`}
      >
        {card.n}
      </span>
    );

  const body = (
    <div className={`relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[10px] p-1.5 ${innerBg} shadow-inner`}>
      <div className="absolute inset-1 rounded-lg border border-amber-400/40 pointer-events-none" />

      {/* Top-left corner index */}
      <span className={`absolute left-1.5 top-1 z-10 font-extrabold leading-none ${isXs ? "text-[10px]" : dim ? "text-xs" : "text-sm"}`}>
        {cornerNode}
      </span>

      {/* Bottom-right inverted corner index */}
      <span
        className={`absolute bottom-1 right-1.5 z-10 rotate-180 font-extrabold leading-none ${isXs ? "text-[10px]" : dim ? "text-xs" : "text-sm"}`}
      >
        {cornerNode}
      </span>

      {/* Iconic UNO tilted white center oval */}
      <div className="grid h-full w-full place-items-center">
        {card.kind === "w" ? (
          centerNode
        ) : (
          <div
            className={`grid place-items-center rounded-full border-2 border-white/95 bg-white shadow-inner -rotate-[18deg] ${
              isXs ? "h-9 w-7" : dim ? "h-12 w-9" : "h-18 w-13"
            }`}
          >
            <div className="rotate-[18deg]">{centerNode}</div>
          </div>
        )}
      </div>
    </div>
  );

  const label = cardLabel(card);
  if (!onClick) {
    return (
      <div className={outerCls} aria-label={label}>
        {body}
      </div>
    );
  }
  return (
    <button type="button" className={outerCls} onClick={onClick} aria-label={label}>
      {body}
    </button>
  );
}

export function UnoBack({
  size = "md",
  onClick,
}: {
  size?: "md" | "sm" | "xs";
  onClick?: () => void;
}) {
  const isXs = size === "xs";
  const dim = size === "sm" || isXs;
  const sizeClass = isXs ? "h-12 w-8" : dim ? "h-16 w-11" : "h-32 w-22";
  const ovalClass = isXs ? "h-7 w-5" : dim ? "h-10 w-7" : "h-20 w-14";
  const textClass = isXs ? "text-[8px]" : dim ? "text-[10px]" : "text-lg";

  const cls = [
    "relative shrink-0 select-none rounded-xl border border-cyan-400/50 bg-[#0C0E14] p-0.5 shadow-xl transition-transform duration-150",
    sizeClass,
    onClick ? "hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-cyan-400 cursor-pointer" : "",
  ].join(" ");

  const inner = (
    <div className="relative grid h-full w-full place-items-center overflow-hidden rounded-lg bg-[#12141A]">
      <div className="absolute inset-0.5 rounded border border-cyan-400/30 pointer-events-none" />
      <div
        className={`grid place-items-center rounded-full bg-[#D72600] -rotate-[22deg] shadow-inner border border-amber-400/50 ${ovalClass}`}
      >
        <span
          className={`font-black tracking-tight text-[#FACC15] [text-shadow:1px_1px_0_#111] ${textClass}`}
        >
          UNO
        </span>
      </div>
    </div>
  );

  if (!onClick) {
    return (
      <div className={cls} aria-hidden="true">
        {inner}
      </div>
    );
  }
  return (
    <button type="button" className={cls} onClick={onClick} aria-label="Draw card from deck">
      {inner}
    </button>
  );
}
