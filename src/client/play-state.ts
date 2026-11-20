// A delta of the WebSocket, applied to the state a page holds: a new state, the old one kept.
import type { GridView, PlayerGame } from "../shared/api.ts";
import type { ServerMessage } from "../shared/protocol.ts";

/** The grids after a reservation or a mark. */
export function applyToGrids(
  grids: readonly GridView[],
  message: ServerMessage,
): readonly GridView[] {
  if (message.type === "reserved") {
    return grids.map((grid) =>
      grid.id === message.gridId ? { ...grid, pseudo: message.pseudo } : grid,
    );
  }
  if (message.type === "marked") {
    return grids.map((grid) => {
      if (grid.id !== message.gridId) return grid;
      const marks = new Set(grid.marked);
      if (message.marked) marks.add(message.index);
      else marks.delete(message.index);
      return { ...grid, marked: [...marks].sort((a, b) => a - b) };
    });
  }
  return grids;
}

/** The words after a change of their texts (R38). */
export function applyToWords<
  W extends { readonly id: string; readonly text: string },
>(words: readonly W[], message: ServerMessage): readonly W[] {
  if (message.type !== "words") return words;
  const texts = new Map(message.words.map(({ id, text }) => [id, text]));
  return words.map((word) => {
    const text = texts.get(word.id);
    return text === undefined ? word : { ...word, text };
  });
}

/** The game of a player after a delta. */
export function applyToPlayer(
  game: PlayerGame,
  message: ServerMessage,
): PlayerGame {
  const next: PlayerGame = {
    ...game,
    grids: applyToGrids(game.grids, message),
    words: applyToWords(game.words, message),
  };
  if (message.type === "status") return { ...next, status: message.status };
  if (message.type === "renamed") return { ...next, name: message.name };
  if (message.type === "reserved" && message.mine) {
    return { ...next, me: { ...next.me, gridId: message.gridId } };
  }
  return next;
}
