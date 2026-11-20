import { describe, expect, it } from "vitest";
import { authRoutes } from "../../src/server/auth-routes.ts";
import { createAuthService } from "../../src/server/auth.ts";
import { gameRoutes } from "../../src/server/game-routes.ts";
import { createGameService } from "../../src/server/game.ts";
import { createSessionService } from "../../src/server/session.ts";
import { memoryGameStore } from "../../src/server/stores.ts";
import { call, request } from "./http-fakes.ts";

// What the tests of d047320 leave to the services, on the real ones: a refused request changes
// nothing (R50), each login makes a new session (constraint: regenerated after a login, R32).

const SETTINGS = { size: 3, hasFreeCenter: true, gridCount: 2 };
const WORDS = Array.from({ length: 8 }, (_, i) => `word ${i}`);

describe("the routes on the real services", () => {
  it("change nothing for another creator: 403, the words and the step as they were (R50)", async () => {
    const auth = createAuthService();
    const store = memoryGameStore();
    const games = createGameService(store);
    const route = gameRoutes(auth, games, createSessionService(), 86_400_000);
    const ana = await auth.register("ana", "a long password");
    await auth.register("bob", "a long password");
    const bob = `session=${(await auth.login("bob", "a long password")).sessionId}`;
    const game = await games.createGame(ana.id, SETTINGS, WORDS, 86_400_000);
    const before = store.get(game.id);
    const words = await call(
      route,
      request(
        "PUT",
        `/api/games/${game.id}/words`,
        { updates: [{ id: "word0", text: "pris" }] },
        bob,
      ),
    );
    const step = await call(
      route,
      request(
        "POST",
        `/api/games/${game.id}/step`,
        { status: "RESERVING" },
        bob,
      ),
    );
    expect([words.res.statusCode, step.res.statusCode]).toEqual([403, 403]);
    expect(store.get(game.id)).toEqual(before);
  });

  it("give a new session at each login, the one before still its own (R32)", async () => {
    const auth = createAuthService();
    await auth.register("ana", "a long password");
    const login = () =>
      call(
        authRoutes(auth),
        request("POST", "/api/auth/login", {
          identifier: "ana",
          password: "a long password",
        }),
      );
    const first = (await login()).res.headers["set-cookie"];
    const second = (await login()).res.headers["set-cookie"];
    expect(first).toMatch(/^session=[0-9a-f]{64};/);
    expect(second).not.toBe(first);
  });
});
