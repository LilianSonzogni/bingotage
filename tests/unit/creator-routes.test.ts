import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { createAuthService } from "../../src/server/auth.ts";
import { creatorRoutes } from "../../src/server/creator-routes.ts";
import { createGameService } from "../../src/server/game.ts";
import { sqliteLinks } from "../../src/server/links.ts";
import { memoryGameStore } from "../../src/server/stores.ts";
import type { CreatorGame, GameSummary } from "../../src/shared/api.ts";
import { call, request } from "./http-fakes.ts";

const DAY = 86_400_000;
const SETTINGS = { size: 3, hasFreeCenter: true, gridCount: 2 };
const WORDS = Array.from({ length: 9 }, (_, i) => `word ${i}`);

async function world() {
  const auth = createAuthService();
  const store = memoryGameStore();
  const games = createGameService(store);
  const links = sqliteLinks(new DatabaseSync(":memory:"));
  const route = creatorRoutes({
    auth,
    games,
    store,
    links,
    pseudoOf: () => (playerId) => (playerId === "p1" ? "Zoé" : undefined),
  });
  const ana = await auth.register("ana", "a long password");
  await auth.register("bob", "a long password");
  const anaCookie = `session=${(await auth.login("ana", "a long password")).sessionId}`;
  const bobCookie = `session=${(await auth.login("bob", "a long password")).sessionId}`;
  return { games, store, links, route, ana, anaCookie, bobCookie };
}

describe("GET /api/games", () => {
  it("lists the games of the creator alone, the latest first", async () => {
    const { games, route, ana, anaCookie, bobCookie } = await world();
    const first = await games.createGame(ana.id, SETTINGS, WORDS, DAY);
    // Two games of the same millisecond would have no order.
    await new Promise((done) => setTimeout(done, 5));
    const second = await games.createGame(
      ana.id,
      { ...SETTINGS, gridCount: 3 },
      WORDS,
      DAY,
    );
    await games.reserveGrid(second.id, "p1");
    const { res } = await call(
      route,
      request("GET", "/api/games", undefined, anaCookie),
    );
    expect(res.statusCode).toBe(200);
    const list = res.json() as GameSummary[];
    expect(list.map((game) => game.id)).toEqual([second.id, first.id]);
    expect(list[0]).toMatchObject({
      status: "VIEWING",
      wordCount: 9,
      reservedCount: 1,
      settings: { gridCount: 3 },
    });
    const other = await call(
      route,
      request("GET", "/api/games", undefined, bobCookie),
    );
    expect(other.res.json()).toEqual([]);
  });

  it("closes the games past their inactivity threshold before listing them (R15)", async () => {
    const { games, route, ana, anaCookie } = await world();
    const game = await games.createGame(ana.id, SETTINGS, WORDS, 1);
    await new Promise((done) => setTimeout(done, 5));
    const { res } = await call(
      route,
      request("GET", "/api/games", undefined, anaCookie),
    );
    expect((res.json() as GameSummary[])[0]).toMatchObject({
      id: game.id,
      status: "CLOSED",
    });
  });
});

describe("GET /api/games/:id", () => {
  it("shows the whole game to its creator: words, grids with their marks and pseudonyms, link", async () => {
    const { games, links, route, ana, anaCookie } = await world();
    const game = await games.createGame(ana.id, SETTINGS, WORDS, DAY);
    const reserved = await games.reserveGrid(game.id, "p1");
    const { res } = await call(
      route,
      request("GET", `/api/games/${game.id}`, undefined, anaCookie),
    );
    expect(res.statusCode).toBe(200);
    const view = res.json() as CreatorGame;
    expect(view).toMatchObject({
      id: game.id,
      status: "VIEWING",
      settings: SETTINGS,
    });
    expect(view.joinUrl).toBe(links.generateSessionUrl(game.id));
    expect(view.words).toHaveLength(9);
    expect(view.words.filter((word) => word.used)).toHaveLength(
      new Set(view.grids.flatMap((g) => g.cells.filter((c) => c !== ""))).size,
    );
    expect(view.grids.find((grid) => grid.id === reserved)?.pseudo).toBe("Zoé");
    expect(view.grids[0]?.cells[4]).toBe("");
  });

  it("answers 403 for the game of another creator, 404 for no game, 401 without a session (R11, R50)", async () => {
    const { games, route, ana, bobCookie, anaCookie } = await world();
    const game = await games.createGame(ana.id, SETTINGS, WORDS, DAY);
    expect(
      (
        await call(
          route,
          request("GET", `/api/games/${game.id}`, undefined, bobCookie),
        )
      ).res.statusCode,
    ).toBe(403);
    expect(
      (
        await call(
          route,
          request("GET", "/api/games/none", undefined, anaCookie),
        )
      ).res.statusCode,
    ).toBe(404);
    expect(
      (await call(route, request("GET", `/api/games/${game.id}`))).res
        .statusCode,
    ).toBe(401);
  });

  it("leaves the other requests to another route", async () => {
    const { route, anaCookie } = await world();
    for (const [method, url] of [
      ["POST", "/api/games"],
      ["GET", "/api/games/g1/words"],
      ["GET", "/"],
    ] as const) {
      const { handled, res } = await call(
        route,
        request(method, url, undefined, anaCookie),
      );
      expect(handled).toBe(false);
      expect(res.ended).toBe(false);
    }
  });
});
