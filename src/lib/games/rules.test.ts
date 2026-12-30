import assert from "node:assert/strict";
import test from "node:test";
import {
  botTrump,
  chooseTrump,
  freshRubber,
  legalCards,
  makeDeck,
  playCard,
  trickWinner,
  type TCard,
  type TurupState,
} from "./turup.ts";
import {
  applyUno,
  canPlay,
  legalCards as unoLegal,
  newMatch,
  type UCard,
  type UnoState,
} from "./uno.ts";

function C(suit: TCard["suit"], rank: TCard["rank"]): TCard {
  return { id: `${suit}${rank}`, suit, rank };
}

test("deck is 52 unique cards", () => {
  const deck = makeDeck();
  assert.equal(deck.length, 52);
  assert.equal(new Set(deck.map((c) => c.id)).size, 52);
});

test("first hand deals 5 and caller is south", () => {
  const s = freshRubber(["Aap", "Kamal", "Noor", "Farah"], ["human", "bot", "bot", "bot"], () => 0.3);
  assert.equal(s.caller, 0);
  assert.equal(s.dealer, 3);
  assert.equal(s.hands.every((h) => h.length === 5), true);
  assert.equal(s.stock.length, 32);
  assert.equal(s.phase.kind, "trump");
});

test("trump deal fills 13 and follow-suit is enforced", () => {
  let s = freshRubber(["Aap", "Kamal", "Noor", "Farah"], ["human", "bot", "bot", "bot"], () => 0.2);
  s = chooseTrump(s, "S", 0);
  assert.equal(s.hands.every((h) => h.length === 13), true);
  assert.equal(s.stock.length, 0);
  assert.equal(s.trump, "S");
  const forced: TurupState = {
    ...s,
    phase: { kind: "play" },
    turn: 1,
    trump: "H",
    trick: [{ seat: 0, card: C("H", "10") }],
    hands: [[], [C("H", "2"), C("H", "K"), C("S", "A")], [], []],
  };
  const legal = legalCards(forced, 1).map((c) => c.id).sort();
  assert.deepEqual(legal, ["H2", "HK"]);
});

test("trump beats a higher card of the led suit", () => {
  const trick = [
    { seat: 0, card: C("H", "A") },
    { seat: 1, card: C("S", "2") },
    { seat: 2, card: C("H", "K") },
    { seat: 3, card: C("D", "A") },
  ];
  assert.equal(trickWinner(trick, "S"), 1);
  assert.equal(
    trickWinner(
      [
        { seat: 0, card: C("H", "10") },
        { seat: 1, card: C("H", "K") },
        { seat: 2, card: C("D", "A") },
        { seat: 3, card: C("H", "A") },
      ],
      "S",
    ),
    3,
  );
});

test("seven tricks with the other team on zero is a kot worth 2", () => {
  const hands: TCard[][] = [
    ["A", "K", "Q", "J", "10", "9", "8"].map((r) => C("S", r as TCard["rank"])),
    ["2", "3", "4", "5", "6", "7", "8"].map((r) => C("H", r as TCard["rank"])),
    ["2", "3", "4", "5", "6", "7", "8"].map((r) => C("D", r as TCard["rank"])),
    ["2", "3", "4", "5", "6", "7", "8"].map((r) => C("C", r as TCard["rank"])),
  ];
  let s: TurupState = {
    ...freshRubber(["Aap", "Kamal", "Noor", "Farah"], ["human", "bot", "bot", "bot"], () => 0.1),
    hands,
    stock: [],
    trump: "S",
    phase: { kind: "play" },
    turn: 0,
    caller: 0,
    trick: [],
    tricksWon: [0, 0],
    scores: [0, 0],
  };
  for (let i = 0; i < 7; i++) {
    const lead = s.hands[0]![0]!.id;
    s = playCard(s, 0, lead);
    s = playCard(s, 1, s.hands[1]![0]!.id);
    s = playCard(s, 2, s.hands[2]![0]!.id);
    s = playCard(s, 3, s.hands[3]![0]!.id);
  }
  assert.equal(s.phase.kind, "between");
  if (s.phase.kind === "between") assert.equal(s.phase.kot, true);
  assert.deepEqual(s.scores, [2, 0]);
  assert.deepEqual(s.tricksWon, [7, 0]);
});

test("bot trump picks the strongest of five", () => {
  const suit = botTrump([C("H", "A"), C("H", "K"), C("H", "Q"), C("S", "2"), C("D", "3")]);
  assert.equal(suit, "H");
});

test("uno deck deals 7 and wild draw four is not a legal open when you hold the color", () => {
  const s = newMatch(["Aap", "Bot"], ["human", "bot"], () => 0.42);
  assert.equal(s.hands[0]!.length, 7);
  assert.equal(s.hands[1]!.length, 7);
  assert.notEqual(s.discard[0]?.kind, "w4");
  const top: UCard = { id: "top", color: "red", kind: "n", n: 5 };
  const hand: UCard[] = [
    { id: "r", color: "red", kind: "n", n: 1 },
    { id: "w4", color: null, kind: "w4" },
  ];
  assert.equal(canPlay(hand[1]!, top, "red", hand), false);
  assert.equal(canPlay(hand[0]!, top, "red", hand), true);
  const wild: UCard = { id: "w", color: null, kind: "w" };
  assert.equal(canPlay(wild, top, "red", hand), true);
});

test("uno skip, two-player reverse, and a round score", () => {
  const base = newMatch(["Aap", "Bot", "Noor", "Farah"], ["human", "bot", "bot", "bot"], () => 0.5);
  const red5: UCard = { id: "r5", color: "red", kind: "n", n: 5 };
  const skip: UCard = { id: "sk", color: "red", kind: "skip" };
  let s: UnoState = {
    ...base,
    discard: [red5],
    color: "red",
    dir: 1,
    turn: 0,
    phase: { kind: "play" },
    hands: [[skip, { id: "x", color: "blue", kind: "n", n: 1 }], [{ id: "a", color: "yellow", kind: "n", n: 3 }], [{ id: "b", color: "green", kind: "n", n: 9 }], [{ id: "c", color: "blue", kind: "n", n: 2 }]],
    pending: null,
    drawnId: null,
  };
  s = applyUno(s, 0, { k: "play", cardId: "sk", uno: true });
  assert.equal(s.turn, 2);

  const rev: UCard = { id: "rv", color: "red", kind: "rev" };
  let two: UnoState = {
    ...s,
    names: ["Aap", "Bot"],
    kinds: ["human", "bot"],
    scores: [0, 0],
    unoArmed: [false, false],
    hands: [[rev], [{ id: "z", color: "blue", kind: "n", n: 7 }]],
    discard: [red5],
    color: "red",
    dir: 1,
    turn: 0,
    phase: { kind: "play" },
  };
  two = applyUno(two, 0, { k: "play", cardId: "rv", uno: true });
  assert.equal(two.phase.kind, "roundOver");
  if (two.phase.kind === "roundOver") assert.equal(two.phase.winner, 0);
  assert.equal(two.scores[0], 7);

  const held: UnoState = {
    ...base,
    turn: 0,
    phase: { kind: "play" },
    color: "red",
    discard: [red5],
    hands: [[{ id: "w4", color: null, kind: "w4" }, { id: "r1", color: "red", kind: "n", n: 1 }], [], [], []],
  };
  assert.equal(unoLegal(held, 0).some((c) => c.kind === "w4"), false);
});
