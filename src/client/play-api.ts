// The game of a link, as its page asks the server for it (R6, R7, R47): the game as the viewer
// may see it, and joining it with a pseudonym (the server sets the HttpOnly cookie of the player).
import type { PlayerGame } from "../shared/api.ts";
import { requestJson } from "./http.ts";

export interface PlayApi {
  get(gameId: string): Promise<PlayerGame>;
  join(gameId: string, pseudo: string): Promise<void>;
}

function playPath(gameId: string): string {
  return `/api/play/${encodeURIComponent(gameId)}`;
}

export function createPlayApi(): PlayApi {
  return {
    get: async (gameId) =>
      (await requestJson("GET", playPath(gameId))) as PlayerGame,
    join: async (gameId, pseudo) => {
      await requestJson("POST", `${playPath(gameId)}/join`, { pseudo });
    },
  };
}
