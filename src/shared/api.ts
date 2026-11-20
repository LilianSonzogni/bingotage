// What the routes of the games answer, as the page reads it.
import type { GameStatus } from "./rules.ts";

export interface GameSettings {
  readonly size: number;
  readonly hasFreeCenter: boolean;
  readonly gridCount: number;
}

/** A game in the list of its creator. */
export interface GameSummary {
  readonly id: string;
  readonly name: string;
  readonly status: GameStatus;
  readonly settings: GameSettings;
  readonly wordCount: number;
  readonly reservedCount: number;
  /** The last activity, in epoch milliseconds. */
  readonly lastActivity: number;
}

/** A word of a game: whether a grid shows it (then it cannot be taken away, R46). */
export interface WordEntry {
  readonly id: string;
  readonly text: string;
  readonly used: boolean;
}

/** A grid as its viewer may see it: its marks only for its player and the creator (R7). */
export interface GridView {
  readonly id: string;
  /** The word of each cell, by its identifier; "" for the free centre. */
  readonly cells: readonly string[];
  /** The marked cells; empty when the viewer may not see them. */
  readonly marked: readonly number[];
  /** The pseudonym of its player, when reserved (R19). */
  readonly pseudo?: string;
}

/** A game as its creator sees it. */
export interface CreatorGame {
  readonly id: string;
  readonly name: string;
  readonly status: GameStatus;
  readonly settings: GameSettings;
  readonly words: readonly WordEntry[];
  readonly grids: readonly GridView[];
  /** The link the players join with (R47). */
  readonly joinUrl: string;
  readonly lastActivity: number;
}

/** The answer of the creation of a game. */
export interface CreatedGame {
  readonly gameId: string;
  readonly sessionUrl: string;
}

/** A change of the words: a known id changes its text, a new id adds a word, "" takes it away. */
export interface WordChange {
  readonly id: string;
  readonly text: string;
}

/** A game as a player (or anyone with its link) sees it (R7, R19, R35). */
export interface PlayerGame {
  readonly id: string;
  /** The name the creator gave it, shown at the top of the page of the players. */
  readonly name: string;
  readonly status: GameStatus;
  readonly settings: GameSettings;
  /** The text of each word of the grids, by its identifier. */
  readonly words: readonly { readonly id: string; readonly text: string }[];
  /** Every grid: the marks only on the grid of the viewer, or on all for the creator. */
  readonly grids: readonly GridView[];
  /** The pseudonym of the viewer once joined, and their grid once reserved. */
  readonly me: { readonly pseudo?: string; readonly gridId?: string };
  /** Whether the viewer is the creator of the game (R10, R39). */
  readonly creator: boolean;
}
