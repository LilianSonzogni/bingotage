import { describe, expect, it, vi } from "vitest";
import type { AuthService } from "../../src/server/auth.ts";
import type { Game, GameService } from "../../src/server/game.ts";
import { gameRoutes } from "../../src/server/game-routes.ts";
import type { SessionService } from "../../src/server/session.ts";
import { call, request } from "./http-fakes.ts";

const DAY = 86_400_000;
const SETTINGS = { size: 3, hasFreeCenter: true, gridCount: 2 };
const WORDS = Array.from({ length: 8 }, (_, i) => `word ${i}`);
const UPDATES = [{ id: "word0", text: "hello" }];
const NOT_CREATOR = "Only the creator of the game may do this";
const GAME: Game = {
  id: "g1",
  status: "VIEWING",
  settings: SETTINGS,
  grids: [],
  words: [],
  lastActivity: new Date(0),
  inactivityThresholdMs: DAY,
};

/** The services of the routes; `refusal`, the error the game service rejects with. */
function services(refusal?: string) {
  const answer = async (): Promise<void> => {
    if (refusal !== undefined) throw new Error(refusal);
  };
  const auth = {
    register: vi.fn(),
    login: vi.fn(),
    verifySession: vi.fn(async (sessionId: string) =>
      sessionId === "s1" ? { id: "u1", identifier: "ana" } : null,
    ),
  } satisfies AuthService;
  const games = {
    createGame: vi.fn(async () => GAME),
    updateWords: vi.fn(answer),
    reserveGrid: vi.fn(),
    advanceStatus: vi.fn(answer),
    renameGame: vi.fn(answer),
    checkInactivity: vi.fn(),
    getGame: vi.fn(),
    parseWords: vi.fn(),
  } satisfies GameService;
  const sessions = {
    generateSessionUrl: vi.fn((gameId: string) => `/join/t?game=${gameId}`),
  } satisfies SessionService;
  return {
    auth,
    games,
    sessions,
    route: gameRoutes(auth, games, sessions, DAY),
  };
}

describe("without the session of a creator", () => {
  it.each([
    [
      "POST",
      "/api/games",
      { name: "N", settings: SETTINGS, words: WORDS },
      undefined,
    ],
    ["PUT", "/api/games/g1/name", { name: "N" }, undefined],
    ["PUT", "/api/games/g1/words", { updates: UPDATES }, undefined],
    ["POST", "/api/games/g1/step", { status: "RESERVING" }, "session=other"],
  ])(
    "%s %s answers 401 and changes nothing",
    async (method, url, body, cookie) => {
      const { games, route } = services();
      const { handled, res } = await call(
        route,
        request(method, url, body, cookie),
      );
      expect(handled).toBe(true);
      expect(res.statusCode).toBe(401);
      expect(games.createGame).not.toHaveBeenCalled();
      expect(games.updateWords).not.toHaveBeenCalled();
      expect(games.advanceStatus).not.toHaveBeenCalled();
    },
  );
});

describe("POST /api/games", () => {
  it("creates the game with the threshold of the instance: 201, its id and URL", async () => {
    const { games, sessions, route } = services();
    const body = { name: "Réunion", settings: SETTINGS, words: WORDS };
    const req = request("POST", "/api/games", body, "session=s1");
    const { res } = await call(route, req);
    expect(res.statusCode).toBe(201);
    expect(games.createGame).toHaveBeenCalledWith(
      "u1",
      SETTINGS,
      WORDS,
      DAY,
      "Réunion",
    );
    expect(sessions.generateSessionUrl).toHaveBeenCalledWith("g1");
    expect(res.json()).toEqual({ gameId: "g1", sessionUrl: "/join/t?game=g1" });
  });

  it.each([
    [
      "more than 200 words",
      { name: "N", settings: SETTINGS, words: Array(201).fill("w") },
    ],
    ["no settings", { name: "N", words: WORDS }],
    [
      "words that are not text",
      { name: "N", settings: SETTINGS, words: [1, 2] },
    ],
    ["no name", { settings: SETTINGS, words: WORDS }],
  ])("answers 400 for %s, the game not created", async (_, body) => {
    const { games, route } = services();
    const req = request("POST", "/api/games", body, "session=s1");
    const { res } = await call(route, req);
    expect(res.statusCode).toBe(400);
    expect(games.createGame).not.toHaveBeenCalled();
  });
});

describe("PUT /api/games/:id/words", () => {
  it("passes the updates of the creator to the service: 200", async () => {
    const { games, route } = services();
    const req = request(
      "PUT",
      "/api/games/g1/words",
      { updates: UPDATES },
      "session=s1",
    );
    const { res } = await call(route, req);
    expect(res.statusCode).toBe(200);
    expect(games.updateWords).toHaveBeenCalledWith("u1", "g1", UPDATES);
  });

  it("answers 400 for an update without text", async () => {
    const { games, route } = services();
    const body = { updates: [{ id: "word0" }] };
    const req = request("PUT", "/api/games/g1/words", body, "session=s1");
    const { res } = await call(route, req);
    expect(res.statusCode).toBe(400);
    expect(games.updateWords).not.toHaveBeenCalled();
  });
});

describe("POST /api/games/:id/step", () => {
  it("advances the step of the game: 200", async () => {
    const { games, route } = services();
    const req = request(
      "POST",
      "/api/games/g1/step",
      { status: "RESERVING" },
      "session=s1",
    );
    const { res } = await call(route, req);
    expect(res.statusCode).toBe(200);
    expect(games.advanceStatus).toHaveBeenCalledWith("u1", "g1", "RESERVING");
  });

  it("answers 400 for an unknown step", async () => {
    const { games, route } = services();
    const req = request(
      "POST",
      "/api/games/g1/step",
      { status: "LATER" },
      "session=s1",
    );
    const { res } = await call(route, req);
    expect(res.statusCode).toBe(400);
    expect(games.advanceStatus).not.toHaveBeenCalled();
    expect(games.renameGame).not.toHaveBeenCalled();
  });
});

describe("PUT /api/games/:id/name", () => {
  it("passes the new name of the creator to the service: 200", async () => {
    const { games, route } = services();
    const req = request(
      "PUT",
      "/api/games/g1/name",
      { name: "Autre" },
      "session=s1",
    );
    const { res } = await call(route, req);
    expect(res.statusCode).toBe(200);
    expect(games.renameGame).toHaveBeenCalledWith("u1", "g1", "Autre");
  });

  it("answers 400 without a name", async () => {
    const { games, route } = services();
    const req = request("PUT", "/api/games/g1/name", {}, "session=s1");
    const { res } = await call(route, req);
    expect(res.statusCode).toBe(400);
    expect(games.renameGame).not.toHaveBeenCalled();
  });
});

describe("what the game service refuses", () => {
  it.each([
    [NOT_CREATOR, 403, "PUT", "/api/games/g1/words", { updates: UPDATES }],
    [NOT_CREATOR, 403, "POST", "/api/games/g1/step", { status: "RESERVING" }],
    [
      "No such game",
      404,
      "POST",
      "/api/games/g9/step",
      { status: "RESERVING" },
    ],
    [
      "The game is closed",
      400,
      "PUT",
      "/api/games/g1/words",
      { updates: UPDATES },
    ],
  ])("%s: %i", async (refusal, status, method, url, body) => {
    const { route } = services(refusal);
    const { res } = await call(route, request(method, url, body, "session=s1"));
    expect(res.statusCode).toBe(status);
    expect(res.json()).toEqual({ error: refusal });
  });
});

describe("other requests", () => {
  it.each([
    ["GET", "/api/other"],
    ["GET", "/api/games"],
    ["PUT", "/api/games/g1/step"],
    ["POST", "/api/games/g1/name"],
    ["POST", "/api/auth/login"],
  ])("%s %s is left to another route, unanswered", async (method, url) => {
    const { route } = services();
    const { handled, res } = await call(
      route,
      request(method, url, {}, "session=s1"),
    );
    expect(handled).toBe(false);
    expect(res.ended).toBe(false);
  });
});
