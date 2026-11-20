// The screen where the creator renames a game, at any step: the name its players see.
import type { CreatorGame } from "../shared/api.ts";
import { t } from "../shared/i18n.ts";
import { MAX_NAME } from "../shared/rules.ts";
import { alertBox, busy, field, h } from "./dom.ts";
import { isSessionLost, messageOf } from "./errors.ts";
import type { GamesApi } from "./games-api.ts";
import { nameText } from "./validation.ts";

export interface NameScreenDeps {
  readonly game: Pick<CreatorGame, "id" | "name">;
  readonly api: Pick<GamesApi, "rename">;
  /** Called once the new name is saved. */
  readonly onSaved: () => void;
  readonly onSessionLost: () => void;
}

/** Fill `root` with the name of the game, in its field, and the button to rename it. */
export function nameScreen(root: HTMLElement, deps: NameScreenDeps): void {
  const name = h("input", {
    id: "game-name",
    value: deps.game.name,
    maxlength: MAX_NAME,
    autocomplete: "off",
    required: true,
  });
  const error = alertBox();
  const submit = h("button", { type: "submit" }, t("name.submit"));
  const form = h(
    "form",
    { id: "name-form", novalidate: true },
    field(name, t("name.title")),
    error,
    submit,
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const problem = nameText(name.value);
    error.textContent = problem ?? "";
    if (problem !== undefined) return;
    void busy(
      submit,
      async () => {
        await deps.api.rename(deps.game.id, name.value);
        deps.onSaved();
      },
      (refusal) => {
        if (isSessionLost(refusal)) deps.onSessionLost();
        else error.textContent = messageOf(refusal);
      },
    );
  });
  root.replaceChildren(form);
}
