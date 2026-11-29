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
    { class: "card" },
    h("h3", {}, h("a", { href: gameUrl(game.id) }, game.name)),
    h(
      "p",
      {},
      t("home.game", { size, grids: gridCount, words: game.wordCount }),
    ),
    h(
      "p",
      { class: `status status-${game.status.toLowerCase()}` },
      t(`status.${game.status}`),
    ),
    h(
      "p",
      { class: "muted" },
      t("home.reserved", { count: game.reservedCount, grids: gridCount }),
    ),
  );
}

/** The form of a new game, in a dialog centred on the page, and the button that opens it. */
function creation(deps: HomeScreenDeps): {
  open: HTMLButtonElement;
  dialog: HTMLDialogElement;
} {
  const form = h("div", { id: "create" });
  createScreen(form, {
    api: deps.api,
    onCreated: deps.open,
    onSessionLost: deps.onSessionLost,
  });
  const close = h(
    "button",
    { type: "button", class: "ghost dialog-close" },
    t("create.close"),
  );
  const dialog = h(
    "dialog",
    { id: "create-dialog", "aria-labelledby": "create-title" },
    close,
    form,
  );
  const open = h("button", { type: "button", id: "new-game" }, t("home.new"));
  open.addEventListener("click", () => {
    dialog.showModal();
    form.querySelector("input")?.focus();
  });
  close.addEventListener("click", () => dialog.close());
  // A click on the backdrop, outside the form, closes it too.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  return { open, dialog };
}

/** Fill `root` with the games of the creator, the button of a new game above them on the
 * right, and its dialog. */
export async function homeScreen(
  root: HTMLElement,
  deps: HomeScreenDeps,
): Promise<void> {
  const { open, dialog } = creation(deps);
  const head = h(
    "div",
    { class: "home-head" },
    h("h2", {}, t("home.title")),
    open,
  );
  let games: GameSummary[];
  try {
    games = await deps.api.list();
  } catch (error) {
    if (isSessionLost(error)) {
      deps.onSessionLost();
      return;
    }
    root.replaceChildren(
      head,
      h("p", { class: "error", role: "alert" }, messageOf(error)),
      dialog,
    );
    return;
  }
  root.replaceChildren(
    head,
    games.length === 0
      ? h("p", {}, t("home.empty"))
      : h("ul", { id: "games", class: "cards" }, ...games.map(item)),
    dialog,
  );
}
