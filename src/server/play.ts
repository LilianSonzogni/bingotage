// What a player does in a game, checked by the server (R6, R8, R17, R20, R23, R30, R34): join
// it with a pseudonym, reserve a grid once the creator opened the reservations, mark the cells
// of their own grid once the creator started the marking. A closed game refuses everything.
import { completeLines } from "../shared/bingo.ts";
import { pseudoProblem } from "../shared/pseudo.ts";
import { centreIndex, type GameStatus } from "../shared/rules.ts";
import type { GameService } from "./game.ts";
import type { PlayerStore } from "./players.ts";
import type { GameStore, StoredGame } from "./stores.ts";

export interface PlayDeps {
  readonly games: GameService;
  readonly store: GameStore;
  readonly players: PlayerStore;
}

/** A cell marked or unmarked, and what its grid makes now. */
export interface Marking {
  readonly gridId: string;
  readonly index: number;
  readonly marked: boolean;
  readonly pseudo: string;
  /** The complete lines of the grid after the change (R23). */
  readonly lines: number;
  /** Whether the change completed a line: the creator is told (R9, R18). */
  readonly bingo: boolean;
}

export interface Play {
  join(gameId: string, playerId: string, pseudo: string): Promise<void>;
  reserve(gameId: string, playerId: string, gridId: string): Promise<string>;
  mark(
    gameId: string,
    playerId: string,
    gridId: string,
    index: number,
  ): Promise<Marking>;
}

const RESERVING: readonly GameStatus[] = ["RESERVING", "PLAYING"];

export function createPlay(deps: PlayDeps): Play {
  /** Close the game first when idle too long (R15); no such game, an error. */
  async function refresh(gameId: string): Promise<void> {
    if (deps.store.get(gameId) === undefined) throw new Error("No such game");
    await deps.games.checkInactivity(gameId, new Date());
  }

  /** The game as its store has it now, open. Read and saved with no await between them, so
   * that two actions at once never write over each other. */
  function opened(gameId: string): StoredGame {
    const game = deps.store.get(gameId);
    if (game === undefined) throw new Error("No such game");
    if (game.status === "CLOSED") throw new Error("The game is closed");
    return game;
  }

  function pseudoIn(gameId: string, playerId: string): string {
    const pseudo = deps.players.pseudo(gameId, playerId);
    if (pseudo === undefined) throw new Error("Join the game first");
    return pseudo;
  }

  return {
    async join(gameId, playerId, pseudo) {
      await refresh(gameId);
      opened(gameId);
      const problem = pseudoProblem(pseudo);
      if (problem !== undefined)
        throw new Error(`Invalid pseudonym: ${problem}`);
      if (deps.players.pseudo(gameId, playerId) !== undefined) {
        throw new Error("Already joined");
      }
      deps.players.add(gameId, playerId, pseudo);
    },

    async reserve(gameId, playerId, gridId) {
      await refresh(gameId);
      const game = opened(gameId);
      pseudoIn(gameId, playerId);
      if (!RESERVING.includes(game.status)) {
        throw new Error("The reservations are not open");
      }
      return deps.games.reserveGrid(gameId, playerId, gridId);
    },

    async mark(gameId, playerId, gridId, index) {
      await refresh(gameId);
      const game = opened(gameId);
      const pseudo = pseudoIn(gameId, playerId);
      if (game.status !== "PLAYING")
        throw new Error("The marking has not started");
      const grid = game.grids.find((candidate) => candidate.id === gridId);
      if (grid === undefined) throw new Error("No such grid");
      if (grid.reservedBy !== playerId) throw new Error("Not your grid");
      const { size } = game.settings;
      if (index >= size * size) throw new Error("No such cell");
      if (index === centreIndex(game.settings)) {
        throw new Error("The free centre is always marked");
      }
      const before = completeLines(game.settings, grid.markedIndices).length;
      const marks = new Set(grid.markedIndices);
      const marked = !marks.has(index);
      if (marked) marks.add(index);
      else marks.delete(index);
      const markedIndices = [...marks].sort((a, b) => a - b);
      deps.store.save({
        ...game,
        grids: game.grids.map((other) =>
          other.id === gridId ? { ...other, markedIndices } : other,
        ),
        lastActivity: Date.now(),
      });
      const lines = completeLines(game.settings, markedIndices).length;
      return { gridId, index, marked, pseudo, lines, bingo: lines > before };
    },
  };
}
