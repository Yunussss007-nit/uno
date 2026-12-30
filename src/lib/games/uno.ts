/** Classic UNO: match color or symbol, call UNO on your second-last card, race to 300. */

export type UColor = "red" | "yellow" | "green" | "blue";
export type UKind = "n" | "skip" | "rev" | "d2" | "w" | "w4";
export type UCard = { id: string; color: UColor | null; kind: UKind; n?: number };
export type SeatKind = "human" | "bot";

export const UCOLORS: UColor[] = ["red", "yellow", "green", "blue"];

export const COLOR_LABEL: Record<UColor, string> = {
  red: "Red",
  yellow: "Yellow",
  green: "Green",
  blue: "Blue",
};

export type UnoPhase =
  | { kind: "play" }
  | { kind: "color" }
  | { kind: "mayPlay" }
  | { kind: "roundOver"; winner: number }
  | { kind: "matchOver"; winner: number };

export type UnoState = {
  hands: UCard[][];
  draw: UCard[];
  discard: UCard[];
  color: UColor | null;
  dir: 1 | -1;
  turn: number;
  phase: UnoPhase;
  names: string[];
  kinds: SeatKind[];
  scores: number[];
  pending: "w" | "w4" | "opening" | null;
  drawnId: string | null;
  unoArmed: boolean[];
  note: string;
  target: number;
  variant: "casual" | "nomercy";
};

export type UnoAct =
  | { k: "play"; cardId: string; uno?: boolean }
  | { k: "draw" }
  | { k: "keep" }
  | { k: "color"; color: UColor }
  | { k: "uno" }
  | { k: "next" }
  | { k: "rematch" };

export type UnoModel = {
  game: "uno";
  viewer: number;
  names: string[];
  kinds: SeatKind[];
  yourHand: UCard[];
  counts: number[];
  top: UCard | null;
  color: UColor | null;
  dir: 1 | -1;
  turn: number;
  phase: UnoPhase;
  scores: number[];
  legalIds: string[];
  youCanAct: boolean;
  canDraw: boolean;
  canKeep: boolean;
  mustColor: boolean;
  canUno: boolean;
  unoArmed: boolean;
  drawnId: string | null;
  note: string;
  canAdvance: boolean;
  canRematch: boolean;
  target: number;
  drawLeft: number;
  variant: "casual" | "nomercy";
};

function shuffle<T>(list: T[], rng: () => number): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

export function cardPoints(card: UCard): number {
  if (card.kind === "n") return card.n ?? 0;
  if (card.kind === "w" || card.kind === "w4") return 50;
  return 20;
}

export function cardLabel(card: UCard): string {
  if (card.kind === "n") return String(card.n ?? 0);
  if (card.kind === "skip") return "Skip";
  if (card.kind === "rev") return "Reverse";
  if (card.kind === "d2") return "Draw 2";
  if (card.kind === "w") return "Wild";
  return "Wild +4";
}

function buildDeck(): UCard[] {
  const cards: UCard[] = [];
  let n = 0;
  const id = () => `u${n++}`;
  for (const color of UCOLORS) {
    cards.push({ id: id(), color, kind: "n", n: 0 });
    for (let v = 1; v <= 9; v++) {
      cards.push({ id: id(), color, kind: "n", n: v });
      cards.push({ id: id(), color, kind: "n", n: v });
    }
    for (const kind of ["skip", "rev", "d2"] as const) {
      cards.push({ id: id(), color, kind });
      cards.push({ id: id(), color, kind });
    }
  }
  for (let i = 0; i < 4; i++) {
    cards.push({ id: id(), color: null, kind: "w" });
    cards.push({ id: id(), color: null, kind: "w4" });
  }
  return cards;
}

function nextOf(turn: number, dir: 1 | -1, count: number): number {
  return (turn + dir + count) % count;
}

function pull(draw: UCard[], discard: UCard[], rng: () => number): { card: UCard | null; draw: UCard[]; discard: UCard[] } {
  let pile = draw.slice();
  let used = discard.slice();
  if (pile.length === 0) {
    const top = used[used.length - 1];
    const rest = used.slice(0, -1);
    pile = shuffle(rest, rng);
    used = top ? [top] : [];
  }
  if (pile.length === 0) return { card: null, draw: pile, discard: used };
  const card = pile[pile.length - 1]!;
  return { card, draw: pile.slice(0, -1), discard: used };
}

function give(state: UnoState, seat: number, count: number, rng: () => number): UnoState {
  let draw = state.draw;
  let discard = state.discard;
  const hands = state.hands.map((h) => h.slice());
  for (let i = 0; i < count; i++) {
    const got = pull(draw, discard, rng);
    draw = got.draw;
    discard = got.discard;
    if (!got.card) break;
    hands[seat] = [...(hands[seat] ?? []), got.card];
  }
  return { ...state, draw, discard, hands };
}

export function canPlay(card: UCard, top: UCard | null, color: UColor | null, hand: UCard[]): boolean {
  if (card.kind === "w") return true;
  if (card.kind === "w4") return !color || !hand.some((c) => c.color === color);
  if (!color || !top) return false;
  if (card.color === color) return true;
  if (card.kind === "n" && top.kind === "n" && card.n === top.n) return true;
  if (card.kind !== "n" && card.kind === top.kind) return true;
  return false;
}

export function legalCards(state: UnoState, seat: number): UCard[] {
  if (state.phase.kind !== "play" || state.turn !== seat) return [];
  const hand = state.hands[seat] ?? [];
  const top = state.discard[state.discard.length - 1] ?? null;
  return hand.filter((c) => canPlay(c, top, state.color, hand));
}

function topCard(state: UnoState): UCard | null {
  return state.discard[state.discard.length - 1] ?? null;
}

export function newMatch(names: string[], kinds: SeatKind[], variant: "casual" | "nomercy" = "casual", rng: () => number = Math.random): UnoState {
  return dealRound(
    {
      hands: names.map(() => []),
      draw: [],
      discard: [],
      color: null,
      dir: 1,
      turn: 0,
      phase: { kind: "play" },
      names,
      kinds,
      scores: names.map(() => 0),
      pending: null,
      drawnId: null,
      unoArmed: names.map(() => false),
      note: variant === "nomercy" ? "No Mercy Mode: Stacking & Ruthless rules active!" : "",
      target: 300,
      variant,
    },
    rng,
    true,
  );
}

function dealRound(prev: UnoState, rng: () => number, resetScores: boolean): UnoState {
  const count = prev.names.length;
  let deck = shuffle(buildDeck(), rng);
  const hands: UCard[][] = [];
  for (let s = 0; s < count; s++) hands.push(deck.splice(0, 7));
  let guard = 0;
  while (deck[deck.length - 1]?.kind === "w4" && guard++ < 40) {
    const c = deck.pop()!;
    deck = [c, ...deck];
  }
  const start = deck.pop()!;
  const base: UnoState = {
    ...prev,
    hands,
    draw: deck,
    discard: [start],
    color: start.color,
    dir: 1,
    turn: 0,
    phase: { kind: "play" },
    scores: resetScores ? prev.names.map(() => 0) : prev.scores,
    pending: null,
    drawnId: null,
    unoArmed: prev.names.map(() => false),
    note: "New round. Match the color or symbol.",
  };
  if (start.kind === "w") {
    return { ...base, color: null, pending: "opening", phase: { kind: "color" }, note: "Opening card is Wild. Choose a color to begin." };
  }
  if (start.kind === "skip") {
    return { ...base, turn: 1 % count, note: "Opening card is Skip. Next player goes first." };
  }
  if (start.kind === "rev") {
    return { ...base, dir: -1, turn: count - 1, note: "Reverse! Play direction flipped." };
  }
  if (start.kind === "d2") {
    const dealt = give(base, 0, 2, rng);
    return { ...dealt, turn: 1 % count, note: `${base.names[0]} drew 2 cards. Next player's turn.` };
  }
  return base;
}

function finishRound(state: UnoState, winner: number): UnoState {
  let gained = 0;
  state.hands.forEach((hand, i) => {
    if (i !== winner) gained += hand.reduce((s, c) => s + cardPoints(c), 0);
  });
  const scores = state.scores.slice();
  scores[winner] = (scores[winner] ?? 0) + gained;
  const match = (scores[winner] ?? 0) >= state.target;
  return {
    ...state,
    scores,
    phase: match ? { kind: "matchOver", winner } : { kind: "roundOver", winner },
    note: match
      ? `${state.names[winner]} wins the match with ${scores[winner]} points!`
      : `${state.names[winner]} wins the round (+${gained} pts)!`,
    drawnId: null,
    pending: null,
  };
}

export function chooseColor(state: UnoState, color: UColor, rng: () => number = Math.random): UnoState {
  if (state.phase.kind !== "color" || !state.pending) return state;
  const count = state.names.length;
  if (state.pending === "opening" || state.pending === "w") {
    const advance = state.pending === "w";
    const turn = advance ? nextOf(state.turn, state.dir, count) : state.turn;
    return {
      ...state,
      color,
      pending: null,
      phase: { kind: "play" },
      turn,
      note: advance ? `Color set to ${COLOR_LABEL[color]}. ${state.names[turn]}'s turn.` : `Color set to ${COLOR_LABEL[color]}. Play a card.`,
    };
  }
  let next = give({ ...state, color, pending: null }, nextOf(state.turn, state.dir, count), 4, rng);
  const victim = nextOf(state.turn, state.dir, count);
  const turn = nextOf(victim, state.dir, count);
  next = {
    ...next,
    phase: { kind: "play" },
    turn,
    unoArmed: next.unoArmed.map((v, i) => (i === victim ? false : v)),
    note: `${state.names[victim]} drew 4 cards! Color is ${COLOR_LABEL[color]}. ${state.names[turn]}'s turn.`,
  };
  return next;
}

export function playCard(state: UnoState, seat: number, cardId: string, uno: boolean, rng: () => number = Math.random): UnoState {
  if (state.turn !== seat) return state;
  if (state.phase.kind !== "play" && state.phase.kind !== "mayPlay") return state;
  const hand = state.hands[seat] ?? [];
  const card = hand.find((c) => c.id === cardId);
  if (!card) return state;
  if (state.phase.kind === "mayPlay" && cardId !== state.drawnId) return state;
  const top = topCard(state);
  if (!canPlay(card, top, state.color, hand)) return state;

  const hadTwo = hand.length === 2;
  const hands = state.hands.map((h) => h.slice());
  hands[seat] = hand.filter((c) => c.id !== cardId);
  let next: UnoState = {
    ...state,
    hands,
    discard: [...state.discard, card],
    color: card.color ?? state.color,
    drawnId: null,
    unoArmed: state.unoArmed.map((v, i) => (i === seat ? false : v)),
  };

  if (hadTwo && !uno && !state.unoArmed[seat]) {
    next = give(next, seat, 2, rng);
    next = { ...next, note: `${state.names[seat]} missed UNO call! +2 penalty.` };
  }

  if ((next.hands[seat]?.length ?? 0) === 0) return finishRound(next, seat);

  if (card.kind === "w" || card.kind === "w4") {
    const penalty = next.note.startsWith(`${state.names[seat]} missed UNO`);
    const ask = card.kind === "w4" ? "Wild +4! Choose a color." : "Wild! Choose a color.";
    return {
      ...next,
      color: null,
      pending: card.kind,
      phase: { kind: "color" },
      note: penalty ? `${next.note} ${ask}` : ask,
    };
  }

  const count = state.names.length;
  let dir = state.dir;
  let turn = seat;
  if (card.kind === "rev") {
    dir = dir === 1 ? -1 : 1;
    turn = count === 2 ? seat : nextOf(seat, dir, count);
  } else if (card.kind === "skip") {
    const skipped = nextOf(seat, dir, count);
    turn = nextOf(skipped, dir, count);
  } else if (card.kind === "d2") {
    const victim = nextOf(seat, dir, count);
    next = give({ ...next, dir }, victim, 2, rng);
    next = { ...next, unoArmed: next.unoArmed.map((v, i) => (i === victim ? false : v)) };
    turn = nextOf(victim, dir, count);
  } else {
    turn = nextOf(seat, dir, count);
  }
  const label = cardLabel(card);
  return {
    ...next,
    dir,
    turn,
    phase: { kind: "play" },
    note: next.note.startsWith(state.names[seat] + " missed UNO")
      ? next.note
      : `${state.names[seat]} played ${label}. ${next.names[turn]}'s turn.`,
  };
}

export function drawOne(state: UnoState, seat: number, rng: () => number = Math.random): UnoState {
  if (state.phase.kind !== "play" || state.turn !== seat) return state;
  if (legalCards(state, seat).length) return state;
  const got = pull(state.draw, state.discard, rng);
  if (!got.card) {
    return { ...state, turn: nextOf(seat, state.dir, state.names.length), note: "Draw pile is empty — turn passed." };
  }
  const hands = state.hands.map((h) => h.slice());
  hands[seat] = [...(hands[seat] ?? []), got.card];
  const playable = canPlay(got.card, topCard(state), state.color, hands[seat] ?? []);
  if (!playable) {
    const turn = nextOf(seat, state.dir, state.names.length);
    return {
      ...state,
      hands,
      draw: got.draw,
      discard: got.discard,
      turn,
      unoArmed: state.unoArmed.map((v, i) => (i === seat ? false : v)),
      note: `${state.names[seat]} drew a card and passed.`,
    };
  }
  return {
    ...state,
    hands,
    draw: got.draw,
    discard: got.discard,
    phase: { kind: "mayPlay" },
    drawnId: got.card.id,
    note: "Drawn card is playable — play it or keep it.",
  };
}

export function keepDrawn(state: UnoState): UnoState {
  if (state.phase.kind !== "mayPlay" || state.turn < 0) return state;
  const turn = nextOf(state.turn, state.dir, state.names.length);
  return {
    ...state,
    phase: { kind: "play" },
    drawnId: null,
    turn,
    unoArmed: state.unoArmed.map((v, i) => (i === state.turn ? false : v)),
    note: `${state.names[state.turn]} kept the drawn card.`,
  };
}

export function armUno(state: UnoState, seat: number): UnoState {
  if ((state.hands[seat]?.length ?? 0) !== 2) return state;
  const unoArmed = state.unoArmed.slice();
  unoArmed[seat] = true;
  return { ...state, unoArmed, note: `${state.names[seat]} called UNO!` };
}

export function applyUno(state: UnoState, seat: number, act: UnoAct, rng: () => number = Math.random): UnoState {
  if (act.k === "play") return playCard(state, seat, act.cardId, Boolean(act.uno), rng);
  if (act.k === "draw") return drawOne(state, seat, rng);
  if (act.k === "keep") return state.turn === seat ? keepDrawn(state) : state;
  if (act.k === "color") return state.turn === seat ? chooseColor(state, act.color, rng) : state;
  if (act.k === "uno") return armUno(state, seat);
  if (act.k === "next" && state.phase.kind === "roundOver") return dealRound(state, rng, false);
  if (act.k === "rematch") return newMatch(state.names, state.kinds, rng);
  return state;
}

function colorCount(hand: UCard[]): UColor {
  let best: UColor = "red";
  let n = -1;
  for (const c of UCOLORS) {
    const k = hand.filter((card) => card.color === c).length;
    if (k > n) {
      n = k;
      best = c;
    }
  }
  return best;
}

export function botStep(state: UnoState, rng: () => number = Math.random): UnoState | null {
  const seat = state.turn;
  if (state.kinds[seat] !== "bot") return null;
  if (state.phase.kind === "roundOver" || state.phase.kind === "matchOver") return null;
  if (state.phase.kind === "color") return chooseColor(state, colorCount(state.hands[seat] ?? []), rng);
  if (state.phase.kind === "mayPlay") {
    const card = (state.hands[seat] ?? []).find((c) => c.id === state.drawnId);
    const top = topCard(state);
    if (card && canPlay(card, top, state.color, state.hands[seat] ?? [])) {
      return playCard(state, seat, card.id, (state.hands[seat]?.length ?? 0) === 2, rng);
    }
    return keepDrawn(state);
  }
  const legal = legalCards(state, seat);
  if (!legal.length) return drawOne(state, seat, rng);
  const threat = state.hands.some((h, i) => i !== seat && h.length <= 2);
  const punish = legal.filter((c) => c.kind === "d2" || c.kind === "skip" || c.kind === "w4" || c.kind === "rev");
  const pool = threat && punish.length ? punish : legal.filter((c) => c.kind !== "w" && c.kind !== "w4");
  const use = pool.length ? pool : legal;
  const card = use.reduce((a, b) => (cardPoints(a) >= cardPoints(b) ? a : b));
  return playCard(state, seat, card.id, (state.hands[seat]?.length ?? 0) === 2, rng);
}

export function toUnoModel(state: UnoState, viewer: number, opts: { forceHide?: boolean; canAdvance?: boolean }): UnoModel {
  const show = viewer >= 0 && !opts.forceHide;
  const hand = show ? (state.hands[viewer] ?? []).slice() : [];
  const legal = show ? legalCards(state, viewer) : [];
  const youCanAct = !opts.forceHide && viewer === state.turn && (state.phase.kind === "play" || state.phase.kind === "mayPlay" || state.phase.kind === "color");
  return {
    game: "uno",
    viewer,
    names: state.names,
    kinds: state.kinds,
    yourHand: hand,
    counts: state.hands.map((h) => h.length),
    top: topCard(state),
    color: state.color,
    dir: state.dir,
    turn: state.turn,
    phase: state.phase,
    scores: state.scores,
    legalIds: state.phase.kind === "mayPlay" && state.drawnId ? [state.drawnId] : legal.map((c) => c.id),
    youCanAct,
    canDraw: youCanAct && state.phase.kind === "play" && legal.length === 0,
    canKeep: youCanAct && state.phase.kind === "mayPlay",
    mustColor: youCanAct && state.phase.kind === "color",
    canUno: show && (state.hands[viewer]?.length ?? 0) === 2 && !state.unoArmed[viewer],
    unoArmed: show ? Boolean(state.unoArmed[viewer]) : false,
    drawnId: show ? state.drawnId : null,
    note: state.note,
    canAdvance: Boolean(opts.canAdvance) && state.phase.kind === "roundOver",
    canRematch: Boolean(opts.canAdvance) && state.phase.kind === "matchOver",
    target: state.target,
    drawLeft: state.draw.length,
    variant: state.variant,
  };
}
