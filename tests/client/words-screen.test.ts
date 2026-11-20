// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import type { CreatorGame } from "../../src/shared/api.ts";
import { ApiError } from "../../src/client/http.ts";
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

function shown(game: CreatorGame = creatorGame()) {
  const root = rootElement();
  const api = fakeGamesApi(game);
  const onSaved = vi.fn();
  const onSessionLost = vi.fn();
  wordsScreen(root, { game, api, onSaved, onSessionLost });
  return { root, api, onSaved, onSessionLost };
}

describe("the words of a game", () => {
  it("shows each word in its field, and how many there are (R46)", () => {
    const { root } = shown();
    expect(textOf(root, "h2")).toBe("Les mots");
    expect(root.querySelectorAll("#words-list input")).toHaveLength(9);
    expect(find<HTMLInputElement>(root, "#word-word0").value).toBe("mot 0");
    expect(textOf(root, "#words-count")).toBe(
      "9 mots ; 8 au moins, 200 au plus.",
    );
  });

  it("offers to take away only the words no grid shows", () => {
    const { root } = shown();
    const buttons = root.querySelectorAll("#words-list button");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.getAttribute("aria-label")).toBe("Retirer « mot 8 »");
  });

  it("sends a changed word with its id, then says it is saved (R38)", async () => {
    const { root, api, onSaved } = shown();
    type(root, "#word-word2", "nouveau");
    submit(root, "#words-form");
    await settle();
    expect(api.updateWords).toHaveBeenCalledWith("g1", [
      { id: "word2", text: "nouveau" },
    ]);
    expect(onSaved).toHaveBeenCalledOnce();
    expect(textOf(root, "[role=status]")).toBe("Mots enregistrés.");
  });

  it("adds a word with a new id, and takes one away with an empty text", async () => {
    const { root, api } = shown();
    find<HTMLButtonElement>(root, "#words-list button").click();
    find<HTMLButtonElement>(root, "#words-form > button[type=button]").click();
    const added = [
      ...root.querySelectorAll<HTMLInputElement>("#words-list input"),
    ].at(-1);
    if (added === undefined) throw new Error("no new field");
    added.value = "ajouté";
    added.dispatchEvent(new Event("input", { bubbles: true }));
    submit(root, "#words-form");
    await settle();
    const [, changes] = api.updateWords.mock.calls[0] ?? [];
    expect(changes).toEqual([
      { id: "word8", text: "" },
      {
        id: expect.stringMatching(/^new-/) as unknown as string,
        text: "ajouté",
      },
    ]);
  });

  it.each([
    [
      "a word a grid shows, emptied",
      "#word-word1",
      "",
      "Le mot « mot 1 » est sur une grille : changez-le sans le vider.",
    ],
    [
      "a word of 51 characters",
      "#word-word1",
      "x".repeat(51),
      `Un mot a de 1 à 50 caractères : « ${"x".repeat(51)} ».`,
    ],
  ])("blocks %s", (_, selector, value, reason) => {
    const { root, api } = shown();
    type(root, selector, value);
    submit(root, "#words-form");
    expect(textOf(root, "#words-form [role=alert]")).toBe(reason);
    expect(api.updateWords).not.toHaveBeenCalled();
  });

  it("blocks a list below the words needed (R46)", () => {
    const game = creatorGame({
      words: creatorGame().words.map((word) => ({ ...word, used: false })),
    });
    const { root, api } = shown(game);
    type(root, "#word-word8", "");
    type(root, "#word-word7", "");
    submit(root, "#words-form");
    expect(textOf(root, "#words-form [role=alert]")).toBe(
      "Il faut 8 mots au moins : il y en a 7.",
    );
    expect(api.updateWords).not.toHaveBeenCalled();
  });

  it("says there is nothing to save", () => {
    const { root, api } = shown();
    submit(root, "#words-form");
    expect(textOf(root, "#words-form [role=alert]")).toBe(
      "Aucun changement à enregistrer.",
    );
    expect(api.updateWords).not.toHaveBeenCalled();
  });

  it("stays editable at every step before the closing (R5)", () => {
    for (const status of ["VIEWING", "RESERVING", "PLAYING"] as const) {
      const { root } = shown(creatorGame({ status }));
      expect(find<HTMLInputElement>(root, "#word-word0").disabled).toBe(false);
    }
  });

  it("is read only once the game is closed (R34)", () => {
    const { root } = shown(creatorGame({ status: "CLOSED" }));
    expect(find<HTMLInputElement>(root, "#word-word0").disabled).toBe(true);
    expect(
      find<HTMLButtonElement>(root, "#words-form button[type=submit]").disabled,
    ).toBe(true);
    expect(root.textContent).toContain("La partie est close");
  });

  it("says the refusal of the server, or brings back the login", async () => {
    const { root, api, onSessionLost } = shown();
    api.updateWords.mockRejectedValueOnce(
      new ApiError(400, "The word word1 is used by a grid"),
    );
    type(root, "#word-word2", "autre");
    submit(root, "#words-form");
    await settle();
    expect(textOf(root, "#words-form [role=alert]")).toBe(
      "Ce mot est sur une grille : il ne peut pas être retiré.",
    );
    api.updateWords.mockRejectedValueOnce(new ApiError(401, "Not logged in"));
    submit(root, "#words-form");
    await settle();
    expect(onSessionLost).toHaveBeenCalledOnce();
  });
});
