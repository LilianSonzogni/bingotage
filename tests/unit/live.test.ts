import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { startServer, type RunningServer } from "../../src/server/main.ts";
import type { PlayerGame } from "../../src/shared/api.ts";
import type { ServerMessage } from "../../src/shared/protocol.ts";

// The play of a game over the WebSocket, on a running server (R7, R8, R9, R14, R18, R19, R30).

let running: RunningServer | undefined;
const sockets: WebSocket[] = [];
afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.terminate();
  await running?.close();
  running = undefined;
});

const base = (): string => `127.0.0.1:${String(running?.port)}`;

async function call(
  method: string,
  path: string,
  body?: unknown,
  cookie?: string,
): Promise<Response> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (cookie !== undefined) headers.cookie = cookie;
  return fetch(`http://${base()}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const cookieOf = (response: Response): string =>
  (response.headers.get("set-cookie") ?? "").split(";")[0] ?? "";

/** A page on the WebSocket of the game: the messages it received, in order. */
async function page(
  gameId: string,
  cookie?: string,
): Promise<{ socket: WebSocket; got: ServerMessage[] }> {
  const socket = new WebSocket(
    `ws://${base()}/ws?game=${gameId}`,
    cookie === undefined ? {} : { headers: { cookie } },
  );
  sockets.push(socket);
  const got: ServerMessage[] = [];
  socket.on("message", (data) =>
    got.push(JSON.parse(String(data)) as ServerMessage),
  );
  await new Promise((open, fail) => {
    socket.once("open", open);
    socket.once("error", fail);
  });
  socket.on("error", () => undefined);
  return { socket, got };
}

const settle = (): Promise<void> =>
  new Promise((done) => setTimeout(done, 100));

async function game() {
  running = await startServer({
    port: 0,
    host: "127.0.0.1",
    staticDir: ".",
    database: ":memory:",
  });
  await call("POST", "/api/auth/register", {
    identifier: "ana",
    password: "a long password",
  });
  const creator = cookieOf(
    await call("POST", "/api/auth/login", {
      identifier: "ana",
      password: "a long password",
    }),
  );
  const settings = { size: 3, hasFreeCenter: true, gridCount: 2 };
  const words = Array.from({ length: 8 }, (_, i) => `w${i}`);
  const created = (await (
    await call(
      "POST",
      "/api/games",
      { name: "Partie", settings, words },
      creator,
    )
  ).json()) as { gameId: string };
  const gameId = created.gameId;
  const join = async (pseudo: string): Promise<string> => {
    const answer = await call("POST", `/api/play/${gameId}/join`, { pseudo });
    expect(answer.status).toBe(201);
    return cookieOf(answer);
  };
  const step = async (status: string): Promise<void> => {
    expect(
      (await call("POST", `/api/games/${gameId}/step`, { status }, creator))
        .status,
    ).toBe(200);
  };
  const view = async (cookie: string): Promise<PlayerGame> =>
    (await (
      await call("GET", `/api/play/${gameId}`, undefined, cookie)
    ).json()) as PlayerGame;
  return { gameId, creator, join, step, view };
}

describe("the WebSocket of a game", () => {
  it("refuses a game that does not exist", async () => {
    running = await startServer({
      port: 0,
      host: "127.0.0.1",
      staticDir: ".",
      database: ":memory:",
    });
    await expect(page("none")).rejects.toThrow(/404/);
  });

  it("plays a game: steps, reservations, marks to their player and the creator, bingo to the creator", async () => {
    const { gameId, creator, join, step, view } = await game();
    const zoe = await join("Zoé");
    const max = await join("Max");
    const boss = await page(gameId, creator);
    const z = await page(gameId, zoe);
    const m = await page(gameId, max);
    const [first, second] = (await view(zoe)).grids.map((grid) => grid.id);

    z.socket.send(JSON.stringify({ type: "reserve", gridId: first }));
    await settle();
    expect(z.got).toEqual([
      { type: "error", reason: "The reservations are not open" },
    ]);

    await step("RESERVING");
    z.socket.send(JSON.stringify({ type: "reserve", gridId: first }));
    m.socket.send(JSON.stringify({ type: "reserve", gridId: second }));
    await step("PLAYING");
    await settle();
    expect(boss.got).toContainEqual({
      type: "reserved",
      gridId: first,
      pseudo: "Zoé",
      mine: false,
    });
    expect(z.got).toContainEqual({
      type: "reserved",
      gridId: first,
      pseudo: "Zoé",
      mine: true,
    });
    expect(m.got).toContainEqual({
      type: "reserved",
      gridId: first,
      pseudo: "Zoé",
      mine: false,
    });
    expect(m.got).toContainEqual({ type: "status", status: "PLAYING" });

    for (const got of [boss.got, z.got, m.got]) got.length = 0;
    z.socket.send(JSON.stringify({ type: "mark", gridId: first, index: 0 }));
    z.socket.send(JSON.stringify({ type: "mark", gridId: first, index: 8 }));
    m.socket.send(JSON.stringify({ type: "mark", gridId: first, index: 1 }));
    await settle();
    const marked = (index: number) => ({
      type: "marked",
      gridId: first,
      index,
      marked: true,
    });
    expect(z.got).toEqual([marked(0), marked(8)]);
    expect(boss.got).toEqual([
      marked(0),
      marked(8),
      { type: "bingo", gridId: first, pseudo: "Zoé", lines: 1 },
    ]);
    expect(m.got).toEqual([{ type: "error", reason: "Not your grid" }]);

    // Over HTTP too, the marks of Zoé are hers and the creator's only.
    expect((await view(zoe)).grids[0]?.marked).toEqual([0, 8]);
    expect((await view(max)).grids[0]).toMatchObject({
      pseudo: "Zoé",
      marked: [],
    });
    expect((await view(creator)).grids[0]?.marked).toEqual([0, 8]);
  });

  it("tells every page the new words of the creator (R38)", async () => {
    const { gameId, creator, join } = await game();
    const z = await page(gameId, await join("Zoé"));
    const edit = { updates: [{ id: "word2", text: "nouveau" }] };
    expect(
      (await call("PUT", `/api/games/${gameId}/words`, edit, creator)).status,
    ).toBe(200);
    await settle();
    expect(z.got).toEqual([
      { type: "words", words: [{ id: "word2", text: "nouveau" }] },
    ]);
  });

  it("refuses what a page sends without joining, or not understood", async () => {
    const { gameId } = await game();
    const visitor = await page(gameId);
    visitor.socket.send(JSON.stringify({ type: "reserve", gridId: "x" }));
    visitor.socket.send("not json");
    await settle();
    expect(visitor.got).toHaveLength(2);
    expect(visitor.got).toContainEqual({
      type: "error",
      reason: "Join the game first",
    });
    expect(visitor.got).toContainEqual({
      type: "error",
      reason: "Invalid message",
    });
  });

  it("closes a connection that sends a frame over 10 KB", async () => {
    const { gameId, join } = await game();
    const z = await page(gameId, await join("Zoé"));
    const closed = new Promise<number>((done) => z.socket.once("close", done));
    z.socket.send("x".repeat(10 * 1024 + 1));
    expect(await closed).toBe(1009);
  });
});
