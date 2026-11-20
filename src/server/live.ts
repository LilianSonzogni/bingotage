// The WebSocket of the games (R9, R14, R30, R40): /ws?game=<id>. The upgrade reads the HttpOnly
// cookies, so a connection knows its player and whether it is the creator; each change goes to
// the pages allowed to see it (R7, R9), as a delta of src/shared/protocol.ts.
import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";

import { WebSocket, WebSocketServer } from "ws";

import { parseClientMessage, type ServerMessage } from "../shared/protocol.ts";
import type { AuthService } from "./auth.ts";
import { cookieOf, messageOf, sessionOf } from "./http.ts";
import { act, type Page } from "./live-actions.ts";
import type { Play } from "./play.ts";
import { PLAYER_COOKIE, playerIdOf, type PlayerStore } from "./players.ts";
import type { GameStore } from "./stores.ts";

/** The largest frame a page may send (constraint of the specification: 10 KB). */
export const MAX_FRAME = 10 * 1024;

export interface LiveDeps {
  readonly auth: AuthService;
  readonly store: GameStore;
  readonly players: PlayerStore;
  readonly play: Play;
  /** Whether the connection may send this message now (R36): false drops it. */
  readonly allow?: (key: string) => boolean;
}

interface Connection extends Page {
  readonly socket: WebSocket;
  /** The key of its rate limit: the player, the session, or the connection itself. */
  readonly key: string;
}

export interface Live {
  /** Answer the upgrades of `server` to /ws. */
  attach(server: Server): void;
  /** Send `message` to every page of the game. */
  notify(gameId: string, message: ServerMessage): void;
  /** The games that have pages connected now. */
  watched(): string[];
  close(): void;
}

function refuse(socket: Duplex, status: string): void {
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
}

export function createLive(deps: LiveDeps): Live {
  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_FRAME,
  });
  const connections = new Set<Connection>();
  let counter = 0;

  /** Send to each page of the game its message, if it has one. */
  const each = (
    gameId: string,
    message: (c: Connection) => ServerMessage | undefined,
  ): void => {
    for (const c of connections) {
      const sent = c.gameId === gameId ? message(c) : undefined;
      if (sent !== undefined && c.socket.readyState === WebSocket.OPEN) {
        c.socket.send(JSON.stringify(sent));
      }
    }
  };
  function connected(socket: WebSocket, c: Connection): void {
    connections.add(c);
    socket.on("close", () => connections.delete(c));
    // A frame over the limit, a broken connection: ws closes it; unheard, it would stop the server.
    socket.on("error", () => socket.terminate());
    socket.on("message", (data) => {
      const reply = (reason: string): void =>
        socket.send(JSON.stringify({ type: "error", reason }));
      if (deps.allow !== undefined && !deps.allow(c.key))
        return reply("Too many messages");
      const message = parseClientMessage(String(data));
      if (message === null) return reply("Invalid message");
      act(c, message, deps, each).catch((error: unknown) =>
        reply(messageOf(error)),
      );
    });
  }

  /** Who connects: the player of the cookie, and whether the creator of the game. */
  async function viewer(
    req: IncomingMessage,
    gameId: string,
  ): Promise<Omit<Connection, "socket">> {
    const sessionId = sessionOf(req);
    const user =
      sessionId === undefined ? null : await deps.auth.verifySession(sessionId);
    const token = cookieOf(req, PLAYER_COOKIE);
    const playerId = token === undefined ? undefined : playerIdOf(token);
    counter += 1;
    return {
      gameId,
      creator: user !== null && deps.store.get(gameId)?.creatorId === user.id,
      key: playerId ?? sessionId ?? `connection-${counter}`,
      ...(playerId === undefined ? {} : { playerId }),
    };
  }

  return {
    attach(server) {
      server.on(
        "upgrade",
        (req: IncomingMessage, socket: Duplex, head: Buffer) => {
          const url = new URL(req.url ?? "/", "http://localhost");
          const gameId = url.searchParams.get("game") ?? "";
          if (url.pathname !== "/ws") return refuse(socket, "404 Not Found");
          if (deps.store.get(gameId) === undefined)
            return refuse(socket, "404 Not Found");
          viewer(req, gameId).then(
            (who) =>
              sockets.handleUpgrade(req, socket, head, (ws) =>
                connected(ws, { ...who, socket: ws }),
              ),
            () => refuse(socket, "500 Internal Server Error"),
          );
        },
      );
    },
    notify: (gameId, message) => each(gameId, () => message),
    watched: () => [...new Set([...connections].map((c) => c.gameId))],
    close() {
      for (const c of connections) c.socket.terminate();
      sockets.close();
    },
  };
}
