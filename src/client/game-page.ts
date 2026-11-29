// The page of one game for its creator: its name, its settings, the link of the players, the
// steps, the words (R2, R20, R47, R52). After a change it is drawn again from the server.
import type { CreatorGame } from "../shared/api.ts";
import { t } from "../shared/i18n.ts";
import { deleteGame } from "./delete-game.ts";
import { h } from "./dom.ts";
import { nameScreen } from "./name-screen.ts";
import { isSessionLost, messageOf } from "./errors.ts";
import type { GamesApi } from "./games-api.ts";
import { shareBox } from "./share-box.ts";
import { stepsScreen } from "./steps-screen.ts";
import { wordsScreen } from "./words-screen.ts";

export interface GamePageDeps {
  readonly gameId: string;
  readonly api: GamesApi;
  /** The address of the page, for the absolute link of the players. */
  readonly origin: string;
  readonly onSessionLost: () => void;
  /** Called once the game is deleted; without it, the page offers no deletion. */
  readonly onDeleted?: () => void;
  /** More sections of the page, given the game (the following of the game, L3). */
  readonly extra?: (
    root: HTMLElement,
    game: CreatorGame,
    reload: () => void,
  ) => void;
}

/** Fill `root` with the game, as the server has it now. */
export async function gamePage(
  root: HTMLElement,
  deps: GamePageDeps,
): Promise<void> {
  let game: CreatorGame;
  try {
    game = await deps.api.get(deps.gameId);
  } catch (error) {
    if (isSessionLost(error)) {
      deps.onSessionLost();
      return;
    }
    root.replaceChildren(
      h("p", {}, h("a", { href: "/" }, t("game.back"))),
      h("p", { class: "error", role: "alert" }, messageOf(error)),
    );
    return;
  }
  const reload = (): void => void gamePage(root, deps);
  const { size, hasFreeCenter, gridCount } = game.settings;
  const steps = h("section", { id: "steps" });
  const words = h("section", { id: "words" });
  const more = h("div", { id: "game-extra" });
  const removal = h("section", { id: "game-delete" });
  const naming = h("section", { id: "game-naming" });
  const common = { api: deps.api, onSessionLost: deps.onSessionLost };
  stepsScreen(steps, { ...common, game, onAdvanced: reload });
  nameScreen(naming, { ...common, game, onSaved: reload });
  wordsScreen(words, { ...common, game, onSaved: reload });
  if (deps.onDeleted !== undefined) {
    deleteGame(removal, {
      ...common,
      gameId: game.id,
      onDeleted: deps.onDeleted,
    });
  }
  deps.extra?.(more, game, reload);
  root.replaceChildren(
    h("p", {}, h("a", { href: "/" }, t("game.back"))),
    h(
      "div",
      { class: "game-layout" },
      // On the left (3/5), the game and what the creator changes; on the right, the follow-up.
      h(
        "div",
        { class: "game-main" },
        h("h2", { id: "game-title" }, game.name),
        h(
          "p",
          { id: "game-shape" },
          `${t("game.title", { size })} — `,
          t("game.settings", {
            grids: gridCount,
            free: hasFreeCenter ? t("common.yes") : t("common.no"),
          }),
        ),
        steps,
        shareBox(new URL(game.joinUrl, deps.origin).href),
        words,
        naming,
        removal,
      ),
      h("aside", { class: "game-panel" }, more),
    ),
  );
}
