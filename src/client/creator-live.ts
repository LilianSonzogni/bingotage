// The follow-up on the page of a game, live (R9, R14): the reservations, the marks and the
// bingos of the WebSocket update it; a new step (the closing for inactivity too) redraws the
// page. One connection at a time: drawing the page again closes the one before.
import type { CreatorGame } from "../shared/api.ts";
import type { ServerMessage } from "../shared/protocol.ts";
import type { LiveConnection, LiveHandlers } from "./live-client.ts";
import { applyToGrids } from "./play-state.ts";
import { trackingScreen, type BingoAlert } from "./tracking-screen.ts";

export type Connect = (
  gameId: string,
  handlers: LiveHandlers,
) => LiveConnection;

/** The `extra` of the page of a game: its follow-up, live. */
export function creatorLive(connect: Connect, origin: string) {
  let current: LiveConnection | undefined;
  // The alerts of the game stay while the page is drawn again (a new step, a reconnection).
  const alerts: BingoAlert[] = [];
  return (root: HTMLElement, loaded: CreatorGame, reload: () => void): void => {
    current?.close();
    let game = loaded;
    const playUrl = new URL(game.joinUrl, origin).href;
    const draw = (): void => trackingScreen(root, { game, alerts, playUrl });
    const onMessage = (message: ServerMessage): void => {
      if (message.type === "status") {
        if (message.status !== game.status) reload();
        return;
      }
      if (message.type === "bingo") {
        alerts.unshift({
          gridId: message.gridId,
          pseudo: message.pseudo,
          lines: message.lines,
        });
      }
      game = { ...game, grids: applyToGrids(game.grids, message) };
      draw();
    };
    let opened = false;
    current = connect(game.id, {
      onMessage,
      // Back after a loss: the page is read again, for what it missed.
      onOpen: () => {
        if (opened) reload();
        opened = true;
      },
      onClose: () => undefined,
    });
    draw();
  };
}
