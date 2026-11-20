// The pages of a game hear of what the creator changes over HTTP (R38, R20, its name), and of its closing
// when it stays idle (R15, R28): the game service, observed.
import type { ServerMessage } from "../shared/protocol.ts";
import type { GameService } from "./game.ts";
import type { GameStore } from "./stores.ts";

/** Send a message to every page of a game. */
export type Notify = (gameId: string, message: ServerMessage) => void;

/** The words sent in one message: well under the 10 KB of a frame. */
const WORDS_PER_MESSAGE = 50;

/** The game service, telling the pages of a game its new words and its new step. */
export function observed(games: GameService, notify: Notify): GameService {
  return {
    ...games,
    async updateWords(creatorId, gameId, updates) {
      await games.updateWords(creatorId, gameId, updates);
      const words = updates.filter((update) => update.text !== "");
      for (let i = 0; i < words.length; i += WORDS_PER_MESSAGE) {
        const part = words.slice(i, i + WORDS_PER_MESSAGE);
        notify(gameId, {
          type: "words",
          words: part.map(({ id, text }) => ({ id, text })),
        });
      }
    },
    async renameGame(creatorId, gameId, name) {
      await games.renameGame(creatorId, gameId, name);
      notify(gameId, { type: "renamed", name });
    },
    async advanceStatus(creatorId, gameId, newStatus) {
      await games.advanceStatus(creatorId, gameId, newStatus);
      notify(gameId, { type: "status", status: newStatus });
    },
  };
}

/** Close the games of `gameIds` idle past their threshold, and tell their pages (R15). */
export async function sweep(
  gameIds: readonly string[],
  games: GameService,
  store: GameStore,
  notify: Notify,
  now: Date = new Date(),
): Promise<void> {
  for (const gameId of gameIds) {
    const before = store.get(gameId)?.status;
    if (before === undefined || before === "CLOSED") continue;
    await games.checkInactivity(gameId, now);
    if (store.get(gameId)?.status === "CLOSED") {
      notify(gameId, { type: "status", status: "CLOSED" });
    }
  }
}
