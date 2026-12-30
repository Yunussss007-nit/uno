/** Turup Chaal (Court Piece / Rang): 4 players, 2v2, 5-4-4 deal, first to 7 tricks. */

export type Suit = "S" | "H" | "D" | "C";
export type Rank = "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "J" | "Q" | "K" | "A";

export type TCard = { id: string; suit: Suit; rank: Rank };
export type SeatKind = "human" | "bot";

export const SUITS: Suit[] = ["S", "H", "D", "C"];
export const RANKS: Rank[] = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];

export const RANK_VALUE: Record<Rank, number> = {
  "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9,
  "10": 10, J: 11, Q: 12, K: 13, A: 14,
};

export const SUIT_META: Record<Suit, { en: string; local: string; red: boolean }> = {
  S: { en: "Spade", local: "Spades", red: false },
  H: { en: "Heart", local: "Hearts", red: true },
  D: { en: "Diamond", local: "Diamonds", red: true },
  C: { en: "Club", local: "Clubs", red: false },
};

export type TrickPlay = { seat: number; card: TCard };

export type TurupPhase =
  | { kind: "trump" }
  | { kind: "play" }
  | { kind: "between"; winnerTeam: 0 | 1; kot: boolean }
  | { kind: "rubber"; winnerTeam: 0 | 1 };

export type TurupState = {
  hands: TCard[][];
  stock: TCard[];
  trump: Suit | null;
  dealer: number;
  caller: number;
  turn: number;
  trick: TrickPlay[];
  lastTrick: TrickPlay[] | null;
  tricksWon: [number, number];
  scores: [number, number];
  phase: TurupPhase;
  names: string[];
  kinds: SeatKind[];
  note: string;
  target: number;
};

export type TurupAct =
  | { k: "trump"; suit: Suit }
  | { k: "play"; cardId: string }
  | { k: "next" }
  | { k: "rematch" };

export type TurupModel = {
  game: "turup";
  viewer: number;
  names: string[];
  kinds: SeatKind[];
  trump: Suit | null;
  phase: TurupPhase;
  yourHand: TCard[];
  counts: number[];
  trick: TrickPlay[];
  lastTrick: TrickPlay[] | null;
  turn: number;
  tricksWon: [number, number];
  scores: [number, number];
  caller: number;
  dealer: number;
  legalIds: string[];
  youCanAct: boolean;
  canAdvance: boolean;
  canRematch: boolean;
  note: string;
  target: number;
  myTeam: 0 | 1;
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

export function teamOf(seat: number): 0 | 1 {
  return seat % 2 === 0 ? 0 : 1;
}

export function nextSeat(seat: number): number {
  return (seat + 1) % 4;
}

export function makeDeck(): TCard[] {
  const cards: TCard[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) cards.push({ id: `${suit}${rank}`, suit, rank });
  }
  return cards;
}

export function sortHand(cards: TCard[], trump: Suit | null): TCard[] {
  const order = (s: Suit) => (trump && s === trump ? 0 : { S: 1, H: 2, D: 3, C: 4 }[s]);
  return cards.slice().sort((a, b) => order(a.suit) - order(b.suit) || RANK_VALUE[b.rank] - RANK_VALUE[a.rank]);
}

type DealBase = {
  names: string[];
  kinds: SeatKind[];
  dealer: number;
  scores: [number, number];
  target: number;
  rng?: () => number;
};

function dealOpening(base: DealBase): TurupState {
  const rng = base.rng ?? Math.random;
  const caller = nextSeat(base.dealer);
  const deck = shuffle(makeDeck(), rng);
  const hands: TCard[][] = [[], [], [], []];
  for (let p = 0; p < 4; p++) {
    const seat = (caller + p) % 4;
    hands[seat] = deck.slice(p * 5, p * 5 + 5);
  }
  const callerName = base.names[caller] ?? "Trump Caller";
  return {
    hands,
    stock: deck.slice(20),
    trump: null,
    dealer: base.dealer,
    caller,
    turn: caller,
    trick: [],
    lastTrick: null,
    tricksWon: [0, 0],
    scores: base.scores,
    phase: { kind: "trump" },
    names: base.names,
    kinds: base.kinds,
    note: `${callerName} will choose the trump suit from 5 cards.`,
    target: base.target,
  };
}

export function freshRubber(names: string[], kinds: SeatKind[], rng?: () => number): TurupState {
  return dealOpening({ names, kinds, dealer: 3, scores: [0, 0], target: 5, rng });
}

function finishDeal(state: TurupState): TCard[][] {
  const hands = state.hands.map((h) => h.slice());
  let i = 0;
  for (const batch of [4, 4]) {
    for (let p = 0; p < 4; p++) {
      const seat = (state.caller + p) % 4;
      hands[seat] = hands[seat]!.concat(state.stock.slice(i, i + batch));
      i += batch;
    }
  }
  return hands;
}

export function chooseTrump(state: TurupState, suit: Suit, seat?: number): TurupState {
  if (state.phase.kind !== "trump") return state;
  if (seat !== undefined && seat !== state.caller) return state;
  const label = SUIT_META[suit].local;
  return {
    ...state,
    trump: suit,
    hands: finishDeal(state),
    stock: [],
    phase: { kind: "play" },
    turn: state.caller,
    trick: [],
    note: `Trump is ${label}. ${state.names[state.caller]} leads the first trick.`,
  };
}

export function legalCards(state: TurupState, seat: number): TCard[] {
  if (state.phase.kind !== "play" || state.turn !== seat) return [];
  const hand = state.hands[seat] ?? [];
  if (state.trick.length === 0) return hand.slice();
  const led = state.trick[0]!.card.suit;
  const follow = hand.filter((c) => c.suit === led);
  return follow.length ? follow : hand.slice();
}

export function trickWinner(trick: TrickPlay[], trump: Suit): number {
  const led = trick[0]!.card.suit;
  let best = trick[0]!;
  for (const play of trick.slice(1)) {
    const bestTrump = best.card.suit === trump;
    const playTrump = play.card.suit === trump;
    if (playTrump && !bestTrump) best = play;
    else if (playTrump && bestTrump && RANK_VALUE[play.card.rank] > RANK_VALUE[best.card.rank]) best = play;
    else if (
      !bestTrump &&
      !playTrump &&
      play.card.suit === led &&
      best.card.suit === led &&
      RANK_VALUE[play.card.rank] > RANK_VALUE[best.card.rank]
    ) {
      best = play;
    }
  }
  return best.seat;
}

export function playCard(state: TurupState, seat: number, cardId: string): TurupState {
  if (state.phase.kind !== "play" || state.turn !== seat || !state.trump) return state;
  const card = legalCards(state, seat).find((c) => c.id === cardId);
  if (!card) return state;
  const hands = state.hands.map((h) => h.slice());
  hands[seat] = hands[seat]!.filter((c) => c.id !== cardId);
  const trick = [...state.trick, { seat, card }];
  if (trick.length < 4) {
    return {
      ...state,
      hands,
      trick,
      turn: nextSeat(seat),
      note: `${state.names[nextSeat(seat)]}'s turn.`,
    };
  }
  const winner = trickWinner(trick, state.trump);
  const tricksWon: [number, number] = [state.tricksWon[0], state.tricksWon[1]];
  tricksWon[teamOf(winner)] += 1;
  const done = tricksWon[0] >= 7 || tricksWon[1] >= 7 || hands.every((h) => h.length === 0);
  const base: TurupState = {
    ...state,
    hands,
    trick: [],
    lastTrick: trick,
    tricksWon,
    turn: winner,
    note: `${state.names[winner]} won the trick.`,
  };
  if (!done) return base;
  const winnerTeam: 0 | 1 = tricksWon[0] >= tricksWon[1] ? 0 : 1;
  const kot = tricksWon[winnerTeam] >= 7 && tricksWon[1 - winnerTeam] === 0;
  const scores: [number, number] = [state.scores[0], state.scores[1]];
  scores[winnerTeam] += kot ? 2 : 1;
  if (scores[winnerTeam] >= state.target) {
    return {
      ...base,
      scores,
      phase: { kind: "rubber", winnerTeam },
      note: kot
        ? `Sweep (Kot)! ${state.names[winner]}'s team wins the rubber!`
        : `${state.names[winner]}'s team wins the rubber!`,
    };
  }
  return {
    ...base,
    scores,
    phase: { kind: "between", winnerTeam, kot },
    note: kot ? "Sweep (Kot)! +2 — opponents took zero tricks." : "Hand won! +1 point.",
  };
}

export function nextHand(state: TurupState, rng?: () => number): TurupState {
  if (state.phase.kind !== "between") return state;
  return dealOpening({
    names: state.names,
    kinds: state.kinds,
    dealer: nextSeat(state.dealer),
    scores: state.scores,
    target: state.target,
    rng,
  });
}

export function applyTurup(state: TurupState, seat: number, act: TurupAct, rng?: () => number): TurupState {
  if (act.k === "trump") return chooseTrump(state, act.suit, seat);
  if (act.k === "play") return playCard(state, seat, act.cardId);
  if (act.k === "next") return nextHand(state, rng);
  if (act.k === "rematch") return freshRubber(state.names, state.kinds, rng);
  return state;
}

function lowest(cards: TCard[]): TCard {
  return cards.reduce((a, b) => (RANK_VALUE[a.rank] <= RANK_VALUE[b.rank] ? a : b));
}
function highest(cards: TCard[]): TCard {
  return cards.reduce((a, b) => (RANK_VALUE[a.rank] >= RANK_VALUE[b.rank] ? a : b));
}

export function botTrump(hand: TCard[]): Suit {
  let best: Suit = "S";
  let bestScore = -1;
  for (const suit of SUITS) {
    const mine = hand.filter((c) => c.suit === suit);
    const score = mine.reduce((s, c) => s + RANK_VALUE[c.rank], 0) + mine.length * 5;
    if (score > bestScore) {
      bestScore = score;
      best = suit;
    }
  }
  return best;
}

function beatsTrick(card: TCard, trick: TrickPlay[], trump: Suit): boolean {
  return trickWinner([...trick, { seat: -1, card }], trump) === -1;
}

export function botPlay(state: TurupState, seat: number): string | null {
  const legal = legalCards(state, seat);
  if (!legal.length || !state.trump) return null;
  const trump = state.trump;
  if (state.trick.length === 0) {
    const trumps = legal.filter((c) => c.suit === trump);
    const big = trumps.filter((c) => RANK_VALUE[c.rank] >= 13);
    if (trumps.length >= 3 && big.length) return highest(trumps).id;
    let bestSuit: Suit | null = null;
    let bestLen = 0;
    for (const s of SUITS) {
      if (s === trump) continue;
      const n = legal.filter((c) => c.suit === s).length;
      if (n > bestLen) {
        bestLen = n;
        bestSuit = s;
      }
    }
    if (bestSuit) return highest(legal.filter((c) => c.suit === bestSuit)).id;
    return highest(legal).id;
  }
  const partner = (seat + 2) % 4;
  const winningSeat = trickWinner(state.trick, trump);
  if (winningSeat === partner) {
    const quiet = legal.filter((c) => c.suit !== trump);
    return lowest(quiet.length ? quiet : legal).id;
  }
  const winners = legal.filter((c) => beatsTrick(c, state.trick, trump));
  if (winners.length) return lowest(winners).id;
  const quiet = legal.filter((c) => c.suit !== trump);
  return lowest(quiet.length ? quiet : legal).id;
}

export function toTurupModel(
  state: TurupState,
  viewer: number,
  opts: { forceHide?: boolean; canAdvance?: boolean },
): TurupModel {
  const hideTrump = state.phase.kind === "trump" && viewer !== state.caller;
  const show = viewer >= 0 && !opts.forceHide && !hideTrump;
  const yourHand = show ? sortHand(state.hands[viewer] ?? [], state.trump) : [];
  const legal =
    show && state.phase.kind === "play" && state.turn === viewer ? legalCards(state, viewer) : [];
  const youCanAct =
    !opts.forceHide &&
    ((state.phase.kind === "trump" && viewer === state.caller) ||
      (state.phase.kind === "play" && viewer === state.turn));
  return {
    game: "turup",
    viewer,
    names: state.names,
    kinds: state.kinds,
    trump: state.trump,
    phase: state.phase,
    yourHand,
    counts: state.hands.map((h) => h.length),
    trick: state.trick,
    lastTrick: state.lastTrick,
    turn: state.turn,
    tricksWon: state.tricksWon,
    scores: state.scores,
    caller: state.caller,
    dealer: state.dealer,
    legalIds: legal.map((c) => c.id),
    youCanAct,
    canAdvance: Boolean(opts.canAdvance) && state.phase.kind === "between",
    canRematch: Boolean(opts.canAdvance) && state.phase.kind === "rubber",
    note: state.note,
    target: state.target,
    myTeam: viewer >= 0 ? teamOf(viewer) : 0,
  };
}
