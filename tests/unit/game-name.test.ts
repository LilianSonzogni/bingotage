import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, vi } from "vitest";
import { createAuthService } from "../../src/server/auth.ts";
import { creatorRoutes } from "../../src/server/creator-routes.ts";
import { gameRoutes } from "../../src/server/game-routes.ts";
import { createGameService } from "../../src/server/game.ts";
import { sqliteGameStore } from "../../src/server/games-store.ts";
import { sqliteLinks } from "../../src/server/links.ts";
import { observed } from "../../src/server/observed.ts";
import { memoryGameStore } from "../../src/server/stores.ts";
import { playerView } from "../../src/server/views.ts";
import type { CreatorGame, GameSummary } from "../../src/shared/api.ts";
import { nameProblem } from "../../src/shared/rules.ts";
import { call, request } from "./http-fakes.ts";

const DAY = 86_400_000;
const SETTINGS = { size: 3, hasFreeCenter: true, gridCount: 2 };
const WORDS = Array.from({ length: 8 }, (_, i) => `word ${i}`);

describe("the name of a game", () => {
  it("has 1 to 60 characters, as typed, without a control character", () => {
    expect(nameProblem("Réunion du lundi")).toBeUndefined();
    expect(nameProblem("<b>gras</b> & co")).toBeUndefined();
    expect(nameProblem("é".repeat(60))).toBeUndefined();
    expect(nameProblem("")).toBe("empty");
    expect(nameProblem("   ")).toBe("empty");
    expect(nameProblem("é".repeat(61))).toBe("long");
    expect(nameProblem("a\u0007b")).toBe("control");
  });

  it("is kept by the game service, and refused when invalid", async () => {
    const games = createGameService();
    const game = await games.createGame(
      "u1",
      SETTINGS,
      WORDS,
      DAY,
      " Réunion ",
    );
    expect((await games.getGame(game.id)).name).toBe(" Réunion ");
    await expect(
      games.createGame("u1", SETTINGS, WORDS, DAY, ""),
    ).rejects.toThrow("A game has a name of 1 to 60 characters");
    await expect(
      games.createGame("u1", SETTINGS, WORDS, DAY, "x".repeat(61)),
    ).rejects.toThrow("A game has a name of 1 to 60 characters");
    await expect(
      games.createGame("u1", SETTINGS, WORDS, DAY, "a\tb"),
    ).rejects.toThrow("A name has no control character");
  });

  it("is changed by its creator alone, at any step, a closed game too", async () => {
    const games = createGameService();
    const game = await games.createGame("u1", SETTINGS, WORDS, DAY, "Avant");
    for (const step of ["RESERVING", "PLAYING", "CLOSED"] as const) {
      await games.advanceStatus("u1", game.id, step);
    }
    await games.renameGame("u1", game.id, "Après");
    expect((await games.getGame(game.id)).name).toBe("Après");
    await expect(games.renameGame("u2", game.id, "Autre")).rejects.toThrow(
      "Only the creator of the game may do this",
    );
    await expect(games.renameGame("u1", game.id, "")).rejects.toThrow(
      "A game has a name",
    );
    expect((await games.getGame(game.id)).name).toBe("Après");
  });

  it("survives a restart, and an older base gets its column", () => {
    const dir = mkdtempSync(join(tmpdir(), "bingo-name-"));
    try {
      const file = join(dir, "bingo.sqlite");
      const old = new DatabaseSync(file);
      old.exec(
        "CREATE TABLE games (id TEXT PRIMARY KEY, creatorId TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'VIEWING', settings JSON NOT NULL, lastActivity INTEGER NOT NULL, inactivityThresholdMs INTEGER NOT NULL)",
      );
      old.exec(
        `INSERT INTO games VALUES ('old', 'u1', 'VIEWING', '${JSON.stringify(SETTINGS)}', 0, ${DAY})`,
      );
      old.close();
      const db = new DatabaseSync(file);
      const store = sqliteGameStore(db);
      expect(store.get("old")).not.toHaveProperty("name");
      const game = {
        ...(store.get("old") ?? {
          id: "",
          creatorId: "",
          status: "VIEWING" as const,
          settings: SETTINGS,
          grids: [],
          words: [],
          lastActivity: 0,
          inactivityThresholdMs: DAY,
        }),
        name: "Nommée",
      };
      store.save(game);
      db.close();
      const again = new DatabaseSync(file);
      expect(sqliteGameStore(again).get("old")?.name).toBe("Nommée");
      expect(sqliteGameStore(again).byCreator("u1")[0]?.name).toBe("Nommée");
      again.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("the name in the routes", () => {
  async function world() {
    const auth = createAuthService();
    const store = memoryGameStore();
    const games = createGameService(store);
    const links = sqliteLinks(new DatabaseSync(":memory:"));
    await auth.register("ana", "a long password");
    const cookie = `session=${(await auth.login("ana", "a long password")).sessionId}`;
    const notify = vi.fn();
    const routes = [
      gameRoutes(auth, observed(games, notify), links, DAY),
      creatorRoutes({
        auth,
        games,
        store,
        links,
        pseudoOf: () => () => undefined,
      }),
    ];
    const ask = async (method: string, url: string, body?: unknown) => {
      for (const route of routes) {
        const answer = await call(route, request(method, url, body, cookie));
        if (answer.handled) return answer.res;
      }
      throw new Error(`${method} ${url} unanswered`);
    };
    return { games, ask, notify };
  }

  it("is given at the creation, shown in the list and on the page of the game, renamed", async () => {
    const { ask, notify } = await world();
    const created = await ask("POST", "/api/games", {
      name: "Réunion",
      settings: SETTINGS,
      words: WORDS,
    });
    expect(created.statusCode).toBe(201);
    const { gameId } = created.json() as { gameId: string };
    expect(
      (await ask("GET", "/api/games")).json() as GameSummary[],
    ).toMatchObject([{ id: gameId, name: "Réunion" }]);
    expect(
      (await ask("PUT", `/api/games/${gameId}/name`, { name: "Atelier" }))
        .statusCode,
    ).toBe(200);
    expect(
      ((await ask("GET", `/api/games/${gameId}`)).json() as CreatorGame).name,
    ).toBe("Atelier");
    expect(notify).toHaveBeenCalledWith(gameId, {
      type: "renamed",
      name: "Atelier",
    });
  });

  it("is required at the creation, and checked: 400", async () => {
    const { ask } = await world();
    for (const body of [
      { settings: SETTINGS, words: WORDS },
      { name: "", settings: SETTINGS, words: WORDS },
      { name: "x".repeat(61), settings: SETTINGS, words: WORDS },
    ]) {
      const res = await ask("POST", "/api/games", body);
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual({
        error: "A game has a name of 1 to 60 characters",
      });
    }
    expect((await ask("GET", "/api/games")).json()).toEqual([]);
  });

  it("is on the page of the players, as typed", async () => {
    const { games } = await world();
    const game = await games.createGame(
      "u1",
      SETTINGS,
      WORDS,
      DAY,
      "<b>Fête</b>",
    );
    expect(playerView(game, { creator: false }, () => undefined).name).toBe(
      "<b>Fête</b>",
    );
  });
});
