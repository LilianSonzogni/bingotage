// What the routes show of a game: its summary in the list of its creator, the whole game for
// its creator. A grid shows its marks only to its player and to the creator (R7).
import type {
  CreatorGame,
  GameSummary,
  GridView,
  PlayerGame,
  WordEntry,
} from "../shared/api.ts";
import type { Game, Grid } from "./game.ts";
import type { StoredGame } from "./stores.ts";

/** The pseudonym of a player of the game, by the identifier its grid keeps. */
export type PseudoOf = (playerId: string) => string | undefined;

/** A game in the list of its creator. */
export function summaryOf(game: StoredGame): GameSummary {
  return {
    id: game.id,
    name: game.name ?? "",
    status: game.status,
    settings: { ...game.settings },
    wordCount: game.words.length,
    reservedCount: game.grids.filter((grid) => grid.reservedBy !== undefined)
      .length,
    lastActivity: game.lastActivity,
  };
}

/** A grid for a viewer: its marks when `marks` says the viewer may see them. */
export function gridView(
  grid: Grid,
  marks: boolean,
  pseudoOf: PseudoOf,
): GridView {
  const pseudo =
    grid.reservedBy === undefined ? undefined : pseudoOf(grid.reservedBy);
  return {
    id: grid.id,
    cells: grid.cells.map((cell) => cell.id),
    marked: marks ? [...grid.markedIndices] : [],
    ...(pseudo === undefined ? {} : { pseudo }),
  };
}

/** The words of a game: each one used by a grid cannot be taken away (R46). */
export function wordEntries(game: Game): WordEntry[] {
  const used = new Set(
    game.grids.flatMap((grid) => grid.cells.map((cell) => cell.id)),
  );
  return game.words.map(({ id, text }) => ({ id, text, used: used.has(id) }));
}

/** The whole game, for its creator: every grid with its marks. */
export function creatorView(
  game: Game,
  joinUrl: string,
  pseudoOf: PseudoOf,
): CreatorGame {
  return {
    id: game.id,
    name: game.name ?? "",
    status: game.status,
    settings: { ...game.settings },
    words: wordEntries(game),
    grids: game.grids.map((grid) => gridView(grid, true, pseudoOf)),
    joinUrl,
    lastActivity: game.lastActivity.getTime(),
  };
}

/** Who looks at a game from its link: a player (once joined), and whether its creator. */
export interface Viewer {
  readonly playerId?: string;
  readonly creator: boolean;
}

/** The game for a viewer of its link: marks on their own grid only, on all for its creator. */
export function playerView(
  game: Game,
  viewer: Viewer,
  pseudoOf: PseudoOf,
): PlayerGame {
  const { playerId, creator } = viewer;
  const pseudo = playerId === undefined ? undefined : pseudoOf(playerId);
  const mine = game.grids.find(
    (grid) => playerId !== undefined && grid.reservedBy === playerId,
  );
  return {
    id: game.id,
    name: game.name ?? "",
    status: game.status,
    settings: { ...game.settings },
    words: game.words.map(({ id, text }) => ({ id, text })),
    grids: game.grids.map((grid) =>
      gridView(grid, creator || grid === mine, pseudoOf),
    ),
    me: {
      ...(pseudo === undefined ? {} : { pseudo }),
      ...(mine === undefined ? {} : { gridId: mine.id }),
    },
    creator,
  };
}
