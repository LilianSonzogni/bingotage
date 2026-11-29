// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import type { PlayerGame } from "../../src/shared/api.ts";
import { ApiError } from "../../src/client/http.ts";
import { joinScreen } from "../../src/client/join-screen.ts";
import { linkedGame, playerApp } from "../../src/client/player-app.ts";
import {
  fakeLive,
  find,
  playerGame,
  rootElement,
  settle,
  submit,
  textOf,
  type,
} from "./fakes.ts";

function api(first: PlayerGame) {
  let game = first;
  return {
    get: vi.fn(async () => game),
    join: vi.fn(async (_gameId: string, pseudo: string) => {
      game = { ...game, me: { pseudo } };
    }),
    set: (next: PlayerGame) => {
      game = next;
    },
  };
}

describe("the screen to join a game (R6, R42)", () => {
  function shown() {
    const root = rootElement();
    const join = vi.fn(async () => undefined);
    const onJoined = vi.fn();
    joinScreen(root, { gameId: "g1", api: { join }, onJoined });
    return { root, join, onJoined };
  }

  it("asks a pseudonym of 30 characters at most, and nothing else", () => {
    const { root } = shown();
    expect(textOf(root, "h2")).toBe("Rejoindre la partie");
    expect(find(root, "#join-pseudo").getAttribute("maxlength")).toBe("30");
    expect(root.querySelectorAll("input")).toHaveLength(1);
  });

  it("joins with an accented pseudonym", async () => {
    const { root, join, onJoined } = shown();
    type(root, "#join-pseudo", "Zoé l’Été");
    submit(root, "#join-form");
    await settle();
    expect(join).toHaveBeenCalledWith("g1", "Zoé l’Été");
    expect(onJoined).toHaveBeenCalledWith("Zoé l’Été");
  });

  it.each([
    ["", "Choisissez un pseudo."],
    [
      "moi@ici",
      "Un pseudo n'a que des lettres, des chiffres, des espaces et - _ . '.",
    ],
  ])("refuses %j before sending", (pseudo, reason) => {
    const { root, join } = shown();
    type(root, "#join-pseudo", pseudo);
    submit(root, "#join-form");
    expect(textOf(root, "#join-form [role=alert]")).toBe(reason);
    expect(join).not.toHaveBeenCalled();
  });

  it("says the refusal of the server", async () => {
    const { root, join } = shown();
    join.mockRejectedValueOnce(new ApiError(400, "The game is closed"));
    type(root, "#join-pseudo", "Zoé");
    submit(root, "#join-form");
    await settle();
    expect(textOf(root, "#join-form [role=alert]")).toBe(
      "La partie est close.",
    );
  });
});

describe("the page of the link of a game", () => {
  it("reads its game from the link", () => {
    expect(linkedGame("?game=0b7c-41")).toBe("0b7c-41");
    expect(linkedGame("")).toBe("");
  });

  it("asks a pseudonym first, then connects again with the cookie of the player", async () => {
    const root = rootElement();
    const server = api(playerGame({ me: {} }));
    const live = fakeLive();
    await playerApp(root, { gameId: "g1", api: server, connect: live.connect });
    expect(root.querySelector("#join-form")).not.toBeNull();
    expect(live.connect).toHaveBeenCalledTimes(1);
    type(root, "#join-pseudo", "Zoé");
    submit(root, "#join-form");
    await settle();
    expect(live.connect).toHaveBeenCalledTimes(2);
    expect(textOf(root, "#join")).toBe("Vous jouez sous le pseudo « Zoé ».");
  });

  it("follows the deltas of the WebSocket: a reservation of its own, a step, a mark", async () => {
    const root = rootElement();
    const live = fakeLive();
    await playerApp(root, {
      gameId: "g1",
      api: api(playerGame()),
      connect: live.connect,
    });
    find<HTMLButtonElement>(
      root,
      '.grid-numbers button[data-grid="a"]',
    ).click();
    find<HTMLButtonElement>(root, "#selected-grid .reserve").click();
    expect(live.sent).toEqual([{ type: "reserve", gridId: "a" }]);
    live.server.send({
      type: "reserved",
      gridId: "a",
      pseudo: "Zoé",
      mine: true,
    });
    expect(textOf(root, "#my-grid-title")).toBe("Votre grille — Grille 1");
    live.server.send({ type: "status", status: "PLAYING" });
    expect(textOf(root, "#live-status")).toBe(
      "Étape 3 : les joueurs cochent leurs cases",
    );
    find<HTMLButtonElement>(root, '#my-grid button[data-index="3"]').click();
    live.server.send({ type: "marked", gridId: "a", index: 3, marked: true });
    expect(
      find(root, '#my-grid button[data-index="3"]').getAttribute(
        "aria-pressed",
      ),
    ).toBe("true");
    live.server.send({
      type: "words",
      words: [{ id: "word3", text: "changé" }],
    });
    expect(textOf(root, '#my-grid button[data-index="3"]')).toBe("changé");
  });

  it("says a refusal of the WebSocket, a lost connection, and reads the game again when back", async () => {
    const root = rootElement();
    const live = fakeLive();
    const server = api(playerGame());
    await playerApp(root, { gameId: "g1", api: server, connect: live.connect });
    live.server.send({ type: "error", reason: "The grid is reserved" });
    expect(textOf(root, ".error")).toBe(
      "Cette grille vient d'être prise : choisissez-en une autre.",
    );
    live.server.close();
    expect(textOf(root, "#live-status")).toBe(
      "Connexion perdue : reconnexion…",
    );
    server.set(playerGame({ status: "CLOSED" }));
    live.server.open();
    await settle();
    expect(textOf(root, "#live-status")).toBe("Partie close");
  });

  it("gives the creator a way back to the follow-up (R39)", async () => {
    const root = rootElement();
    await playerApp(root, {
      gameId: "g1",
      api: api(playerGame({ creator: true })),
      connect: fakeLive().connect,
    });
    expect(find(root, "a[href='/games/g1']").textContent).toBe(
      "Retour au suivi de la partie",
    );
  });

  it("says a game that does not exist", async () => {
    const root = rootElement();
    const server = api(playerGame());
    server.get.mockRejectedValueOnce(new ApiError(404, "No such game"));
    await playerApp(root, {
      gameId: "none",
      api: server,
      connect: fakeLive().connect,
    });
    expect(textOf(root, "[role=alert]")).toBe("Cette partie n'existe pas.");
  });
});
