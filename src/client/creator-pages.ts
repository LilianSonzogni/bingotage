// Which page of the creator the address asks for: the page of a game (/games/:id), or the home.
import type { CreatorGame } from "../shared/api.ts";
import { gamePage } from "./game-page.ts";
import type { GamesApi } from "./games-api.ts";
import { gameUrl, homeScreen } from "./home-screen.ts";

export interface CreatorPagesDeps {
  readonly api: GamesApi;
  /** The address of the page: its path and its origin. */
  readonly location: Pick<Location, "pathname" | "origin">;
  /** Go to another address. */
  readonly navigate: (url: string) => void;
  /** More sections of the page of a game (L3). */
  readonly extra?: (
    root: HTMLElement,
    game: CreatorGame,
    reload: () => void,
  ) => void;
}

/** The game an address names, or undefined for the home. */
export function gameOf(pathname: string): string | undefined {
  const match = /^\/games\/([^/]+)$/.exec(pathname);
  return match === null ? undefined : decodeURIComponent(match[1] ?? "");
}

/** Fill `root` with the page of the address, for a logged-in creator. */
export function creatorPages(
  root: HTMLElement,
  deps: CreatorPagesDeps,
  onSessionLost: () => void,
): Promise<void> {
  const gameId = gameOf(deps.location.pathname);
  if (gameId === undefined) {
    return homeScreen(root, {
      api: deps.api,
      open: (id) => deps.navigate(gameUrl(id)),
      onSessionLost,
    });
  }
  return gamePage(root, {
    gameId,
    api: deps.api,
    origin: deps.location.origin,
    onSessionLost,
    onDeleted: () => deps.navigate("/"),
    ...(deps.extra === undefined ? {} : { extra: deps.extra }),
  });
}
