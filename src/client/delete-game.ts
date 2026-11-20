// The deletion of a game by its creator (R35): a first button shows the second, which deletes
// the game and its results at once.
import { t } from "../shared/i18n.ts";
import { alertBox, busy, h } from "./dom.ts";
import { isSessionLost, messageOf } from "./errors.ts";
import type { GamesApi } from "./games-api.ts";

export interface DeleteGameDeps {
  readonly gameId: string;
  readonly api: Pick<GamesApi, "remove">;
  /** Called once the game is deleted. */
  readonly onDeleted: () => void;
  readonly onSessionLost: () => void;
}

/** Fill `root` with the deletion of the game. */
export function deleteGame(root: HTMLElement, deps: DeleteGameDeps): void {
  const ask = h(
    "button",
    { type: "button", id: "delete-game" },
    t("game.delete"),
  );
  const confirm = h(
    "button",
    { type: "button", id: "delete-game-confirm", hidden: true },
    t("game.delete.confirm"),
  );
  const error = alertBox();
  ask.addEventListener("click", () => {
    confirm.hidden = false;
    confirm.focus();
  });
  confirm.addEventListener("click", () => {
    void busy(
      confirm,
      async () => {
        await deps.api.remove(deps.gameId);
        deps.onDeleted();
      },
      (problem) => {
        if (isSessionLost(problem)) deps.onSessionLost();
        else error.textContent = messageOf(problem);
      },
    );
  });
  root.replaceChildren(
    h("h2", {}, t("game.delete")),
    h("p", {}, t("game.delete.hint")),
    ask,
    " ",
    confirm,
    error,
  );
}
