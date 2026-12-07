// The screen where the creator edits the words of a game, at any step but its closing (R5,
// R38, R46, R52): change a word on every grid, add one, take away one that no grid shows; add
// those of a file, or save the list to one.
import type { CreatorGame, WordChange } from "../shared/api.ts";
import { t } from "../shared/i18n.ts";
import { MAX_WORD_LENGTH, MAX_WORDS, requiredWords } from "../shared/rules.ts";
import { alertBox, busy, h } from "./dom.ts";
import { isSessionLost, messageOf } from "./errors.ts";
import type { GamesApi } from "./games-api.ts";
import { wordsProblem } from "./validation.ts";
import { wordFileBox } from "./word-file.ts";

export interface WordsScreenDeps {
  readonly game: CreatorGame;
  readonly api: Pick<GamesApi, "updateWords">;
  /** Called once the words are saved. */
  readonly onSaved: () => void;
  readonly onSessionLost: () => void;
}

/** A line of the list: a word of the game, or a new one (`text` ""), typed or imported. */
interface Line {
  readonly id: string;
  readonly text: string;
  readonly used: boolean;
  readonly input: HTMLInputElement;
  removed: boolean;
}

/** Fill `root` with the words of the game, each in its field, and the button to save them. */
export function wordsScreen(root: HTMLElement, deps: WordsScreenDeps): void {
  const { game } = deps;
  const closed = game.status === "CLOSED";
  const lines: Line[] = [];
  const list = h("ol", { id: "words-list" });
  const count = h("p", { id: "words-count", "aria-live": "polite" });
  const error = alertBox();
  const saved = h("p", { role: "status" });
  const save = h(
    "button",
    { type: "submit", disabled: closed },
    t("words.save"),
  );
  const add = h("button", { type: "button", disabled: closed }, t("words.add"));
  let fresh = 0;
  const newId = (): string => {
    fresh += 1;
    return `new-${Date.now().toString(36)}-${fresh}`;
  };

  const kept = (): Line[] =>
    lines.filter((line) => !line.removed && line.input.value !== "");
  const file = wordFileBox({
    prefix: "words",
    words: () => kept().map((line) => line.input.value),
    name: () => game.name,
    canImport: !closed,
    onImport: (words, fileName) => {
      const present = new Set(kept().map((line) => line.input.value));
      const added = words.filter((word) => {
        if (present.has(word)) return false;
        present.add(word);
        return true;
      });
      for (const word of added) addLine(newId(), "", false, word);
      error.textContent = "";
      saved.textContent = "";
      update();
      return t("words.added", { count: added.length, file: fileName });
    },
    onError: (message) => {
      error.textContent = message;
    },
  });
  const update = (): void => {
    file.refresh();
    count.textContent = t("words.count", {
      count: kept().length,
      required: requiredWords(game.settings),
      max: MAX_WORDS,
    });
  };
  const addLine = (
    id: string,
    text: string,
    used: boolean,
    value = text,
  ): void => {
    const n = lines.length + 1;
    const input = h("input", {
      id: `word-${id}`,
      value,
      maxlength: MAX_WORD_LENGTH,
      "aria-label": t("words.word", { n }),
      disabled: closed,
    });
    const line: Line = { id, text, used, input, removed: false };
    const item = h("li", {}, input);
    if (!used) {
      const remove = h("button", { type: "button", disabled: closed }, "✕");
      remove.setAttribute(
        "aria-label",
        t("words.remove", { word: value === "" ? String(n) : value }),
      );
      remove.addEventListener("click", () => {
        line.removed = true;
        item.remove();
        update();
      });
      item.append(remove);
    }
    lines.push(line);
    list.append(item);
  };
  game.words.forEach((word) => addLine(word.id, word.text, word.used));
  add.addEventListener("click", () => {
    addLine(newId(), "", false);
    update();
    lines.at(-1)?.input.focus();
  });

  const form = h(
    "form",
    { id: "words-form", novalidate: true },
    list,
    add,
    file.element,
    count,
    error,
    saved,
    save,
  );
  form.addEventListener("input", update);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    saved.textContent = "";
    const emptied = lines.find((line) => line.used && line.input.value === "");
    const problem =
      emptied !== undefined
        ? t("invalid.usedWord", { word: emptied.text })
        : wordsProblem(
            kept().map((line) => line.input.value),
            game.settings,
          );
    const changes: WordChange[] = lines.flatMap((line): WordChange[] => {
      if (line.removed || line.input.value === "")
        return line.text === "" ? [] : [{ id: line.id, text: "" }];
      return line.input.value === line.text
        ? []
        : [{ id: line.id, text: line.input.value }];
    });
    error.textContent =
      problem ?? (changes.length === 0 ? t("invalid.noChange") : "");
    if (problem !== undefined || changes.length === 0) return;
    void busy(
      save,
      async () => {
        await deps.api.updateWords(game.id, changes);
        saved.textContent = t("words.saved");
        deps.onSaved();
      },
      (refusal) => {
        if (isSessionLost(refusal)) deps.onSessionLost();
        else error.textContent = messageOf(refusal);
      },
    );
  });
  update();
  root.replaceChildren(
    h("h2", {}, t("words.title")),
    h("p", {}, closed ? t("words.closed") : t("words.hint")),
    form,
  );
}
