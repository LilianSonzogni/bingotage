// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createScreen } from "../../src/client/create-screen.ts";
import {
  readWordFile,
  wordFileName,
  wordFileText,
} from "../../src/client/word-file.ts";
import { wordsScreen } from "../../src/client/words-screen.ts";
import {
  creatorGame,
  fakeGamesApi,
  find,
  rootElement,
  settle,
  submit,
  textOf,
  type,
} from "./fakes.ts";

/** Choose `file` in the hidden field `selector`, as the dialog of the system would. */
function choose(root: HTMLElement, selector: string, file: File): void {
  const input = find<HTMLInputElement>(root, selector);
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  input.dispatchEvent(new Event("change"));
}

/** The text and the name of the file the next click on `button` downloads. */
async function download(
  button: HTMLButtonElement,
): Promise<{ text: string; name: string }> {
  let blob: Blob | undefined;
  vi.spyOn(URL, "createObjectURL").mockImplementation((object) => {
    blob = object as Blob;
    return "blob:words";
  });
  let name = "";
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download;
      expect(this.href).toBe("blob:words");
    });
  button.click();
  expect(click).toHaveBeenCalledOnce();
  return { text: (await blob?.text()) ?? "", name };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the file of a list of words", () => {
  it("is named after the game, without what a system refuses", () => {
    expect(wordFileName("Réunion du lundi")).toBe(
      "Réunion du lundi - mots.txt",
    );
    expect(wordFileName('a/b\\c:d*e?f"g<h>i|j\tk')).toBe(
      "a-b-c-d-e-f-g-h-i-j-k - mots.txt",
    );
    expect(wordFileName("Fin. ")).toBe("Fin - mots.txt");
    expect(wordFileName("  ")).toBe("mots.txt");
    expect(wordFileName("...")).toBe("mots.txt");
    expect(wordFileName("x".repeat(100))).toBe(`${"x".repeat(80)} - mots.txt`);
  });

  it("holds one word per line, the last one ended too", () => {
    expect(wordFileText(["un", "deux mots", "trois"])).toBe(
      "un\ndeux mots\ntrois\n",
    );
  });

  it("is read without its mark of order, its empty lines and the spaces around the words", async () => {
    const file = new File(
      ["\uFEFF un \r\n\r\ndeux mots\n\n  \ntrois\r\n"],
      "a.txt",
    );
    expect(await readWordFile(file)).toEqual(["un", "deux mots", "trois"]);
  });

  it("is refused when it is too heavy, not a text, empty or too long", async () => {
    await expect(
      readWordFile(new File(["a\n".repeat(50_001)], "a.txt")),
    ).rejects.toThrow("Ce fichier est trop lourd : 100 Ko au plus.");
    await expect(
      readWordFile(
        new File([new Uint8Array([0x6d, 0xff, 0xfe, 0x0a])], "a.txt"),
      ),
    ).rejects.toThrow("Ce fichier n'est pas un texte lisible (UTF-8).");
    await expect(readWordFile(new File(["a\0b\n"], "a.txt"))).rejects.toThrow(
      "Ce fichier n'est pas un texte lisible (UTF-8).",
    );
    await expect(readWordFile(new File([" \n\r\n"], "a.txt"))).rejects.toThrow(
      "Ce fichier n'a aucun mot.",
    );
    const many = Array.from({ length: 201 }, (_, i) => `m${i}`).join("\n");
    await expect(readWordFile(new File([many], "a.txt"))).rejects.toThrow(
      "Ce fichier a 201 mots : 200 au plus.",
    );
  });
});

describe("the list of words of a new game, as a file", () => {
  function shown() {
    const root = rootElement();
    const api = fakeGamesApi();
    createScreen(root, { api, onCreated: vi.fn(), onSessionLost: vi.fn() });
    return { root, api };
  }

  it("exports the words typed, named after the game, once there is one", async () => {
    const { root } = shown();
    const save = find<HTMLButtonElement>(root, "#create-words-export");
    expect(save.textContent).toBe("Exporter la liste");
    expect(save.disabled).toBe(true);
    type(root, "#create-name", "Réunion du lundi");
    type(root, "#create-words", "un\n\ndeux\r\ntrois");
    expect(save.disabled).toBe(false);
    expect(await download(save)).toEqual({
      text: "un\ndeux\ntrois\n",
      name: "Réunion du lundi - mots.txt",
    });
  });

  it("opens the choice of a text file on its button", () => {
    const { root } = shown();
    const input = find<HTMLInputElement>(root, "#create-words-file");
    expect(input.type).toBe("file");
    expect(input.accept).toBe(".txt,text/plain");
    expect(input.hidden).toBe(true);
    const pick = vi.spyOn(input, "click").mockImplementation(() => undefined);
    const open = find<HTMLButtonElement>(root, "#create-words-import");
    expect(open.textContent).toBe("Importer une liste");
    open.click();
    expect(pick).toHaveBeenCalledOnce();
    expect(textOf(root, ".word-file small")).toBe(
      "Un fichier texte, un mot par ligne.",
    );
  });

  it("imports a file in place of the words typed, then counts them and creates the game with them", async () => {
    const { root, api } = shown();
    type(root, "#create-name", "Réunion du lundi");
    type(root, "#create-size", "3");
    type(root, "#create-grids", "2");
    type(root, "#create-words", "ancien");
    const words = Array.from({ length: 8 }, (_, i) => `mot ${i}`);
    choose(
      root,
      "#create-words-file",
      new File([`${words.join("\r\n")}\r\n`], "liste.txt"),
    );
    await settle();
    expect(find<HTMLTextAreaElement>(root, "#create-words").value).toBe(
      words.join("\n"),
    );
    expect(textOf(root, "#create-words-status")).toBe(
      "8 mots repris de « liste.txt ».",
    );
    expect(textOf(root, "#create-count")).toBe(
      "8 mots ; il en faut 8 au moins.",
    );
    submit(root, "#create-form");
    await settle();
    expect(api.create).toHaveBeenCalledWith(
      { size: 3, hasFreeCenter: true, gridCount: 2 },
      words,
      "Réunion du lundi",
    );
  });

  it("says why a file is refused, and keeps the words typed", async () => {
    const { root } = shown();
    type(root, "#create-words", "gardé");
    choose(root, "#create-words-file", new File(["\n"], "vide.txt"));
    await settle();
    expect(textOf(root, "#create-form [role=alert]")).toBe(
      "Ce fichier n'a aucun mot.",
    );
    expect(find<HTMLTextAreaElement>(root, "#create-words").value).toBe(
      "gardé",
    );
    expect(textOf(root, "#create-words-status")).toBe("");
  });
});

describe("the words of a game, as a file", () => {
  function shown(game = creatorGame()) {
    const root = rootElement();
    const api = fakeGamesApi(game);
    wordsScreen(root, { game, api, onSaved: vi.fn(), onSessionLost: vi.fn() });
    return { root, api };
  }

  it("exports the words shown, a change not yet saved too, the emptied ones left out", async () => {
    const { root } = shown();
    const inputs = root.querySelectorAll<HTMLInputElement>("#words-list input");
    type(root, "#word-word0", "premier");
    type(root, "#word-word8", "");
    expect(inputs).toHaveLength(9);
    const { text, name } = await download(
      find<HTMLButtonElement>(root, "#words-export"),
    );
    expect(text).toBe(
      ["premier", ...Array.from({ length: 7 }, (_, i) => `mot ${i + 1}`)]
        .map((word) => `${word}\n`)
        .join(""),
    );
    expect(name).toBe("Réunion du lundi - mots.txt");
  });

  it("adds the words of a file that the list lacks, once each, to save with the others", async () => {
    const { root, api } = shown();
    choose(
      root,
      "#words-file",
      new File(["mot 0\nneuf\nmot 3\ndix\nneuf\n"], "plus.txt"),
    );
    await settle();
    const values = [
      ...root.querySelectorAll<HTMLInputElement>("#words-list input"),
    ].map((input) => input.value);
    expect(values.slice(9)).toEqual(["neuf", "dix"]);
    expect(textOf(root, "#words-status")).toBe(
      "2 mots ajoutés depuis « plus.txt », sans ceux déjà dans la liste. Enregistrez pour les garder.",
    );
    expect(textOf(root, "#words-count")).toBe(
      "11 mots ; 8 au moins, 200 au plus.",
    );
    expect(api.updateWords).not.toHaveBeenCalled();
    submit(root, "#words-form");
    await settle();
    const changes = api.updateWords.mock.calls[0]?.[1] ?? [];
    expect(changes.map((change) => change.text)).toEqual(["neuf", "dix"]);
    expect(changes.every((change) => change.id.startsWith("new-"))).toBe(true);
  });

  it("says why a file is refused, and adds nothing", async () => {
    const { root } = shown();
    choose(
      root,
      "#words-file",
      new File([new Uint8Array([0xc3, 0x28])], "image.png"),
    );
    await settle();
    expect(textOf(root, "#words-form [role=alert]")).toBe(
      "Ce fichier n'est pas un texte lisible (UTF-8).",
    );
    expect(root.querySelectorAll("#words-list input")).toHaveLength(9);
  });

  it("only exports the words of a closed game", async () => {
    const { root } = shown(creatorGame({ status: "CLOSED" }));
    expect(root.querySelector("#words-import")).toBeNull();
    expect(root.querySelector("#words-file")).toBeNull();
    const save = find<HTMLButtonElement>(root, "#words-export");
    expect(save.disabled).toBe(false);
    expect((await download(save)).text).toContain("mot 8\n");
  });
});
