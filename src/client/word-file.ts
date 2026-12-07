// A list of words as a text file, one word per line: exported from a game or from the form of a
// new one, imported into either, to reuse a list from one game to the next. All in the browser.
import { t } from "../shared/i18n.ts";
import { MAX_WORDS, parseWords } from "../shared/rules.ts";
import { h } from "./dom.ts";

/** The heaviest file read: far above 200 words of 50 characters, far below a stuck page. */
export const MAX_FILE_KB = 100;

/** The name of the file of the words of the game `name`, without what a system refuses. */
export function wordFileName(name: string): string {
  const clean = name
    .replace(/[\p{Cc}<>:"/\\|?*]/gu, "-")
    .trim()
    .replace(/[. ]+$/, "")
    .slice(0, 80);
  return clean === "" ? "mots.txt" : `${clean} - mots.txt`;
}

/** The text of the file of `words`: one per line, the last one ended too. */
export function wordFileText(words: readonly string[]): string {
  return words.map((word) => `${word}\n`).join("");
}

/** Download `words` as the file of the game `name`. */
export function downloadWords(words: readonly string[], name: string): void {
  const blob = new Blob([wordFileText(words)], {
    type: "text/plain;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = h("a", {
    href: url,
    download: wordFileName(name),
    hidden: true,
  });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** The words of a file, trimmed, its empty lines left out; refused with the reason said. */
export async function readWordFile(file: Blob): Promise<string[]> {
  if (file.size > MAX_FILE_KB * 1000) {
    throw new Error(t("wordFile.tooBig", { max: MAX_FILE_KB }));
  }
  const text = (await file.text()).replace(/^\uFEFF/, "");
  if (text.includes("\uFFFD") || text.includes("\0")) {
    throw new Error(t("wordFile.notText"));
  }
  const words = parseWords(text).map((word) => word.trim());
  if (words.length === 0) throw new Error(t("wordFile.empty"));
  if (words.length > MAX_WORDS) {
    throw new Error(
      t("wordFile.tooMany", { count: words.length, max: MAX_WORDS }),
    );
  }
  return words;
}

export interface WordFileDeps {
  /** The prefix of the ids of the box: `${prefix}-import`, `${prefix}-export`… */
  readonly prefix: string;
  /** The words to export, as the form shows them now. */
  readonly words: () => readonly string[];
  /** The name of the game, for the name of the file. */
  readonly name: () => string;
  /** Whether a file can be imported: not into a closed game, whose words are kept as they are. */
  readonly canImport?: boolean;
  /** Takes the words of a file; says what it did with them. */
  readonly onImport: (words: readonly string[], file: string) => string;
  /** Says why a file is refused. */
  readonly onError: (message: string) => void;
}

/** The buttons to import a list and export one, and the place that says what was imported. */
export function wordFileBox(deps: WordFileDeps): {
  readonly element: HTMLElement;
  /** Enable the export only when there is a word to export. */
  readonly refresh: () => void;
} {
  const input = h("input", {
    id: `${deps.prefix}-file`,
    type: "file",
    accept: ".txt,text/plain",
    hidden: true,
  });
  const open = h(
    "button",
    { type: "button", id: `${deps.prefix}-import` },
    t("wordFile.import"),
  );
  const save = h(
    "button",
    { type: "button", id: `${deps.prefix}-export` },
    t("wordFile.export"),
  );
  const status = h("p", {
    id: `${deps.prefix}-status`,
    "aria-live": "polite",
  });
  open.addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    input.value = "";
    if (file === undefined) return;
    status.textContent = "";
    readWordFile(file).then(
      (words) => {
        status.textContent = deps.onImport(words, file.name);
      },
      (refusal: unknown) => {
        deps.onError(
          refusal instanceof Error ? refusal.message : t("wordFile.notText"),
        );
      },
    );
  });
  save.addEventListener("click", () =>
    downloadWords(deps.words(), deps.name()),
  );
  const refresh = (): void => {
    save.disabled = deps.words().length === 0;
  };
  refresh();
  return {
    element: h(
      "div",
      { class: "word-file" },
      deps.canImport === false
        ? h("div", { class: "buttons" }, save)
        : h("div", { class: "buttons" }, open, save, input),
      h("small", {}, t("wordFile.hint")),
      status,
    ),
    refresh,
  };
}
