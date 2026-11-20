// The follow-up of a game for its creator (R9, R18, R35): each grid, who took it, how many cells
// they marked and their complete lines; the bingo alerts, for the creator alone; the results
// stay once the game is closed.
import type { CreatorGame } from "../shared/api.ts";
import { completeLines } from "../shared/bingo.ts";
import { t } from "../shared/i18n.ts";
import { h } from "./dom.ts";

/** A bingo the server announced to the creator. */
export interface BingoAlert {
  readonly gridId: string;
  readonly pseudo: string;
  readonly lines: number;
}

export interface TrackingScreenDeps {
  readonly game: CreatorGame;
  readonly alerts: readonly BingoAlert[];
  /** The page of the players, where the creator may play too (R10, R39). */
  readonly playUrl: string;
}

/** Fill `root` with the follow-up of the game. */
export function trackingScreen(
  root: HTMLElement,
  deps: TrackingScreenDeps,
): void {
  const { game } = deps;
  const number = (gridId: string): number =>
    game.grids.findIndex((grid) => grid.id === gridId) + 1;
  const reserved = game.grids.filter(
    (grid) => grid.pseudo !== undefined,
  ).length;
  const rows = game.grids.map((grid, i) =>
    h(
      "tr",
      { "data-grid": grid.id },
      h("td", {}, String(i + 1)),
      h("td", {}, grid.pseudo ?? t("tracking.free")),
      h("td", {}, String(grid.marked.length)),
      h("td", {}, String(completeLines(game.settings, grid.marked).length)),
    ),
  );
  const alerts = deps.alerts.map((alert) =>
    h(
      "li",
      {},
      t("tracking.bingo", {
        pseudo: alert.pseudo,
        n: number(alert.gridId),
        lines: alert.lines,
      }),
    ),
  );
  root.replaceChildren(
    h("h2", {}, t("tracking.title")),
    h(
      "p",
      {},
      h(
        "a",
        { href: deps.playUrl, target: "_blank", rel: "noopener" },
        t("tracking.play"),
      ),
    ),
    alerts.length === 0
      ? ""
      : h(
          "div",
          { id: "bingo-alerts", role: "alert" },
          h("ul", {}, ...alerts),
          h("p", {}, t("tracking.announce")),
        ),
    h(
      "p",
      {},
      t("tracking.reserved", { count: reserved, grids: game.grids.length }),
    ),
    h(
      "table",
      { id: "tracking" },
      h(
        "thead",
        {},
        h(
          "tr",
          {},
          h("th", { scope: "col" }, t("tracking.grid")),
          h("th", { scope: "col" }, t("tracking.player")),
          h("th", { scope: "col" }, t("tracking.marks")),
          h("th", { scope: "col" }, t("tracking.lines")),
        ),
      ),
      h("tbody", {}, ...rows),
    ),
  );
}
