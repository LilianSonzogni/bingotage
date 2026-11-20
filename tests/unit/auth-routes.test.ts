import { describe, expect, it, vi } from "vitest";
import type { AuthService } from "../../src/server/auth.ts";
import { authRoutes } from "../../src/server/auth-routes.ts";
import { call, request } from "./http-fakes.ts";

const ANA = { id: "u1", identifier: "ana" };
const COOKIE = "session=s1; HttpOnly; Secure; SameSite=Lax; Path=/";

function service() {
  return {
    register: vi.fn(async (identifier: string) => {
      if (identifier === "taken") throw new Error("Identifier already taken");
      return { id: "u1", identifier };
    }),
    login: vi.fn(async (identifier: string, password: string) => {
      if (password !== "a long password")
        throw new Error("Invalid credentials");
      return { sessionId: "s1", userId: identifier === "ana" ? "u1" : "u2" };
    }),
    verifySession: vi.fn(async (sessionId: string) =>
      sessionId === "s1" ? ANA : null,
    ),
  } satisfies AuthService;
}

const credentials = { identifier: "ana", password: "a long password" };

describe("POST /api/auth/register", () => {
  it("creates the account and answers 201 with the creator", async () => {
    const auth = service();
    const req = request("POST", "/api/auth/register", credentials);
    const { handled, res } = await call(authRoutes(auth), req);
    expect(handled).toBe(true);
    expect(res.statusCode).toBe(201);
    expect(res.json()).toEqual(ANA);
    expect(auth.register).toHaveBeenCalledWith("ana", "a long password");
  });

  it("answers 409 for an identifier already taken", async () => {
    const req = request("POST", "/api/auth/register", {
      identifier: "taken",
      password: "a long password",
    });
    const { res } = await call(authRoutes(service()), req);
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: "Identifier already taken" });
  });

  it("answers 400 without a password, the service not called", async () => {
    const auth = service();
    const req = request("POST", "/api/auth/register", { identifier: "ana" });
    const { res } = await call(authRoutes(auth), req);
    expect(res.statusCode).toBe(400);
    expect(auth.register).not.toHaveBeenCalled();
  });
});

describe("POST /api/auth/login", () => {
  it("sets the HttpOnly session cookie and answers 200 with the creator", async () => {
    const req = request("POST", "/api/auth/login", credentials);
    const { handled, res } = await call(authRoutes(service()), req);
    expect(handled).toBe(true);
    expect(res.statusCode).toBe(200);
    expect(res.headers["set-cookie"]).toBe(COOKIE);
    expect(res.json()).toEqual(ANA);
  });

  it("answers 401 without a cookie for a wrong password", async () => {
    const req = request("POST", "/api/auth/login", {
      identifier: "ana",
      password: "wrong",
    });
    const { res } = await call(authRoutes(service()), req);
    expect(res.statusCode).toBe(401);
    expect(res.headers["set-cookie"]).toBeUndefined();
    expect(res.json()).toEqual({ error: "Invalid credentials" });
  });
});

describe("GET /api/user/current", () => {
  it("answers 200 with the creator of the session cookie", async () => {
    const req = request("GET", "/api/user/current", undefined, "session=s1");
    const { res } = await call(authRoutes(service()), req);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(ANA);
  });

  it.each([
    ["without a cookie", undefined],
    ["with an unknown session", "session=other"],
    ["with another cookie only", "theme=dark"],
  ])("answers 401 %s", async (_, cookie) => {
    const req = request("GET", "/api/user/current", undefined, cookie);
    const { res } = await call(authRoutes(service()), req);
    expect(res.statusCode).toBe(401);
  });
});

describe("other requests", () => {
  it.each([
    ["GET", "/api/auth/login"],
    ["POST", "/api/user/current"],
    ["GET", "/api/games"],
    ["GET", "/"],
  ])("%s %s is left to another route, unanswered", async (method, url) => {
    const { handled, res } = await call(
      authRoutes(service()),
      request(method, url),
    );
    expect(handled).toBe(false);
    expect(res.ended).toBe(false);
  });
});
