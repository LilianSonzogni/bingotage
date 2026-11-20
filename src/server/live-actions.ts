// What a page of a game asks through the WebSocket, and who is told of it: a reservation goes to
// every page (R19), a mark to the player of the grid and to the creator only (R7, R30), a bingo
// to the creator only (R9, R18).
import type { ClientMessage, ServerMessage } from "../shared/protocol.ts";
import type { Play } from "./play.ts";
import type { PlayerStore } from "./players.ts";

/** A page connected to a game: its player, once joined, and whether it is the creator. */
export interface Page {
  readonly gameId: string;
  readonly playerId?: string;
  readonly creator: boolean;
}

/** Send to each page of the game the message it is given, if any. */
export type Each = (
  gameId: string,
  message: (page: Page) => ServerMessage | undefined,
) => void;

export interface ActionDeps {
  readonly play: Play;
  readonly players: PlayerStore;
}

/** Do what the page asks, then tell the pages concerned; throws what the game refuses. */
export async function act(
  page: Page,
  message: ClientMessage,
  deps: ActionDeps,
  each: Each,
): Promise<void> {
  const { gameId, playerId } = page;
  if (playerId === undefined) throw new Error("Join the game first");
  if (message.type === "reserve") {
    const gridId = await deps.play.reserve(gameId, playerId, message.gridId);
    const pseudo = deps.players.pseudo(gameId, playerId) ?? "";
    each(gameId, (other) => ({
      type: "reserved",
      gridId,
      pseudo,
      mine: other.playerId === playerId,
    }));
    return;
  }
  const m = await deps.play.mark(
    gameId,
    playerId,
    message.gridId,
    message.index,
  );
  each(gameId, (other) =>
    other.creator || other.playerId === playerId
      ? { type: "marked", gridId: m.gridId, index: m.index, marked: m.marked }
      : undefined,
  );
  if (m.bingo) {
    each(gameId, (other) =>
      other.creator
        ? { type: "bingo", gridId: m.gridId, pseudo: m.pseudo, lines: m.lines }
        : undefined,
    );
  }
}
