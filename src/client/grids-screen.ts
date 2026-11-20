// The grids of a game for a player (R7, R8, R17, R19, R20, R34): theirs first, to mark once the
// creator started the marking; every grid with its words and who reserved it; a free one to
// take while the reservations are open, one per player.
import type { PlayerGame } from "../shared/api.ts";
import { completeLines } from "../shared/bingo.ts";
import { t } from "../shared/i18n.ts";
import type { ClientMessage } from "../shared/protocol.ts";
import { h } from "./dom.ts";
import { gridTable } from "./grid-table.ts";

export interface GridsScreenDeps {
  readonly game: PlayerGame;
  /** Send a message of the player to the server. */
  readonly send: (message: ClientMessage) => void;
}

/** Fill `root` with the grids of the game, as its viewer may see them. */
export function gridsScreen(root: HTMLElement, deps: GridsScreenDeps): void {
  const { game, send } = deps;
  const words = new Map(game.words.map(({ id, text }) => [id, text]));
  const mine = game.grids.find((grid) => grid.id === game.me.gridId);
  const canReserve =
    mine === undefined &&
    game.me.pseudo !== undefined &&
    (game.status === "RESERVING" || game.status === "PLAYING");
  const children: Node[] = [
    h("p", { id: "grids-hint" }, t(`grids.hint.${game.status}`)),
  ];

  if (mine !== undefined) {
    const playing = game.status === "PLAYING";
    const count = completeLines(game.settings, mine.marked).length;
    const n = game.grids.indexOf(mine) + 1;
    children.push(
      h(
        "section",
        { id: "my-grid", "aria-labelledby": "my-grid-title" },
        h(
          "h2",
          { id: "my-grid-title" },
          `${t("grids.mine")} — ${t("grids.grid", { n })}`,
        ),
        game.status === "RESERVING" ? h("p", {}, t("grids.wait")) : null,
        gridTable({
          grid: mine,
          settings: game.settings,
          words,
          ...(playing
            ? {
                onMark: (index: number) =>
                  send({ type: "mark", gridId: mine.id, index }),
              }
            : {}),
        }),
        count > 0
          ? h(
              "p",
              { class: "bingo", role: "status" },
              t("grids.lines", { count }),
            )
          : null,
      ),
    );
  }

  const all = game.grids.map((grid, i) => {
    const n = i + 1;
    const owner =
      grid.pseudo === undefined
        ? t("grids.free")
        : t("grids.reservedBy", { pseudo: grid.pseudo });
    const reserve =
      canReserve && grid.pseudo === undefined
        ? h(
            "button",
            { type: "button", class: "reserve" },
            t("grids.reserve", { n }),
          )
        : null;
    reserve?.addEventListener("click", () =>
      send({ type: "reserve", gridId: grid.id }),
    );
    return h(
      "li",
      { "data-grid": grid.id },
      h(
        "details",
        {},
        h("summary", {}, `${t("grids.grid", { n })} — ${owner}`),
        gridTable({ grid, settings: game.settings, words }),
      ),
      reserve,
    );
  });
  children.push(
    h(
      "section",
      { id: "all-grids", "aria-labelledby": "all-grids-title" },
      h("h2", { id: "all-grids-title" }, t("grids.title")),
      h("ol", { class: "grids" }, ...all),
    ),
  );
  root.replaceChildren(...children);
}
