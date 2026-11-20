import { describe, expect, it } from "vitest";
import { createAuthService } from "../../src/server/auth.ts";
import { authRoutes } from "../../src/server/auth-routes.ts";
import { call, request } from "./http-fakes.ts";

const CLEARED = "session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0";

describe("POST /api/auth/logout", () => {
  it("ends the session and clears its cookie: 204", async () => {
    const auth = createAuthService();
    await auth.register("ana", "a long password");
    const { sessionId } = await auth.login("ana", "a long password");
    const req = request(
      "POST",
      "/api/auth/logout",
      undefined,
      `session=${sessionId}`,
    );
    const { handled, res } = await call(authRoutes(auth), req);
    expect(handled).toBe(true);
    expect(res.statusCode).toBe(204);
    expect(res.headers["set-cookie"]).toBe(CLEARED);
    await expect(auth.verifySession(sessionId)).resolves.toBeNull();
  });

  it("clears the cookie without a session too", async () => {
    const req = request("POST", "/api/auth/logout");
    const { res } = await call(authRoutes(createAuthService()), req);
    expect(res.statusCode).toBe(204);
    expect(res.headers["set-cookie"]).toBe(CLEARED);
  });
});

describe("a password", () => {
  it("has 8 characters at least (R32)", async () => {
    const auth = createAuthService();
    await expect(auth.register("ana", "1234567")).rejects.toThrow(
      "Password too short",
    );
    await expect(auth.register("ana", "12345678")).resolves.toMatchObject({
      identifier: "ana",
    });
  });
});
