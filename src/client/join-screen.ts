// The screen where someone with the link joins the game (R6, R42): a pseudonym, no account.
import { t, type TextKey } from "../shared/i18n.ts";
import {
  MAX_PSEUDO,
  pseudoProblem,
  type PseudoProblem,
} from "../shared/pseudo.ts";
import { alertBox, busy, field, h } from "./dom.ts";
import { messageOf } from "./errors.ts";
import type { PlayApi } from "./play-api.ts";

export interface JoinScreenDeps {
  readonly gameId: string;
  readonly api: Pick<PlayApi, "join">;
  /** Called once joined, with the pseudonym. */
  readonly onJoined: (pseudo: string) => void;
}

const PROBLEMS: Readonly<Record<PseudoProblem, TextKey>> = {
  empty: "invalid.pseudo.empty",
  long: "invalid.pseudo.long",
  characters: "invalid.pseudo.characters",
};

/** Fill `root` with the form of the pseudonym. */
export function joinScreen(root: HTMLElement, deps: JoinScreenDeps): void {
  const pseudo = h("input", {
    id: "join-pseudo",
    name: "pseudo",
    maxlength: MAX_PSEUDO,
    autocomplete: "nickname",
    required: true,
  });
  const error = alertBox();
  const submit = h("button", { type: "submit" }, t("join.submit"));
  const form = h(
    "form",
    { id: "join-form", novalidate: true },
    field(pseudo, t("join.pseudo"), t("join.pseudo.hint")),
    error,
    submit,
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const chosen = pseudo.value;
    const problem = pseudoProblem(chosen);
    error.textContent = problem === undefined ? "" : t(PROBLEMS[problem]);
    if (problem !== undefined) return;
    void busy(
      submit,
      async () => {
        await deps.api.join(deps.gameId, chosen);
        deps.onJoined(chosen);
      },
      (refusal) => {
        error.textContent = messageOf(refusal);
      },
    );
  });
  root.replaceChildren(h("h2", {}, t("join.title")), form);
}
