import { afterEach, describe, expect, it, vi } from "vitest";
import { createAuthUI } from "../../src/client/auth-ui.ts";
import { ApiError } from "../../src/client/http.ts";

const ANA = { id: "u1", identifier: "ana" };
const JSON_POST = { "Content-Type": "application/json" };

/** fetch answering `status` with `body` as JSON (no body for undefined). */
function answering(status: number, body?: unknown) {
  const fetch = vi.fn(
    async (_url: string, _init?: RequestInit) =>
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
      }),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("login", () => {
  it("posts the credentials as JSON and resolves with the creator", async () => {
    const fetch = answering(200, ANA);
    await expect(
      createAuthUI().login("ana", "a long password"),
    ).resolves.toEqual(ANA);
    expect(fetch).toHaveBeenCalledWith("/api/auth/login", {
      method: "POST",
      headers: JSON_POST,
      body: JSON.stringify({ identifier: "ana", password: "a long password" }),
    });
  });

  it("rejects with the status and the message of a refusal", async () => {
    answering(401, { error: "Invalid credentials" });
    const refusal = createAuthUI().login("ana", "wrong password");
    await expect(refusal).rejects.toBeInstanceOf(ApiError);
    await expect(refusal).rejects.toMatchObject({
      status: 401,
      message: "Invalid credentials",
    });
  });
});

describe("register", () => {
  it("posts the credentials as JSON and resolves with the creator", async () => {
    const fetch = answering(201, ANA);
    await expect(
      createAuthUI().register("ana", "a long password"),
    ).resolves.toEqual(ANA);
    expect(fetch).toHaveBeenCalledWith("/api/auth/register", {
      method: "POST",
      headers: JSON_POST,
      body: JSON.stringify({ identifier: "ana", password: "a long password" }),
    });
  });

  it("rejects with the message of an identifier already taken", async () => {
    answering(409, { error: "Identifier already taken" });
    await expect(
      createAuthUI().register("ana", "a long password"),
    ).rejects.toMatchObject({
      status: 409,
      message: "Identifier already taken",
    });
  });
});

describe("getCurrentUser", () => {
  it("asks the server and resolves with the creator of the session", async () => {
    const fetch = answering(200, ANA);
    await expect(createAuthUI().getCurrentUser()).resolves.toEqual(ANA);
    expect(fetch).toHaveBeenCalledWith("/api/user/current", { method: "GET" });
  });

  it("resolves with null without a valid session (401)", async () => {
    answering(401, { error: "Not logged in" });
    await expect(createAuthUI().getCurrentUser()).resolves.toBeNull();
  });

  it("rejects on another failure of the server", async () => {
    answering(500);
    await expect(createAuthUI().getCurrentUser()).rejects.toMatchObject({
      status: 500,
    });
  });

  it("rejects an answer that is not a creator", async () => {
    answering(200, { id: 1 });
    await expect(createAuthUI().getCurrentUser()).rejects.toThrow();
  });
});

describe("logout", () => {
  it("posts to the logout route and resolves on its empty answer", async () => {
    const fetch = answering(204);
    await expect(createAuthUI().logout()).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith("/api/auth/logout", { method: "POST" });
  });
});
