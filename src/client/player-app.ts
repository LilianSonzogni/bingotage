// The page of the link of a game (/join/<token>?game=<id>, R47): join with a pseudonym, then
// the grids, live (R8, R14). The state comes over HTTP, then the deltas of the WebSocket; it is
// read again each time the connection comes back. The creator gets a way back to the follow-up.
import type { PlayerGame } from "../shared/api.ts";
import { t } from "../shared/i18n.ts";
import type { ServerMessage } from "../shared/protocol.ts";
import { h } from "./dom.ts";
import { messageOf, textOfRefusal } from "./errors.ts";
import { gridsScreen } from "./grids-screen.ts";
import { gameUrl } from "./home-screen.ts";
import { joinScreen } from "./join-screen.ts";
import type { LiveConnection, LiveHandlers } from "./live-client.ts";
import type { PlayApi } from "./play-api.ts";
import { applyToPlayer } from "./play-state.ts";

export interface PlayerAppDeps {
  readonly gameId: string;
  readonly api: PlayApi;
  /** Open the WebSocket of the game. */
  readonly connect: (gameId: string, handlers: LiveHandlers) => LiveConnection;
}

/** The game of a link: the `game` of its query. */
export function linkedGame(search: string): string {
  return new URLSearchParams(search).get("game") ?? "";
}

/** Fill `root` with the page of the players of the game. */
export async function playerApp(
  root: HTMLElement,
  deps: PlayerAppDeps,
): Promise<void> {
  const title = h("h2", { id: "game-name" });
  const status = h("p", { id: "live-status", role: "status" });
  const error = h("p", { class: "error", role: "alert" });
  const join = h("section", { id: "join" });
  const grids = h("div", { id: "grids" });
  const back = h("p", {});
  let game: PlayerGame;
  let live: LiveConnection | undefined;
  let selected: string | undefined;

  const draw = (): void => {
    title.textContent = game.name;
    status.textContent = t(`status.${game.status}`);
    back.replaceChildren(
      game.creator
        ? h("a", { href: gameUrl(game.id) }, t("grids.creator"))
        : "",
    );
    gridsScreen(grids, {
      game,
      ...(selected === undefined ? {} : { selected }),
      onSelect: (gridId) => {
        selected = gridId;
        draw();
      },
      send: (message) => {
        error.textContent = "";
        live?.send(message);
      },
    });
  };
  const load = async (): Promise<void> => {
    game = await deps.api.get(deps.gameId);
    if (game.me.pseudo !== undefined) {
      join.replaceChildren(
        h("p", {}, t("join.as", { pseudo: game.me.pseudo })),
      );
    } else if (game.status === "CLOSED") {
      join.replaceChildren(h("p", {}, t("join.closed")));
    } else if (join.querySelector("form") === null) {
      joinScreen(join, {
        gameId: deps.gameId,
        api: deps.api,
        onJoined: () => void reconnect(),
      });
    }
    draw();
  };
  const onMessage = (message: ServerMessage): void => {
    if (message.type === "error") {
      error.textContent = textOfRefusal(message.reason);
      return;
    }
    game = applyToPlayer(game, message);
    draw();
  };
  const handlers: LiveHandlers = {
    onMessage,
    onOpen: () =>
      void load().catch(
        (problem: unknown) => (error.textContent = messageOf(problem)),
      ),
    onClose: () => {
      status.textContent = t("live.offline");
    },
  };
  // Joining sets the cookie of the player: a new connection carries it to the server.
  async function reconnect(): Promise<void> {
    live?.close();
    await load();
    live = deps.connect(deps.gameId, handlers);
  }

  root.replaceChildren(title, status, error, back, join, grids);
  try {
    await reconnect();
  } catch (problem) {
    root.replaceChildren(
      h("p", { class: "error", role: "alert" }, messageOf(problem)),
    );
  }
}
