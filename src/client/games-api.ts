// The games of the creator, as the page asks the server for them (R2, R50, R52). The answers
// are those of src/shared/api.ts: the server is the same program as the page.
import type {
  CreatedGame,
  CreatorGame,
  GameSettings,
  GameSummary,
  WordChange,
} from "../shared/api.ts";
import type { GameStatus } from "../shared/rules.ts";
import { requestJson } from "./http.ts";

export interface GamesApi {
  list(): Promise<GameSummary[]>;
  get(gameId: string): Promise<CreatorGame>;
  create(
    settings: GameSettings,
    words: readonly string[],
    name: string,
  ): Promise<CreatedGame>;
  rename(gameId: string, name: string): Promise<void>;
  updateWords(gameId: string, changes: readonly WordChange[]): Promise<void>;
  advance(gameId: string, status: GameStatus): Promise<void>;
  /** Delete the game and its results at once (R35). */
  remove(gameId: string): Promise<void>;
}

function gamePath(gameId: string): string {
  return `/api/games/${encodeURIComponent(gameId)}`;
}

export function createGamesApi(): GamesApi {
  return {
    list: async () => (await requestJson("GET", "/api/games")) as GameSummary[],
    get: async (gameId) =>
      (await requestJson("GET", gamePath(gameId))) as CreatorGame,
    create: async (settings, words, name) =>
      (await requestJson("POST", "/api/games", {
        name,
        settings,
        words,
      })) as CreatedGame,
    rename: async (gameId, name) => {
      await requestJson("PUT", `${gamePath(gameId)}/name`, { name });
    },
    updateWords: async (gameId, changes) => {
      await requestJson("PUT", `${gamePath(gameId)}/words`, {
        updates: changes,
      });
    },
    advance: async (gameId, status) => {
      await requestJson("POST", `${gamePath(gameId)}/step`, { status });
    },
    remove: async (gameId) => {
      await requestJson("DELETE", gamePath(gameId));
    },
  };
}
