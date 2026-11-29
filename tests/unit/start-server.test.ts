import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  optionsFromEnv,
  startServer,
  type RunningServer,
  type ServerOptions,
} from "../../src/server/main.ts";

describe("startServer", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0))
      rmSync(dir, { recursive: true, force: true });
  });

  it("serves the built interface, then closes", async () => {
    const dir = mkdtempSync(join(tmpdir(), "bingo-"));
    dirs.push(dir);
    writeFileSync(join(dir, "index.html"), "<p>Bingotage</p>");
    const running = await startServer({
      port: 0,
      host: "127.0.0.1",
      staticDir: dir,
      database: ":memory:",
    });
    const response = await fetch(`http://127.0.0.1:${running.port}/`);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("<p>Bingotage</p>");
    const missing = await fetch(`http://127.0.0.1:${running.port}/nothing`);
    expect(missing.status).toBe(404);
    await running.close();
  });

  it("starts with a valid database path", async () => {
    const dir = mkdtempSync(join(tmpdir(), "bingo-"));
    dirs.push(dir);
    writeFileSync(join(dir, "index.html"), "<p>Bingotage</p>");
    const dbPath = join(dir, "test.sqlite");
    const running = await startServer({
      port: 0,
      host: "127.0.0.1",
      staticDir: dir,
      database: dbPath,
    });
    expect(running.port).toBeGreaterThan(0);
    await running.close();
    rmSync(dbPath, { force: true });
  });
});

describe("optionsFromEnv", () => {
  it("reads the environment, with defaults", () => {
    expect(optionsFromEnv({})).toEqual({
      port: 8080,
      host: "0.0.0.0",
      staticDir: "dist",
      database: "app.sqlite",
      registration: "closed",
    });
    expect(optionsFromEnv({ PORT: "4173", DATABASE: ":memory:" }).port).toBe(
      4173,
    );
  });
});

describe("the accounts and the games over a restart (R49, R51)", () => {
  const ANA = { identifier: "ana", password: "a long password" };
  const BOB = { identifier: "bob", password: "another password" };
  const GAME = {
    name: "Réunion du lundi",
    settings: { size: 3, hasFreeCenter: true, gridCount: 2 },
    words: Array.from({ length: 8 }, (_, i) => `word ${i}`),
  };
  let running: RunningServer | undefined;
  let dir = "";
  afterEach(async () => {
    await running?.close();
    running = undefined;
    rmSync(dir, { recursive: true, force: true });
  });

  /** A request to the running server, as JSON, with the session cookie when given. */
  function call(method: string, path: string, body?: unknown, cookie?: string) {
    const headers: Record<string, string> = {
      "content-type": "application/json",
    };
    if (cookie !== undefined) headers.cookie = cookie;
    return fetch(`http://127.0.0.1:${String(running?.port)}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  /** Register (once) and log in: the cookie of the session, as fetch must send it back. */
  async function logIn(who: typeof ANA, register: boolean): Promise<string> {
    if (register) {
      expect((await call("POST", "/api/auth/register", who)).status).toBe(201);
    }
    const login = await call("POST", "/api/auth/login", who);
    expect(login.status).toBe(200);
    const cookie = (login.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
    expect(cookie).toMatch(/^session=./);
    return cookie;
  }

  it("keeps the account and the game of its creator in the SQLite file", async () => {
    dir = mkdtempSync(join(tmpdir(), "bingo-"));
    const options: ServerOptions = {
      port: 0,
      host: "127.0.0.1",
      staticDir: dir,
      database: join(dir, "bingo.sqlite"),
    };
    running = await startServer(options);
    const created = await call(
      "POST",
      "/api/games",
      GAME,
      await logIn(ANA, true),
    );
    expect(created.status).toBe(201);
    const { gameId } = (await created.json()) as { gameId: string };
    await logIn(BOB, true);

    await running.close();
    running = await startServer(options);
    // The sessions stay in memory (R32): each creator logs in again.
    const ana = await logIn(ANA, false);
    const current = await call("GET", "/api/user/current", undefined, ana);
    expect(await current.json()).toMatchObject({ identifier: "ana" });
    const edit = { updates: [{ id: "word0", text: "changed" }] };
    const path = `/api/games/${gameId}/words`;
    expect((await call("PUT", path, edit, ana)).status).toBe(200);
    expect(
      (await call("PUT", path, edit, await logIn(BOB, false))).status,
    ).toBe(403);
  });
});
