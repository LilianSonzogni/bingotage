import { describe, expect, it, vi } from "vitest";
import { accountRoutes } from "../../src/server/account-routes.ts";
import { createAuthService } from "../../src/server/auth.ts";
import { createGameService } from "../../src/server/game.ts";
import {
  memoryAccountStore,
  memoryGameStore,
} from "../../src/server/stores.ts";
import { call, request } from "./http-fakes.ts";

const SETTINGS = { size: 3, hasFreeCenter: true, gridCount: 2 };
const WORDS = Array.from({ length: 8 }, (_, i) => `word ${i}`);
const PASSWORD = "a long password";

async function world() {
  const accounts = memoryAccountStore();
  const auth = createAuthService(accounts);
  const store = memoryGameStore();
  const games = createGameService(store);
  const forget = vi.fn();
  const route = accountRoutes({ auth, accounts, store, forget });
  const ana = await auth.register("ana", PASSWORD);
  const bob = await auth.register("bob", PASSWORD);
  const anaSession = (await auth.login("ana", PASSWORD)).sessionId;
  const bobCookie = `session=${(await auth.login("bob", PASSWORD)).sessionId}`;
  const anaGames = [
    await games.createGame(ana.id, SETTINGS, WORDS, 1000),
    await games.createGame(ana.id, SETTINGS, WORDS, 1000),
  ];
  const bobGame = await games.createGame(bob.id, SETTINGS, WORDS, 1000);
  return {
    accounts,
    auth,
    store,
    forget,
    route,
    ana,
    anaSession,
    bobCookie,
    anaGames,
    bobGame,
  };
}

describe("DELETE /api/games/:id (R35)", () => {
  it("deletes the game of its creator at once, with what else it has: 204", async () => {
    const { route, store, forget, anaSession, anaGames } = await world();
    const gameId = anaGames[0]?.id ?? "";
    const { res } = await call(
      route,
      request(
        "DELETE",
        `/api/games/${gameId}`,
        undefined,
        `session=${anaSession}`,
      ),
    );
    expect(res.statusCode).toBe(204);
    expect(store.get(gameId)).toBeUndefined();
    expect(forget).toHaveBeenCalledWith(gameId);
  });

  it("refuses the game of another creator (403), no game (404), no session (401)", async () => {
    const { route, store, bobCookie, anaGames } = await world();
    const gameId = anaGames[0]?.id ?? "";
    expect(
      (
        await call(
          route,
          request("DELETE", `/api/games/${gameId}`, undefined, bobCookie),
        )
      ).res.statusCode,
    ).toBe(403);
    expect(
      (
        await call(
          route,
          request("DELETE", "/api/games/none", undefined, bobCookie),
        )
      ).res.statusCode,
    ).toBe(404);
    expect(
      (await call(route, request("DELETE", `/api/games/${gameId}`))).res
        .statusCode,
    ).toBe(401);
    expect(store.get(gameId)).toBeDefined();
  });
});

describe("DELETE /api/user/current (R22)", () => {
  it("deletes the account and all its games at once, ends its session, clears its cookie", async () => {
    const {
      route,
      accounts,
      auth,
      store,
      forget,
      ana,
      anaSession,
      anaGames,
      bobGame,
    } = await world();
    const req = request(
      "DELETE",
      "/api/user/current",
      { password: PASSWORD },
      `session=${anaSession}`,
    );
    const { res } = await call(route, req);
    expect(res.statusCode).toBe(204);
    expect(res.headers["set-cookie"]).toMatch(/^session=; .*Max-Age=0$/);
    expect(accounts.byId(ana.id)).toBeUndefined();
    expect(store.byCreator(ana.id)).toEqual([]);
    expect(forget.mock.calls.map(([gameId]) => gameId).sort()).toEqual(
      anaGames.map((game) => game.id).sort(),
    );
    await expect(auth.verifySession(anaSession)).resolves.toBeNull();
    await expect(auth.login("ana", PASSWORD)).rejects.toThrow(
      "Invalid credentials",
    );
    expect(store.get(bobGame.id)).toBeDefined();
  });

  it("asks the password again: without it, or a wrong one, nothing is deleted (403)", async () => {
    const { route, accounts, store, ana, anaSession } = await world();
    for (const body of [{}, { password: "wrong password" }]) {
      const { res } = await call(
        route,
        request("DELETE", "/api/user/current", body, `session=${anaSession}`),
      );
      expect(res.statusCode).toBe(403);
    }
    expect(accounts.byId(ana.id)).toBeDefined();
    expect(store.byCreator(ana.id)).toHaveLength(2);
  });

  it("answers 401 without a session, and leaves the other requests", async () => {
    const { route } = await world();
    expect(
      (
        await call(
          route,
          request("DELETE", "/api/user/current", { password: PASSWORD }),
        )
      ).res.statusCode,
    ).toBe(401);
    for (const [method, url] of [
      ["GET", "/api/user/current"],
      ["DELETE", "/api/games/a/words"],
      ["DELETE", "/"],
    ] as const) {
      expect((await call(route, request(method, url))).handled).toBe(false);
    }
  });
});
