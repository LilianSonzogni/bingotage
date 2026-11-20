// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { creatorLive } from "../../src/client/creator-live.ts";
import { connectLive } from "../../src/client/live-client.ts";
import { trackingScreen } from "../../src/client/tracking-screen.ts";
import { creatorGame, fakeLive, find, rootElement, textOf } from "./fakes.ts";

const ORIGIN = "https://bingo.example";

describe("the follow-up of a game (R9, R18, R35)", () => {
  it("shows each grid: its player, its marks, its lines; the results of a closed game too", () => {
    const root = rootElement();
    const [a, b] = creatorGame().grids;
    if (a === undefined || b === undefined) throw new Error("two grids");
    const game = creatorGame({
      status: "CLOSED",
      grids: [{ ...a, pseudo: "Zoé", marked: [0, 8, 1] }, b],
    });
    trackingScreen(root, {
      game,
      alerts: [],
      playUrl: `${ORIGIN}/join/t?game=g1`,
    });
    const rows = [...root.querySelectorAll("#tracking tbody tr")].map((row) =>
      [...row.querySelectorAll("td")].map((cell) => cell.textContent),
    );
    expect(rows).toEqual([
      ["1", "Zoé", "3", "1"],
      ["2", "libre", "0", "0"],
    ]);
    expect(root.textContent).toContain("1 grilles réservées sur 2.");
    expect(root.querySelector("#bingo-alerts")).toBeNull();
  });

  it("links to the page of the players, where the creator may play (R10)", () => {
    const root = rootElement();
    trackingScreen(root, {
      game: creatorGame(),
      alerts: [],
      playUrl: `${ORIGIN}/join/t?game=g1`,
    });
    const link = find<HTMLAnchorElement>(root, "a");
    expect(link.getAttribute("href")).toBe(`${ORIGIN}/join/t?game=g1`);
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("follows the WebSocket: reservations, marks, bingo alerts for the creator alone", () => {
    const root = rootElement();
    const live = fakeLive();
    const reload = vi.fn();
    creatorLive(live.connect, ORIGIN)(
      root,
      creatorGame({ status: "PLAYING" }),
      reload,
    );
    live.server.send({
      type: "reserved",
      gridId: "a",
      pseudo: "Zoé",
      mine: false,
    });
    live.server.send({ type: "marked", gridId: "a", index: 0, marked: true });
    live.server.send({ type: "marked", gridId: "a", index: 8, marked: true });
    live.server.send({ type: "bingo", gridId: "a", pseudo: "Zoé", lines: 1 });
    const cells = [
      ...root.querySelectorAll("#tracking tbody tr:first-child td"),
    ];
    expect(cells.map((cell) => cell.textContent)).toEqual([
      "1",
      "Zoé",
      "2",
      "1",
    ]);
    expect(textOf(root, "#bingo-alerts li")).toBe(
      "Bingo ! Zoé, grille 1 : 1 ligne(s).",
    );
    expect(textOf(root, "#bingo-alerts")).toContain(
      "L'annonce du gagnant vous revient",
    );
    expect(reload).not.toHaveBeenCalled();
  });

  it("draws the page again for a new step, the alerts kept, one connection at a time", () => {
    const root = rootElement();
    const live = fakeLive();
    const reload = vi.fn();
    const extra = creatorLive(live.connect, ORIGIN);
    extra(root, creatorGame({ status: "PLAYING" }), reload);
    live.server.send({ type: "bingo", gridId: "a", pseudo: "Zoé", lines: 1 });
    live.server.send({ type: "status", status: "PLAYING" });
    expect(reload).not.toHaveBeenCalled();
    live.server.send({ type: "status", status: "CLOSED" });
    expect(reload).toHaveBeenCalledOnce();
    const first = live.connect.mock.results[0]?.value as { close: () => void };
    extra(root, creatorGame({ status: "CLOSED" }), reload);
    expect(first.close).toHaveBeenCalledOnce();
    expect(textOf(root, "#bingo-alerts li")).toBe(
      "Bingo ! Zoé, grille 1 : 1 ligne(s).",
    );
  });
});

describe("the WebSocket of a page (R14)", () => {
  class FakeSocket extends EventTarget {
    static OPEN = 1;
    readyState = 0;
    sent: string[] = [];
    readonly url: string;
    constructor(url: string) {
      super();
      this.url = url;
    }
    send(data: string): void {
      this.sent.push(data);
    }
    close(): void {
      this.dispatchEvent(new Event("close"));
    }
  }

  it("connects to /ws of the game, wss on https, and reads the messages of the server", () => {
    const sockets: FakeSocket[] = [];
    const onMessage = vi.fn();
    const live = connectLive(
      "g 1",
      { onMessage, onOpen: vi.fn(), onClose: vi.fn() },
      `${ORIGIN}/join/t`,
      (url) => {
        const socket = new FakeSocket(url);
        sockets.push(socket);
        return socket as unknown as WebSocket;
      },
    );
    const socket = sockets[0];
    if (socket === undefined) throw new Error("no socket");
    expect(socket.url).toBe("wss://bingo.example/ws?game=g%201");
    expect(live.send({ type: "reserve", gridId: "a" })).toBe(false);
    socket.readyState = WebSocket.OPEN;
    expect(live.send({ type: "reserve", gridId: "a" })).toBe(true);
    expect(socket.sent).toEqual(['{"type":"reserve","gridId":"a"}']);
    socket.dispatchEvent(
      new MessageEvent("message", {
        data: '{"type":"status","status":"PLAYING"}',
      }),
    );
    socket.dispatchEvent(
      new MessageEvent("message", { data: "not a message" }),
    );
    expect(onMessage.mock.calls).toEqual([
      [{ type: "status", status: "PLAYING" }],
    ]);
  });

  it("connects again after a loss, a little later each time, not after close()", () => {
    vi.useFakeTimers();
    const sockets: FakeSocket[] = [];
    const onClose = vi.fn();
    const live = connectLive(
      "g1",
      { onMessage: vi.fn(), onOpen: vi.fn(), onClose },
      ORIGIN,
      (url) => {
        const socket = new FakeSocket(url);
        sockets.push(socket);
        return socket as unknown as WebSocket;
      },
    );
    sockets[0]?.dispatchEvent(new Event("close"));
    expect(onClose).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1000);
    expect(sockets).toHaveLength(2);
    sockets[1]?.dispatchEvent(new Event("close"));
    vi.advanceTimersByTime(1000);
    expect(sockets).toHaveLength(2);
    vi.advanceTimersByTime(1000);
    expect(sockets).toHaveLength(3);
    live.close();
    vi.advanceTimersByTime(20_000);
    expect(sockets).toHaveLength(3);
    vi.useRealTimers();
  });
});
