// The home of a logged-in creator: their games, the latest first, and the form of a new one.
import type { GameSummary } from "../shared/api.ts";
import { t } from "../shared/i18n.ts";
import { createScreen } from "./create-screen.ts";
import { h } from "./dom.ts";
import { isSessionLost, messageOf } from "./errors.ts";
import type { GamesApi } from "./games-api.ts";

export interface HomeScreenDeps {
  readonly api: Pick<GamesApi, "list" | "create">;
  /** Go to the page of a game. */
  readonly open: (gameId: string) => void;
  readonly onSessionLost: () => void;
}

/** The address of the page of a game. */
export function gameUrl(gameId: string): string {
  return `/games/${encodeURIComponent(gameId)}`;
}

function item(game: GameSummary): HTMLElement {
  const { size, gridCount } = game.settings;
  return h(
    "li",
    {},
    h("a", { href: gameUrl(game.id) }, game.name),
    " — ",
    t("home.game", { size, grids: gridCount, words: game.wordCount }),
    " — ",
    t(`status.${game.status}`),
    " — ",
    t("home.reserved", { count: game.reservedCount, grids: gridCount }),
  );
}

/** Fill `root` with the games of the creator and the form of a new game. */
export async function homeScreen(
  root: HTMLElement,
  deps: HomeScreenDeps,
): Promise<void> {
  const create = h("section", { id: "create" });
  createScreen(create, {
    api: deps.api,
    onCreated: deps.open,
    onSessionLost: deps.onSessionLost,
  });
  let games: GameSummary[];
  try {
    games = await deps.api.list();
  } catch (error) {
    if (isSessionLost(error)) {
      deps.onSessionLost();
      return;
    }
    root.replaceChildren(
      h("p", { class: "error", role: "alert" }, messageOf(error)),
      create,
    );
    return;
  }
  root.replaceChildren(
    h("h2", {}, t("home.title")),
    games.length === 0
      ? h("p", {}, t("home.empty"))
      : h("ul", { id: "games" }, ...games.map(item)),
    create,
  );
}
