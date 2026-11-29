import { DatabaseSync } from "node:sqlite";

import { afterEach, describe, expect, it } from "vitest";

import { sqliteAccountStore } from "../../src/server/accounts-store.ts";
import {
  createAuthService,
  REGISTRATION_CLOSED,
} from "../../src/server/auth.ts";
import {
  optionsFromEnv,
  startServer,
  type RunningServer,
} from "../../src/server/main.ts";
import { memoryAccountStore } from "../../src/server/stores.ts";

// The registration of an instance (REGISTRATION): open, anyone creates an account; closed, the
// first account only, the one of whoever installs it.

const PASSWORD = "a long password";

describe("REGISTRATION in the environment", () => {
  it("is closed unless set to open, and refuses any other value", () => {
    expect(optionsFromEnv({}).registration).toBe("closed");
    expect(optionsFromEnv({ REGISTRATION: "" }).registration).toBe("closed");
    expect(optionsFromEnv({ REGISTRATION: "closed" }).registration).toBe(
      "closed",
    );
    expect(optionsFromEnv({ REGISTRATION: "open" }).registration).toBe("open");
    expect(() => optionsFromEnv({ REGISTRATION: "Open" })).toThrow(
      "REGISTRATION is open or closed",
    );
  });
});

describe("the accounts counted", () => {
  it("in memory and in SQLite", () => {
    for (const store of [
      memoryAccountStore(),
      sqliteAccountStore(new DatabaseSync(":memory:")),
    ]) {
      expect(store.count()).toBe(0);
      store.save({ id: "a", identifier: "ana", passwordHash: "h", salt: "s" });
      store.save({ id: "b", identifier: "bob", passwordHash: "h", salt: "s" });
      expect(store.count()).toBe(2);
      store.remove("a");
      expect(store.count()).toBe(1);
    }
  });
});

describe("the service, registration closed", () => {
  it("creates the first account, then refuses the others", async () => {
    const auth = createAuthService(memoryAccountStore(), "closed");
    expect(auth.registrationOpen?.()).toBe(true);
    await expect(auth.register("ana", PASSWORD)).resolves.toMatchObject({
      identifier: "ana",
    });
    expect(auth.registrationOpen?.()).toBe(false);
    await expect(auth.register("bob", PASSWORD)).rejects.toThrow(
      REGISTRATION_CLOSED,
    );
    // The first account still logs in.
    await expect(auth.login("ana", PASSWORD)).resolves.toBeDefined();
  });

  it("lets one of two simultaneous first accounts through, not both", async () => {
    const accounts = memoryAccountStore();
    const auth = createAuthService(accounts, "closed");
    const results = await Promise.allSettled([
      auth.register("ana", PASSWORD),
      auth.register("bob", PASSWORD),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(accounts.count()).toBe(1);
  });

  it("opens again for a first account once every account is deleted", async () => {
    const accounts = memoryAccountStore();
    const auth = createAuthService(accounts, "closed");
    const ana = await auth.register("ana", PASSWORD);
    accounts.remove(ana.id);
    expect(auth.registrationOpen?.()).toBe(true);
  });
});

describe("the service, registration open", () => {
  it("creates every account", async () => {
    const auth = createAuthService(memoryAccountStore(), "open");
    await auth.register("ana", PASSWORD);
    await auth.register("bob", PASSWORD);
    expect(auth.registrationOpen?.()).toBe(true);
  });

  it("is the default of the service", async () => {
    const auth = createAuthService();
    await auth.register("ana", PASSWORD);
    await expect(auth.register("bob", PASSWORD)).resolves.toBeDefined();
  });
});

describe("the routes of a running instance", () => {
  let running: RunningServer | undefined;
  afterEach(async () => {
    await running?.close();
    running = undefined;
  });

  async function start(env: NodeJS.ProcessEnv): Promise<string> {
    running = await startServer({
      ...optionsFromEnv(env),
      port: 0,
      host: "127.0.0.1",
      staticDir: ".",
      database: ":memory:",
    });
    return `http://127.0.0.1:${running.port}`;
  }
  const register = (base: string, identifier: string) =>
    fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identifier, password: PASSWORD }),
    });
  const open = async (base: string): Promise<unknown> =>
    (await fetch(`${base}/api/auth/registration`)).json();

  it("closed by default: the first account, then 403 with a clear message", async () => {
    const base = await start({});
    expect(await open(base)).toEqual({ open: true });
    expect((await register(base, "ana")).status).toBe(201);
    expect(await open(base)).toEqual({ open: false });
    const refused = await register(base, "bob");
    expect(refused.status).toBe(403);
    expect(await refused.json()).toEqual({ error: REGISTRATION_CLOSED });
  });

  it("open: every account", async () => {
    const base = await start({ REGISTRATION: "open" });
    expect((await register(base, "ana")).status).toBe(201);
    expect((await register(base, "bob")).status).toBe(201);
    expect(await open(base)).toEqual({ open: true });
  });

  it("closed: a malformed request is still a 400, a taken identifier a 403", async () => {
    const base = await start({ REGISTRATION: "closed" });
    const bad = await fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    expect(bad.status).toBe(400);
    expect((await register(base, "ana")).status).toBe(201);
    // Closed is said before anything of the account: whether "ana" exists stays unknown.
    expect((await register(base, "ana")).status).toBe(403);
  });
});
