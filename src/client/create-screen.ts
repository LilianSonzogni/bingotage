// The screen where the creator makes a game: its name, the size of its grids, the free centre,
// the number of grids and the words, one per line, typed or imported from a file (R2, R3, R4,
// R27, R37, R52).
import type { GameSettings } from "../shared/api.ts";
import { t } from "../shared/i18n.ts";
import {
  MAX_GRIDS,
  MAX_NAME,
  MAX_SIZE,
  MAX_WORD_LENGTH,
  MAX_WORDS,
  parseWords,
  requiredWords,
} from "../shared/rules.ts";
import { alertBox, busy, field, h } from "./dom.ts";
import { isSessionLost, messageOf } from "./errors.ts";
import type { GamesApi } from "./games-api.ts";
import { nameText, settingsProblem, wordsProblem } from "./validation.ts";
import { wordFileBox } from "./word-file.ts";

export interface CreateScreenDeps {
  readonly api: Pick<GamesApi, "create">;
  /** Called with the new game. */
  readonly onCreated: (gameId: string) => void;
  readonly onSessionLost: () => void;
}

/** Fill `root` with the form of a new game. */
export function createScreen(root: HTMLElement, deps: CreateScreenDeps): void {
  const name = h("input", {
    id: "create-name",
    maxlength: MAX_NAME,
    autocomplete: "off",
    required: true,
  });
  const size = h("input", {
    id: "create-size",
    type: "number",
    min: 1,
    max: MAX_SIZE,
    value: 5,
    required: true,
  });
  const free = h("input", {
    id: "create-free",
    type: "checkbox",
    checked: true,
  });
  const grids = h("input", {
    id: "create-grids",
    type: "number",
    min: 1,
    max: MAX_GRIDS,
    value: 10,
    required: true,
  });
  const words = h("textarea", { id: "create-words", rows: 10, required: true });
  const count = h("p", { id: "create-count", "aria-live": "polite" });
  const error = alertBox();
  const submit = h("button", { type: "submit" }, t("create.submit"));
  const file = wordFileBox({
    prefix: "create-words",
    words: () => parseWords(words.value),
    name: () => name.value,
    onImport: (list, fileName) => {
      words.value = list.join("\n");
      error.textContent = "";
      update();
      return t("wordFile.imported", { count: list.length, file: fileName });
    },
    onError: (message) => {
      error.textContent = message;
    },
  });

  const settings = (): GameSettings => ({
    size: Number(size.value),
    hasFreeCenter: free.checked,
    gridCount: Number(grids.value),
  });
  const update = (): void => {
    const chosen = settings();
    count.textContent = t("create.count", {
      count: parseWords(words.value).length,
      required: Number.isInteger(chosen.size) ? requiredWords(chosen) : "?",
    });
    file.refresh();
  };
  const form = h(
    "form",
    { id: "create-form", novalidate: true },
    field(name, t("create.name"), t("create.name.hint", { max: MAX_NAME })),
    field(size, t("create.size"), t("create.size.hint", { max: MAX_SIZE })),
    h(
      "div",
      { class: "field check" },
      free,
      h("label", { for: free.id }, t("create.freeCenter")),
      h("small", {}, t("create.freeCenter.hint")),
    ),
    field(grids, t("create.grids"), t("create.grids.hint", { max: MAX_GRIDS })),
    field(
      words,
      t("create.words"),
      t("create.words.hint", { max: MAX_WORDS, length: MAX_WORD_LENGTH }),
    ),
    file.element,
    count,
    error,
    submit,
  );
  form.addEventListener("input", update);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const chosen = settings();
    const list = parseWords(words.value);
    const problem =
      nameText(name.value) ??
      settingsProblem(chosen) ??
      wordsProblem(list, chosen);
    error.textContent = problem ?? "";
    if (problem !== undefined) return;
    void busy(
      submit,
      async () => {
        const created = await deps.api.create(chosen, list, name.value);
        deps.onCreated(created.gameId);
      },
      (refusal) => {
        if (isSessionLost(refusal)) deps.onSessionLost();
        else error.textContent = messageOf(refusal);
      },
    );
  });
  update();
  root.replaceChildren(
    h("h2", { id: "create-title" }, t("create.title")),
    form,
  );
}
