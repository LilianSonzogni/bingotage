// The grids of a game for a player (R7, R8, R17, R19, R20, R34): the numbers of every grid on
// top, free, taken or theirs; a number shows its grid, its words and who took it, and offers it
// while the reservations are open, one per player; their own grid in the middle, to mark once
// the creator started the marking.
import type { GridView, PlayerGame } from "../shared/api.ts";
import { completeLines } from "../shared/bingo.ts";
import { t } from "../shared/i18n.ts";
import type { ClientMessage } from "../shared/protocol.ts";
import { h } from "./dom.ts";
import { gridNumbers, stateOf } from "./grid-numbers.ts";
import { gridTable } from "./grid-table.ts";

export interface GridsScreenDeps {
  readonly game: PlayerGame;
  /** Send a message of the player to the server. */
  readonly send: (message: ClientMessage) => void;
  /** The grid whose number the player chose, shown under the numbers. */
  readonly selected?: string;
  /** Choose a grid to look at, or none. */
  readonly onSelect?: (gridId: string | undefined) => void;
}

/** The grid chosen by its number: its words, who took it, and the button to take it. */
function chosen(
  deps: GridsScreenDeps,
  grid: GridView,
  mine: GridView | undefined,
): HTMLElement {
  const { game, send } = deps;
  const n = game.grids.indexOf(grid) + 1;
  const words = new Map(game.words.map(({ id, text }) => [id, text]));
  const open = game.status === "RESERVING" || game.status === "PLAYING";
  const canTake =
    mine === undefined &&
    game.me.pseudo !== undefined &&
    open &&
    grid.pseudo === undefined;
  const take = canTake
    ? h(
        "button",
        { type: "button", class: "reserve" },
        t("grids.reserve", { n }),
      )
    : null;
  take?.addEventListener("click", () =>
    send({ type: "reserve", gridId: grid.id }),
  );
  const close = h(
    "button",
    { type: "button", class: "ghost" },
    t("grids.close"),
  );
  close.addEventListener("click", () => deps.onSelect?.(undefined));
  return h(
    "section",
    {
      id: "selected-grid",
      "aria-labelledby": "selected-grid-title",
      "data-grid": grid.id,
    },
    h(
      "h2",
      { id: "selected-grid-title" },
      `${t("grids.grid", { n })} — ${stateOf(grid, mine)}`,
    ),
    gridTable({ grid, settings: game.settings, words }),
    h("p", { class: "buttons" }, take, " ", close),
  );
}

/** Fill `root` with the numbers of the grids, the grid chosen, and the grid of the player. */
export function gridsScreen(root: HTMLElement, deps: GridsScreenDeps): void {
  const { game, send } = deps;
  const words = new Map(game.words.map(({ id, text }) => [id, text]));
  const mine = game.grids.find((grid) => grid.id === game.me.gridId);
  const picked = game.grids.find(
    (grid) => grid.id === deps.selected && grid !== mine,
  );
  const parts: Node[] = [
    h("p", { id: "grids-hint" }, t(`grids.hint.${game.status}`)),
    gridNumbers(deps, mine),
  ];
  if (picked !== undefined) parts.push(chosen(deps, picked, mine));
  if (mine !== undefined) {
    const playing = game.status === "PLAYING";
    const count = completeLines(game.settings, mine.marked).length;
    const n = game.grids.indexOf(mine) + 1;
    parts.push(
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
  root.replaceChildren(h("div", { class: "play-layout" }, ...parts));
}
