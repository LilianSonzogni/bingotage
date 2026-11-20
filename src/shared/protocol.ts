// The messages of the WebSocket of a game (R14, R40): what a page asks, and the changes the
// server sends, one at a time (deltas); the state itself comes over HTTP. Each side reads what
// the other sends as untrusted text.
import { STEPS, type GameStatus } from "./rules.ts";

/** What a player asks: a grid, or to mark (or unmark) a cell of theirs. */
export type ClientMessage =
  | { readonly type: "reserve"; readonly gridId: string }
  | { readonly type: "mark"; readonly gridId: string; readonly index: number };

/** What the server sends to the pages of a game. */
export type ServerMessage =
  /** A grid is reserved; `mine` for the page of its player (R19). */
  | {
      readonly type: "reserved";
      readonly gridId: string;
      readonly pseudo: string;
      readonly mine: boolean;
    }
  /** A cell is marked or unmarked: to its player and to the creator only (R7). */
  | {
      readonly type: "marked";
      readonly gridId: string;
      readonly index: number;
      readonly marked: boolean;
    }
  /** A grid makes a bingo: to the creator only (R9, R18). */
  | {
      readonly type: "bingo";
      readonly gridId: string;
      readonly pseudo: string;
      readonly lines: number;
    }
  /** Words changed text, kept their place (R38). */
  | {
      readonly type: "words";
      readonly words: readonly { readonly id: string; readonly text: string }[];
    }
  /** The creator renamed the game. */
  | { readonly type: "renamed"; readonly name: string }
  /** The game is at a new step (R20), or closed (R15, R34). */
  | { readonly type: "status"; readonly status: GameStatus }
  /** What the server refused of this page. */
  | { readonly type: "error"; readonly reason: string };

type Fields = Record<string, unknown>;

function record(raw: string): Fields | null {
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Fields)
      : null;
  } catch {
    return null;
  }
}

const text = (value: unknown): value is string => typeof value === "string";
const index = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

/** A message of a page, or null. */
export function parseClientMessage(raw: string): ClientMessage | null {
  const m = record(raw);
  if (m === null || !text(m.gridId) || m.gridId === "") return null;
  if (m.type === "reserve") return { type: "reserve", gridId: m.gridId };
  if (m.type === "mark" && index(m.index)) {
    return { type: "mark", gridId: m.gridId, index: m.index };
  }
  return null;
}

function isWord(value: unknown): value is { id: string; text: string } {
  if (typeof value !== "object" || value === null) return false;
  const word = value as Fields;
  return text(word.id) && text(word.text);
}

/** A message of the server, or null. */
export function parseServerMessage(raw: string): ServerMessage | null {
  const m = record(raw);
  if (m === null) return null;
  const { type, gridId } = m;
  if (
    type === "reserved" &&
    text(gridId) &&
    text(m.pseudo) &&
    typeof m.mine === "boolean"
  ) {
    return { type, gridId, pseudo: m.pseudo, mine: m.mine };
  }
  if (
    type === "marked" &&
    text(gridId) &&
    index(m.index) &&
    typeof m.marked === "boolean"
  ) {
    return { type, gridId, index: m.index, marked: m.marked };
  }
  if (type === "bingo" && text(gridId) && text(m.pseudo) && index(m.lines)) {
    return { type, gridId, pseudo: m.pseudo, lines: m.lines };
  }
  if (type === "words" && Array.isArray(m.words) && m.words.every(isWord)) {
    return {
      type,
      words: m.words.map(({ id, text: word }) => ({ id, text: word })),
    };
  }
  const status = STEPS.find((step) => step === m.status);
  if (type === "status" && status !== undefined) return { type, status };
  if (type === "error" && text(m.reason)) return { type, reason: m.reason };
  if (type === "renamed" && text(m.name)) return { type, name: m.name };
  return null;
}
