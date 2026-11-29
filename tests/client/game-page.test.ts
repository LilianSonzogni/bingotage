// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { creatorPages, gameOf } from "../../src/client/creator-pages.ts";
import { gamePage } from "../../src/client/game-page.ts";
import { ApiError } from "../../src/client/http.ts";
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

const ORIGIN = "https://bingo.example";

describe("the page of a game", () => {
  it("shows its settings, the link of the players, its steps and its words (R47, R52)", async () => {
    const root = rootElement();
    await gamePage(root, {
      gameId: "g1",
      api: fakeGamesApi(),
      origin: ORIGIN,
      onSessionLost: vi.fn(),
    });
    expect(textOf(root, "#game-title")).toBe("Réunion du lundi");
    expect(root.textContent).toContain(
      "2 grilles, case libre au centre : oui.",
    );
    expect(
      find<HTMLAnchorElement>(root, "#share-link").getAttribute("href"),
    ).toBe(`${ORIGIN}/join/token?game=g1`);
    expect(textOf(root, "#share-copy")).toBe("Copier le lien");
    expect(root.querySelector("#steps-list")).not.toBeNull();
    expect(root.querySelector("#words-list")).not.toBeNull();
  });

  it("is drawn again from the server after a step or a word", async () => {
    const root = rootElement();
    const api = fakeGamesApi();
    await gamePage(root, {
      gameId: "g1",
      api,
      origin: ORIGIN,
      onSessionLost: vi.fn(),
    });
    find<HTMLButtonElement>(root, "#steps-next").click();
    await settle();
    type(root, "#word-word0", "changé");
    submit(root, "#words-form");
    await settle();
    expect(api.get).toHaveBeenCalledTimes(3);
  });

  it("gives its extra sections the game (L3)", async () => {
    const root = rootElement();
    const extra = vi.fn((place: HTMLElement) => place.append("suivi"));
    await gamePage(root, {
      gameId: "g1",
      api: fakeGamesApi(),
      origin: ORIGIN,
      onSessionLost: vi.fn(),
      extra,
    });
    expect(extra).toHaveBeenCalledWith(
      expect.anything(),
      creatorGame(),
      expect.any(Function),
    );
    expect(textOf(root, "#game-extra")).toBe("suivi");
  });

  it("says when the game is not the creator's, or brings back the login", async () => {
    const root = rootElement();
    const api = fakeGamesApi();
    const onSessionLost = vi.fn();
    api.get.mockRejectedValueOnce(
      new ApiError(403, "Only the creator of the game may do this"),
    );
    await gamePage(root, { gameId: "g1", api, origin: ORIGIN, onSessionLost });
    expect(textOf(root, "[role=alert]")).toBe(
      "Seul le créateur de la partie peut faire cela.",
    );
    api.get.mockRejectedValueOnce(new ApiError(401, "Not logged in"));
    await gamePage(root, { gameId: "g1", api, origin: ORIGIN, onSessionLost });
    expect(onSessionLost).toHaveBeenCalledOnce();
  });
});

describe("the pages of a creator", () => {
  it("read the game of an address", () => {
    expect(gameOf("/games/abc-1")).toBe("abc-1");
    expect(gameOf("/")).toBeUndefined();
    expect(gameOf("/games/a/b")).toBeUndefined();
  });

  it("show the home at /: the games, then the form of a new one, which opens it", async () => {
    const root = rootElement();
    const api = fakeGamesApi();
    api.list.mockResolvedValueOnce([
      {
        id: "g1",
        name: "Réunion du lundi",
        status: "PLAYING",
        settings: { size: 3, hasFreeCenter: true, gridCount: 2 },
        wordCount: 9,
        reservedCount: 1,
        lastActivity: 0,
      },
    ]);
    const navigate = vi.fn();
    await creatorPages(
      root,
      { api, location: { pathname: "/", origin: ORIGIN }, navigate },
      vi.fn(),
    );
    const card = [...root.querySelectorAll("#games li.card > *")].map(
      (part) => part.textContent,
    );
    expect(card).toEqual([
      "Réunion du lundi",
      "Grilles de 3×3 : 2 grilles, 9 mots",
      "Étape 3 : les joueurs cochent leurs cases",
      "1 sur 2 réservées",
    ]);
    expect(textOf(root, "#games a")).toBe("Réunion du lundi");
    expect(find(root, "#games a").getAttribute("href")).toBe("/games/g1");
    type(root, "#create-name", "Nouvelle");
    type(
      root,
      "#create-words",
      Array.from({ length: 24 }, (_, i) => `m${i}`).join("\n"),
    );
    submit(root, "#create-form");
    await settle();
    expect(navigate).toHaveBeenCalledWith("/games/g1");
  });

  it("say when the creator has no game yet", async () => {
    const root = rootElement();
    await creatorPages(
      root,
      {
        api: fakeGamesApi(),
        location: { pathname: "/", origin: ORIGIN },
        navigate: vi.fn(),
      },
      vi.fn(),
    );
    expect(root.textContent).toContain("Aucune partie pour l'instant");
  });

  it("show the page of a game at /games/:id", async () => {
    const root = rootElement();
    const api = fakeGamesApi();
    await creatorPages(
      root,
      {
        api,
        location: { pathname: "/games/g1", origin: ORIGIN },
        navigate: vi.fn(),
      },
      vi.fn(),
    );
    expect(api.get).toHaveBeenCalledWith("g1");
    expect(textOf(root, "#game-title")).toBe("Réunion du lundi");
  });
});
