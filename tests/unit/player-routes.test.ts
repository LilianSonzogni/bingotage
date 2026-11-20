import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, vi } from "vitest";
import { createAuthService } from "../../src/server/auth.ts";
import { createGameService } from "../../src/server/game.ts";
import { observed, sweep } from "../../src/server/observed.ts";
import { createPlay } from "../../src/server/play.ts";
import { playerRoutes } from "../../src/server/player-routes.ts";
import { playerIdOf, sqlitePlayers } from "../../src/server/players.ts";
import { memoryGameStore } from "../../src/server/stores.ts";
import type { PlayerGame } from "../../src/shared/api.ts";
import { call, request } from "./http-fakes.ts";

const SETTINGS = { size: 3, hasFreeCenter: true, gridCount: 2 };
const WORDS = Array.from({ length: 8 }, (_, i) => `word ${i}`);

async function world(threshold = 86_400_000) {
  const auth = createAuthService();
  const store = memoryGameStore();
  const games = createGameService(store);
  const players = sqlitePlayers(new DatabaseSync(":memory:"));
  const play = createPlay({ games, store, players });
  const route = playerRoutes({ auth, games, store, players, play });
  const ana = await auth.register("ana", "a long password");
  const session = `session=${(await auth.login("ana", "a long password")).sessionId}`;
  const game = await games.createGame(ana.id, SETTINGS, WORDS, threshold);
  return { games, store, players, play, route, session, gameId: game.id };
}

describe("POST /api/play/:id/join", () => {
  it("joins with the pseudonym and sets the HttpOnly cookie of the player", async () => {
    const { route, players, gameId } = await world();
    const { res } = await call(
      route,
      request("POST", `/api/play/${gameId}/join`, { pseudo: "Zoé" }),
    );
    expect(res.statusCode).toBe(201);
    const cookie = res.headers["set-cookie"] ?? "";
    expect(cookie).toMatch(
      /^player=[0-9a-f]{64}; HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=31536000$/,
    );
    const token = /^player=([0-9a-f]+);/.exec(cookie)?.[1] ?? "";
    expect(players.pseudo(gameId, playerIdOf(token))).toBe("Zoé");
  });

  it("keeps the cookie the browser has, and refuses to join twice: 409", async () => {
    const { route, gameId } = await world();
    const first = await call(
      route,
      request(
        "POST",
        `/api/play/${gameId}/join`,
        { pseudo: "Zoé" },
        "player=abc",
      ),
    );
    expect(first.res.headers["set-cookie"]).toBeUndefined();
    const again = await call(
      route,
      request(
        "POST",
        `/api/play/${gameId}/join`,
        { pseudo: "Zoé" },
        "player=abc",
      ),
    );
    expect(again.res.statusCode).toBe(409);
  });

  it("answers 400 for a pseudonym refused or missing, 404 for no game", async () => {
    const { route, gameId } = await world();
    const bad = await call(
      route,
      request("POST", `/api/play/${gameId}/join`, { pseudo: "a@b" }),
    );
    expect(bad.res.statusCode).toBe(400);
    expect(bad.res.json()).toEqual({ error: "Invalid pseudonym: characters" });
    expect(
      (await call(route, request("POST", `/api/play/${gameId}/join`, {}))).res
        .statusCode,
    ).toBe(400);
    expect(
      (
        await call(
          route,
          request("POST", "/api/play/none/join", { pseudo: "Zoé" }),
        )
      ).res.statusCode,
    ).toBe(404);
  });
});

describe("GET /api/play/:id", () => {
  it("shows every grid with its words and pseudonym, the marks of the viewer's grid only (R7, R19)", async () => {
    const { route, play, games, store, gameId } = await world();
    const [first, second] = (store.get(gameId)?.grids ?? []).map(
      (grid) => grid.id,
    );
    await play.join(gameId, playerIdOf("zoe"), "Zoé");
    const creatorId = store.get(gameId)?.creatorId ?? "";
    await games.advanceStatus(creatorId, gameId, "RESERVING");
    await play.reserve(gameId, playerIdOf("zoe"), first ?? "");
    await games.advanceStatus(creatorId, gameId, "PLAYING");
    await play.mark(gameId, playerIdOf("zoe"), first ?? "", 0);
    const seen = async (cookie?: string) =>
      (
        await call(
          route,
          request("GET", `/api/play/${gameId}`, undefined, cookie),
        )
      ).res.json() as PlayerGame;

    const zoe = await seen("player=zoe");
    expect(zoe.me).toEqual({ pseudo: "Zoé", gridId: first });
    expect(zoe.grids[0]).toMatchObject({
      id: first,
      pseudo: "Zoé",
      marked: [0],
    });
    expect(zoe.words).toHaveLength(8);
    expect(zoe.creator).toBe(false);

    const visitor = await seen();
    expect(visitor.me).toEqual({});
    expect(visitor.grids[0]).toMatchObject({ pseudo: "Zoé", marked: [] });
    expect(visitor.grids[1]?.id).toBe(second);
  });

  it("shows every mark to the creator, who may play too (R7, R10)", async () => {
    const { route, session, gameId } = await world();
    const { res } = await call(
      route,
      request("GET", `/api/play/${gameId}`, undefined, session),
    );
    expect((res.json() as PlayerGame).creator).toBe(true);
  });

  it("answers 404 for no game, and leaves the other requests", async () => {
    const { route } = await world();
    expect(
      (await call(route, request("GET", "/api/play/none"))).res.statusCode,
    ).toBe(404);
    expect((await call(route, request("POST", "/api/play/g1"))).handled).toBe(
      false,
    );
    expect(
      (await call(route, request("GET", "/api/play/g1/join"))).handled,
    ).toBe(false);
  });
});

describe("the pages of a game hear of its changes", () => {
  it("the new words, in parts, and the new step (R20, R38)", async () => {
    const { games, store, gameId } = await world();
    const notify = vi.fn();
    const watched = observed(games, notify);
    const creatorId = store.get(gameId)?.creatorId ?? "";
    await watched.updateWords(creatorId, gameId, [{ id: "word1", text: "un" }]);
    await watched.advanceStatus(creatorId, gameId, "RESERVING");
    expect(notify.mock.calls).toEqual([
      [gameId, { type: "words", words: [{ id: "word1", text: "un" }] }],
      [gameId, { type: "status", status: "RESERVING" }],
    ]);
  });

  it("the closing of a game idle too long, once (R15)", async () => {
    const { games, store, gameId } = await world(1);
    const notify = vi.fn();
    await new Promise((done) => setTimeout(done, 5));
    await sweep([gameId, "none"], games, store, notify);
    await sweep([gameId], games, store, notify);
    expect(notify.mock.calls).toEqual([
      [gameId, { type: "status", status: "CLOSED" }],
    ]);
  });
});
