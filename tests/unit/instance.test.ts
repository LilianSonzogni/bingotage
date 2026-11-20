import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import {
  optionsFromEnv,
  startServer,
  type RunningServer,
} from "../../src/server/main.ts";

// The settings of an instance and what it holds back (R16, R25, R36, R43), on a running server.

let running: RunningServer | undefined;
let dir = "";
afterEach(async () => {
  await running?.close();
  running = undefined;
  if (dir !== "") rmSync(dir, { recursive: true, force: true });
  dir = "";
});

describe("the settings of an instance (R16)", () => {
  it("read the inactivity threshold, the retention of the log and the proxy", () => {
    expect(
      optionsFromEnv({
        INACTIVITY_HOURS: "48",
        LOG_RETENTION_DAYS: "7",
        TRUST_PROXY: "1",
      }),
    ).toMatchObject({
      inactivityThresholdMs: 48 * 3_600_000,
      logRetentionDays: 7,
      trustProxy: true,
    });
    expect(optionsFromEnv({})).not.toHaveProperty("inactivityThresholdMs");
    expect(() => optionsFromEnv({ INACTIVITY_HOURS: "0" })).toThrow(
      "INACTIVITY_HOURS is a positive number",
    );
    expect(() => optionsFromEnv({ LOG_RETENTION_DAYS: "soon" })).toThrow(
      "LOG_RETENTION_DAYS",
    );
  });

  it("keep the SQLite file readable by its user alone", async () => {
    dir = mkdtempSync(join(tmpdir(), "bingo-mode-"));
    const database = join(dir, "bingo.sqlite");
    running = await startServer({
      port: 0,
      host: "127.0.0.1",
      staticDir: dir,
      database,
    });
    expect(statSync(database).mode & 0o777).toBe(0o600);
  });
});

describe("what the server holds back, never per address (R25, R36, R43)", () => {
  async function start(): Promise<string> {
    running = await startServer({
      port: 0,
      host: "127.0.0.1",
      staticDir: ".",
      database: ":memory:",
    });
    return `127.0.0.1:${String(running.port)}`;
  }

  const post = (base: string, path: string, body: unknown) =>
    fetch(`http://${base}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

  it("delays the logins of an account after repeated failures: 429 with Retry-After", async () => {
    const base = await start();
    await post(base, "/api/auth/register", {
      identifier: "ana",
      password: "a long password",
    });
    for (let i = 0; i < 4; i++) {
      expect(
        (
          await post(base, "/api/auth/login", {
            identifier: "ana",
            password: "wrong password",
          })
        ).status,
      ).toBe(401);
    }
    const held = await post(base, "/api/auth/login", {
      identifier: "ana",
      password: "a long password",
    });
    expect(held.status).toBe(429);
    expect(held.headers.get("retry-after")).toBe("2");
    expect(await held.json()).toEqual({
      error: "Too many attempts, retry in 2 s",
    });
  });

  it("accepts many pages from one address, and limits the messages of each", async () => {
    const base = await start();
    await post(base, "/api/auth/register", {
      identifier: "ana",
      password: "a long password",
    });
    const login = await post(base, "/api/auth/login", {
      identifier: "ana",
      password: "a long password",
    });
    const cookie = (login.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
    const created = await fetch(`http://${base}/api/games`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({
        name: "Salle comble",
        settings: { size: 3, hasFreeCenter: true, gridCount: 60 },
        words: Array.from({ length: 8 }, (_, i) => `w${i}`),
      }),
    });
    const { gameId } = (await created.json()) as { gameId: string };
    const sockets = await Promise.all(
      Array.from({ length: 30 }, () => {
        const socket = new WebSocket(`ws://${base}/ws?game=${gameId}`);
        return new Promise<WebSocket>((open, fail) => {
          socket.once("open", () => open(socket));
          socket.once("error", fail);
        });
      }),
    );
    expect(sockets).toHaveLength(30);
    const replies: string[] = [];
    const first = sockets[0];
    if (first === undefined) throw new Error("no socket");
    first.on("message", (data) => replies.push(String(data)));
    for (let i = 0; i < 25; i++) first.send("{}");
    await new Promise((done) => setTimeout(done, 200));
    expect(
      replies.filter((reply) => reply.includes("Too many messages")).length,
    ).toBeGreaterThanOrEqual(4);
    expect(
      replies.filter((reply) => reply.includes("Invalid message")).length,
    ).toBeLessThanOrEqual(21);
    for (const socket of sockets) socket.terminate();
  });
});
