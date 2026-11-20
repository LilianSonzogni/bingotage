// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { createScreen } from "../../src/client/create-screen.ts";
import { ApiError } from "../../src/client/http.ts";
import {
  fakeGamesApi,
  find,
  rootElement,
  settle,
  submit,
  textOf,
  type,
} from "./fakes.ts";

const EIGHT = Array.from({ length: 8 }, (_, i) => `mot ${i}`);

function shown() {
  const root = rootElement();
  const api = fakeGamesApi();
  const onCreated = vi.fn();
  const onSessionLost = vi.fn();
  createScreen(root, { api, onCreated, onSessionLost });
  return { root, api, onCreated, onSessionLost };
}

function fill(
  root: HTMLElement,
  size: string,
  grids: string,
  words: string,
  name = "Réunion du lundi",
): void {
  type(root, "#create-name", name);
  type(root, "#create-size", size);
  type(root, "#create-grids", grids);
  type(root, "#create-words", words);
}

describe("the form of a new game", () => {
  it("asks for the size, the free centre, the number of grids and the words, in French", () => {
    const { root } = shown();
    expect(textOf(root, "h2")).toBe("Nouvelle partie");
    expect(textOf(root, "label[for=create-size]")).toBe(
      "Taille de la grille (cases de côté)",
    );
    expect(textOf(root, "label[for=create-free]")).toBe("Case libre au centre");
    expect(textOf(root, "label[for=create-grids]")).toBe("Nombre de grilles");
    expect(textOf(root, "label[for=create-words]")).toBe(
      "Les mots, un par ligne",
    );
    expect(find(root, "#create-size").getAttribute("max")).toBe("14");
    expect(find(root, "#create-grids").getAttribute("max")).toBe("60");
  });

  it("counts the words typed, one per line, against the words needed (R3, R27)", () => {
    const { root } = shown();
    fill(root, "3", "2", "un\n\n\ndeux\ntrois\n");
    expect(textOf(root, "#create-count")).toBe(
      "3 mots ; il en faut 8 au moins.",
    );
    find<HTMLInputElement>(root, "#create-free").checked = false;
    type(root, "#create-words", "un\ndeux");
    expect(textOf(root, "#create-count")).toBe(
      "2 mots ; il en faut 9 au moins.",
    );
  });

  it("creates the game with the settings and the words, then opens it (R2)", async () => {
    const { root, api, onCreated } = shown();
    fill(root, "3", "2", EIGHT.join("\n"));
    submit(root, "#create-form");
    await settle();
    expect(api.create).toHaveBeenCalledWith(
      { size: 3, hasFreeCenter: true, gridCount: 2 },
      EIGHT,
      "Réunion du lundi",
    );
    expect(onCreated).toHaveBeenCalledWith("g1");
  });

  it.each([
    [
      "too few words",
      "3",
      "2",
      EIGHT.slice(1).join("\n"),
      "Il faut 8 mots au moins : il y en a 7.",
    ],
    ["a size of 15", "15", "2", EIGHT.join("\n"), "La taille va de 1 à 14."],
    [
      "61 grids",
      "3",
      "61",
      EIGHT.join("\n"),
      "Le nombre de grilles va de 1 à 60.",
    ],
    [
      "an even size with a free centre",
      "4",
      "2",
      EIGHT.join("\n"),
      "Une case libre au centre demande une taille impaire.",
    ],
    [
      "a word of 51 characters",
      "3",
      "2",
      [...EIGHT, "x".repeat(51)].join("\n"),
      `Un mot a de 1 à 50 caractères : « ${"x".repeat(51)} ».`,
    ],
    [
      "201 words",
      "3",
      "2",
      Array.from({ length: 201 }, (_, i) => `w${i}`).join("\n"),
      "200 mots au plus : il y en a 201.",
    ],
    [
      "a control character",
      "3",
      "2",
      [...EIGHT, "a\u0007b"].join("\n"),
      "Un mot ne peut pas contenir de caractère de contrôle.",
    ],
  ])(
    "blocks %s, with its reason (R4, R37)",
    (_, size, grids, words, reason) => {
      const { root, api } = shown();
      fill(root, size, grids, words);
      submit(root, "#create-form");
      expect(textOf(root, "#create-form [role=alert]")).toBe(reason);
      expect(api.create).not.toHaveBeenCalled();
    },
  );

  it("says the refusal of the server in French", async () => {
    const { root, api } = shown();
    api.create.mockRejectedValueOnce(
      new ApiError(400, "At least 8 words are needed"),
    );
    fill(root, "3", "2", EIGHT.join("\n"));
    submit(root, "#create-form");
    await settle();
    expect(textOf(root, "#create-form [role=alert]")).toBe(
      "Il faut 8 mots au moins.",
    );
  });

  it("brings back the login when the session is lost (R32)", async () => {
    const { root, api, onSessionLost, onCreated } = shown();
    api.create.mockRejectedValueOnce(new ApiError(401, "Not logged in"));
    fill(root, "3", "2", EIGHT.join("\n"));
    submit(root, "#create-form");
    await settle();
    expect(onSessionLost).toHaveBeenCalledOnce();
    expect(onCreated).not.toHaveBeenCalled();
  });
});
