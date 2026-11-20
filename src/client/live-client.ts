// The WebSocket of a game, from its page (R14, R40): it reconnects after a loss, a little later
// each time; the page reloads the state over HTTP when it is back, the server sending deltas only.
import {
  parseServerMessage,
  type ClientMessage,
  type ServerMessage,
} from "../shared/protocol.ts";

export interface LiveHandlers {
  readonly onMessage: (message: ServerMessage) => void;
  /** Connected, the first time or again. */
  readonly onOpen: () => void;
  /** The connection is lost: it will come back. */
  readonly onClose: () => void;
}

export interface LiveConnection {
  /** Send a message; false when not connected now. */
  send(message: ClientMessage): boolean;
  /** Close it for good. */
  close(): void;
}

/** What opens a socket; the browser's WebSocket by default. */
export type SocketFactory = (url: string) => WebSocket;

/** Connect: `/ws?game=<id>` on the address of the page, wss on https. */
export function connectLive(
  gameId: string,
  handlers: LiveHandlers,
  origin: string = window.location.href,
  open: SocketFactory = (url) => new WebSocket(url),
): LiveConnection {
  const url = new URL(`/ws?game=${encodeURIComponent(gameId)}`, origin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  let socket: WebSocket | undefined;
  let closed = false;
  let delay = 1000;

  const start = (): void => {
    const current = open(url.href);
    socket = current;
    current.addEventListener("open", () => {
      delay = 1000;
      handlers.onOpen();
    });
    current.addEventListener("message", (event: MessageEvent) => {
      const message = parseServerMessage(String(event.data));
      if (message !== null) handlers.onMessage(message);
    });
    current.addEventListener("close", () => {
      if (closed || socket !== current) return;
      handlers.onClose();
      setTimeout(start, delay);
      delay = Math.min(delay * 2, 10_000);
    });
  };
  start();
  return {
    send(message) {
      if (socket?.readyState !== WebSocket.OPEN) return false;
      socket.send(JSON.stringify(message));
      return true;
    },
    close() {
      closed = true;
      socket?.close();
    },
  };
}
