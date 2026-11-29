// The numbers of the grids of a game, for a player: free, taken by someone, or theirs (R7, R19).
import type { GridView } from "../shared/api.ts";
import { t } from "../shared/i18n.ts";
import { h } from "./dom.ts";
import type { GridsScreenDeps } from "./grids-screen.ts";

/** The state of a grid for its number: free, taken by someone, or the player's. */
export function stateOf(grid: GridView, mine: GridView | undefined): string {
  if (grid === mine) return t("grids.mine");
  return grid.pseudo === undefined
    ? t("grids.free")
    : t("grids.reservedBy", { pseudo: grid.pseudo });
}

/** The numbers of the grids, on top: each one free, taken or the player's; it shows its grid. */
export function gridNumbers(
  deps: Pick<GridsScreenDeps, "game" | "selected" | "onSelect">,
  mine: GridView | undefined,
): HTMLElement {
  const { game, selected, onSelect } = deps;
  const items = game.grids.map((grid, i) => {
    const kind =
      grid === mine ? "mine" : grid.pseudo === undefined ? "free" : "taken";
    const button = h(
      "button",
      {
        type: "button",
        class: `number ${kind}`,
        "data-grid": grid.id,
        "aria-pressed": grid.id === selected ? "true" : "false",
        "aria-label": `${t("grids.grid", { n: i + 1 })} — ${stateOf(grid, mine)}`,
        title: stateOf(grid, mine),
      },
      String(i + 1),
    );
    button.addEventListener("click", () =>
      onSelect?.(grid.id === selected ? undefined : grid.id),
    );
    return h("li", {}, button);
  });
  return h(
    "nav",
    { class: "grid-numbers", "aria-label": t("grids.title") },
    h("ol", {}, ...items),
    h(
      "p",
      { class: "grid-legend" },
      h("span", { class: "number free" }, t("grids.legend.free")),
      h("span", { class: "number taken" }, t("grids.legend.taken")),
      h("span", { class: "number mine" }, t("grids.legend.mine")),
    ),
  );
}
