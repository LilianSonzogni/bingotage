// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { createScreen } from "../../src/client/create-screen.ts";
import { gamePage } from "../../src/client/game-page.ts";
import { ApiError } from "../../src/client/http.ts";
import { nameScreen } from "../../src/client/name-screen.ts";
import { playerApp } from "../../src/client/player-app.ts";
import {
  creatorGame,
  fakeGamesApi,
  fakeLive,
  find,
  playerGame,
  rootElement,
  settle,
  submit,
  textOf,
  type,
} from "./fakes.ts";

const EIGHT = Array.from({ length: 8 }, (_, i) => `mot ${i}`);

describe("the name at the creation of a game", () => {
  function shown() {
    const root = rootElement();
    const api = fakeGamesApi();
    createScreen(root, { api, onCreated: vi.fn(), onSessionLost: vi.fn() });
    type(root, "#create-size", "3");
    type(root, "#create-grids", "2");
    type(root, "#create-words", EIGHT.join("\n"));
    return { root, api };
  }

  it("comes first, labelled, 60 characters at most", () => {
    const { root } = shown();
    expect(root.querySelector("#create-form input")?.id).toBe("create-name");
    expect(textOf(root, "label[for=create-name]")).toBe("Nom de la partie");
    expect(find(root, "#create-name").getAttribute("maxlength")).toBe("60");
  });

  it.each([
    ["", "Donnez un nom à la partie."],
    ["  ", "Donnez un nom à la partie."],
    ["x".repeat(61), "Un nom de partie a 60 caractères au plus."],
    [
      "a\u0007b",
      "Un nom de partie ne peut pas contenir de caractère de contrôle.",
    ],
  ])("is required and checked: %j", (name, reason) => {
    const { root, api } = shown();
    type(root, "#create-name", name);
    submit(root, "#create-form");
    expect(textOf(root, "#create-form [role=alert]")).toBe(reason);
    expect(api.create).not.toHaveBeenCalled();
  });
});

describe("the renaming of a game", () => {
  function shown() {
    const root = rootElement();
    const api = fakeGamesApi();
    const onSaved = vi.fn();
    const onSessionLost = vi.fn();
    nameScreen(root, {
      game: { id: "g1", name: "Avant" },
      api,
      onSaved,
      onSessionLost,
    });
    return { root, api, onSaved, onSessionLost };
  }

  it("shows the name in its field and saves the new one", async () => {
    const { root, api, onSaved } = shown();
    expect(find<HTMLInputElement>(root, "#game-name").value).toBe("Avant");
    type(root, "#game-name", "Après");
    submit(root, "#name-form");
    await settle();
    expect(api.rename).toHaveBeenCalledWith("g1", "Après");
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it("refuses an empty name, says a refusal of the server, or brings back the login", async () => {
    const { root, api, onSessionLost } = shown();
    type(root, "#game-name", "");
    submit(root, "#name-form");
    expect(textOf(root, "#name-form [role=alert]")).toBe(
      "Donnez un nom à la partie.",
    );
    expect(api.rename).not.toHaveBeenCalled();
    type(root, "#game-name", "Autre");
    api.rename.mockRejectedValueOnce(
      new ApiError(403, "Only the creator of the game may do this"),
    );
    submit(root, "#name-form");
    await settle();
    expect(textOf(root, "#name-form [role=alert]")).toBe(
      "Seul le créateur de la partie peut faire cela.",
    );
    api.rename.mockRejectedValueOnce(new ApiError(401, "Not logged in"));
    submit(root, "#name-form");
    await settle();
    expect(onSessionLost).toHaveBeenCalledOnce();
  });
});

describe("the name on the pages", () => {
  it("titles the page of the game for its creator, as text", async () => {
    const root = rootElement();
    const api = fakeGamesApi(creatorGame({ name: "<i>Fête</i>" }));
    await gamePage(root, {
      gameId: "g1",
      api,
      origin: "https://bingo.example",
      onSessionLost: vi.fn(),
    });
    expect(textOf(root, "#game-title")).toBe("<i>Fête</i>");
    expect(root.querySelector("#game-title i")).toBeNull();
    expect(textOf(root, "#game-shape")).toContain("Partie de 3×3");
  });

  it("heads the page of the players, and follows a renaming", async () => {
    const root = rootElement();
    const live = fakeLive();
    const api = { get: vi.fn(async () => playerGame()), join: vi.fn() };
    await playerApp(root, { gameId: "g1", api, connect: live.connect });
    expect(root.firstElementChild?.id).toBe("game-name");
    expect(textOf(root, "#game-name")).toBe("Réunion du lundi");
    live.server.send({ type: "renamed", name: "Atelier" });
    expect(textOf(root, "#game-name")).toBe("Atelier");
  });
});
