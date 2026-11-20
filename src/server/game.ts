import { randomInt, randomUUID } from "node:crypto";

import {
  centreIndex,
  hasControl,
  MAX_GRIDS,
  MAX_SIZE,
  MAX_WORD_LENGTH,
  MAX_WORDS,
  nameProblem,
  parseWords,
  requiredWords,
  STEPS,
  type GameStatus,
} from "../shared/rules.ts";

import {
  memoryGameStore,
  type GameStore,
  type StoredGame as GameRecord,
} from "./stores.ts";

export type { GameStatus };

export interface GridCell {
  readonly id: string;
  readonly text: string;
}

export interface Grid {
  readonly id: string;
  readonly cells: readonly GridCell[];
  readonly markedIndices: readonly number[];
  readonly reservedBy?: string;
}

export interface GameSettings {
  readonly size: number;
  readonly hasFreeCenter: boolean;
  readonly gridCount: number;
}

export interface Game {
  readonly id: string;
  /** Its name, given at its creation by the routes (a game made without one has none). */
  readonly name?: string;
  readonly status: GameStatus;
  readonly settings: GameSettings;
  readonly grids: readonly Grid[];
  readonly words: readonly GridCell[];
  readonly lastActivity: Date;
  readonly inactivityThresholdMs: number;
}

export interface WordUpdate {
  readonly id: string;
  readonly text: string;
}

export interface GameService {
  createGame(
    creatorId: string,
    settings: GameSettings,
    words: string[],
    inactivityThresholdMs: number,
    name?: string,
  ): Promise<Game>;
  /** Give the game a new name: its creator alone, at any step. */
  renameGame(creatorId: string, gameId: string, name: string): Promise<void>;
  updateWords(
    creatorId: string,
    gameId: string,
    updates: WordUpdate[],
  ): Promise<void>;
  /** Reserve for the player the grid `gridId`, or the first free one: its identifier. */
  reserveGrid(
    gameId: string,
    playerId: string,
    gridId?: string,
  ): Promise<string>;
  advanceStatus(
    creatorId: string,
    gameId: string,
    newStatus: GameStatus,
  ): Promise<void>;
  checkInactivity(gameId: string, now: Date): Promise<void>;
  getGame(gameId: string): Promise<Game>;
  parseWords(input: string): string[];
}

/** Limits of v1 (R4, R17, R37), shared with the page. */
export { MAX_GRIDS, MAX_SIZE, MAX_WORD_LENGTH, MAX_WORDS };

/** The free cell at the centre of a grid: no word, never counted as one. */
export const FREE_CELL: GridCell = { id: "", text: "" };

interface StoredGrid {
  id: string;
  wordIds: string[];
  markedIndices: number[];
  reservedBy?: string;
}

/** A game while a method works on it: read from its store, saved back after. */
interface WorkingGame {
  id: string;
  name?: string;
  creatorId: string;
  status: GameStatus;
  settings: GameSettings;
  grids: StoredGrid[];
  words: Map<string, string>;
  lastActivity: Date;
  inactivityThresholdMs: number;
}

function checkSettings(settings: GameSettings): void {
  const { size, gridCount, hasFreeCenter } = settings;
  if (!Number.isInteger(size) || size < 1 || size > MAX_SIZE) {
    throw new Error(`The size of a grid is from 1 to ${MAX_SIZE}`);
  }
  if (hasFreeCenter && size % 2 === 0) {
    throw new Error("A free centre needs an odd size");
  }
  if (!Number.isInteger(gridCount) || gridCount < 1 || gridCount > MAX_GRIDS) {
    throw new Error(`The number of grids is from 1 to ${MAX_GRIDS}`);
  }
}

function checkWord(text: string): void {
  if (text.length === 0 || text.length > MAX_WORD_LENGTH) {
    throw new Error(`A word has 1 to ${MAX_WORD_LENGTH} characters`);
  }
  if (hasControl(text)) {
    throw new Error("A word has no control character");
  }
}

function checkName(name: string): void {
  const problem = nameProblem(name);
  if (problem === "control") throw new Error("A name has no control character");
  if (problem !== undefined)
    throw new Error("A game has a name of 1 to 60 characters");
}

function checkCount(count: number, settings: GameSettings): void {
  const required = requiredWords(settings);
  if (count < required) {
    throw new Error(`At least ${required} words are needed`);
  }
  if (count > MAX_WORDS) {
    throw new Error(`At most ${MAX_WORDS} words`);
  }
}

/** `count` distinct items of `items`, in a random order. */
function pick<T>(items: readonly T[], count: number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const swap = copy[i] as T;
    copy[i] = copy[j] as T;
    copy[j] = swap;
  }
  return copy.slice(0, count);
}

/** The word of each cell, the free centre left empty: every word picked once, in order. */
function layOut(wordIds: readonly string[], settings: GameSettings): string[] {
  const centre = centreIndex(settings);
  const chosen = pick(wordIds, requiredWords(settings));
  const cells: string[] = [];
  let next = 0;
  for (let index = 0; index < settings.size * settings.size; index++) {
    if (index === centre) {
      cells.push(FREE_CELL.id);
    } else {
      cells.push(chosen[next] ?? FREE_CELL.id);
      next++;
    }
  }
  return cells;
}

function snapshot(game: WorkingGame): Game {
  const cell = (id: string): GridCell =>
    id === FREE_CELL.id ? FREE_CELL : { id, text: game.words.get(id) ?? "" };
  return {
    id: game.id,
    ...(game.name === undefined ? {} : { name: game.name }),
    status: game.status,
    settings: { ...game.settings },
    grids: game.grids.map((grid) => ({
      id: grid.id,
      cells: grid.wordIds.map(cell),
      markedIndices: [...grid.markedIndices],
      ...(grid.reservedBy === undefined ? {} : { reservedBy: grid.reservedBy }),
    })),
    words: [...game.words.entries()].map(([id, text]) => ({ id, text })),
    lastActivity: new Date(game.lastActivity.getTime()),
    inactivityThresholdMs: game.inactivityThresholdMs,
  };
}

function toRecord(game: WorkingGame): GameRecord {
  return {
    ...game,
    settings: { ...game.settings },
    grids: game.grids.map((grid) => ({ ...grid })),
    words: [...game.words.entries()].map(([id, text]) => ({ id, text })),
    lastActivity: game.lastActivity.getTime(),
  };
}

function fromRecord(record: GameRecord): WorkingGame {
  return {
    ...record,
    settings: { ...record.settings },
    grids: record.grids.map((grid) => ({
      id: grid.id,
      wordIds: [...grid.wordIds],
      markedIndices: [...grid.markedIndices],
      ...(grid.reservedBy === undefined ? {} : { reservedBy: grid.reservedBy }),
    })),
    words: new Map(record.words.map(({ id, text }) => [id, text])),
    lastActivity: new Date(record.lastActivity),
  };
}

/** The games go through `store`: in memory by default, SQLite for the server (lot L5). */
export function createGameService(
  store: GameStore = memoryGameStore(),
): GameService {
  function find(gameId: string): WorkingGame {
    const record = store.get(gameId);
    if (record === undefined) throw new Error("No such game");
    return fromRecord(record);
  }

  function keep(game: WorkingGame): void {
    store.save(toRecord(game));
  }

  function byCreator(creatorId: string, gameId: string): WorkingGame {
    const game = find(gameId);
    if (game.creatorId !== creatorId) {
      throw new Error("Only the creator of the game may do this");
    }
    return game;
  }

  function open(game: WorkingGame): void {
    if (game.status === "CLOSED") throw new Error("The game is closed");
  }

  return {
    parseWords(input: string): string[] {
      return parseWords(input);
    },

    createGame(
      creatorId: string,
      settings: GameSettings,
      words: string[],
      inactivityThresholdMs: number,
      name?: string,
    ): Promise<Game> {
      return Promise.resolve().then(() => {
        if (creatorId === "") throw new Error("A game has a creator");
        if (name !== undefined) checkName(name);
        checkSettings(settings);
        words.forEach(checkWord);
        checkCount(words.length, settings);
        if (!(inactivityThresholdMs > 0)) {
          throw new Error("The inactivity threshold is a positive duration");
        }
        // A stable identifier per word: the cells keep it, the text may change (R38).
        const entries = words.map((text, index): [string, string] => [
          `word${index}`,
          text,
        ]);
        const wordIds = entries.map(([id]) => id);
        const game: WorkingGame = {
          id: randomUUID(),
          ...(name === undefined ? {} : { name }),
          creatorId,
          status: "VIEWING",
          settings: { ...settings },
          grids: Array.from({ length: settings.gridCount }, () => ({
            id: randomUUID(),
            wordIds: layOut(wordIds, settings),
            markedIndices: [],
          })),
          words: new Map(entries),
          lastActivity: new Date(),
          inactivityThresholdMs,
        };
        keep(game);
        return snapshot(game);
      });
    },

    updateWords(
      creatorId: string,
      gameId: string,
      updates: WordUpdate[],
    ): Promise<void> {
      return Promise.resolve().then(() => {
        const game = byCreator(creatorId, gameId);
        open(game);
        const ids = updates.map((update) => update.id);
        if (new Set(ids).size !== ids.length) {
          throw new Error("A word is updated once per request");
        }
        // A known id changes the text of its word everywhere, a new id adds a word, an empty
        // text takes the word away: refused when a grid uses it (R46). All or nothing.
        const used = new Set(game.grids.flatMap((grid) => grid.wordIds));
        const words = new Map(game.words);
        for (const { id, text } of updates) {
          if (id === "") throw new Error("A word has an identifier");
          if (text === "") {
            if (!words.has(id)) throw new Error(`No word ${id}`);
            if (used.has(id))
              throw new Error(`The word ${id} is used by a grid`);
            words.delete(id);
          } else {
            checkWord(text);
            words.set(id, text);
          }
        }
        checkCount(words.size, game.settings);
        game.words = words;
        game.lastActivity = new Date();
        keep(game);
      });
    },

    reserveGrid(
      gameId: string,
      playerId: string,
      gridId?: string,
    ): Promise<string> {
      return Promise.resolve().then(() => {
        const game = find(gameId);
        open(game);
        if (playerId === "") throw new Error("A reservation has a player");
        if (game.grids.some((grid) => grid.reservedBy === playerId)) {
          throw new Error("A player reserves one grid");
        }
        const free = game.grids.find((grid) => grid.reservedBy === undefined);
        if (free === undefined) throw new Error("Every grid is reserved");
        if (gridId !== undefined) {
          const asked = game.grids.find((grid) => grid.id === gridId);
          if (asked === undefined) throw new Error("No such grid");
          if (asked.reservedBy !== undefined) {
            throw new Error("The grid is reserved");
          }
          asked.reservedBy = playerId;
          game.lastActivity = new Date();
          keep(game);
          return asked.id;
        }
        free.reservedBy = playerId;
        game.lastActivity = new Date();
        keep(game);
        return free.id;
      });
    },

    renameGame(creatorId: string, gameId: string, name: string): Promise<void> {
      return Promise.resolve().then(() => {
        const game = byCreator(creatorId, gameId);
        checkName(name);
        game.name = name;
        game.lastActivity = new Date();
        keep(game);
      });
    },

    advanceStatus(
      creatorId: string,
      gameId: string,
      newStatus: GameStatus,
    ): Promise<void> {
      return Promise.resolve().then(() => {
        const game = byCreator(creatorId, gameId);
        const next = STEPS[STEPS.indexOf(game.status) + 1];
        if (next === undefined || newStatus !== next) {
          throw new Error(
            `From ${game.status}, the next step is ${next ?? "none"}`,
          );
        }
        game.status = newStatus;
        game.lastActivity = new Date();
        keep(game);
      });
    },

    checkInactivity(gameId: string, now: Date): Promise<void> {
      return Promise.resolve().then(() => {
        const game = find(gameId);
        const idle = now.getTime() - game.lastActivity.getTime();
        if (game.status !== "CLOSED" && idle > game.inactivityThresholdMs) {
          game.status = "CLOSED";
          keep(game);
        }
      });
    },

    getGame(gameId: string): Promise<Game> {
      return Promise.resolve().then(() => snapshot(find(gameId)));
    },
  };
}
