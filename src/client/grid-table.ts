// One grid drawn as a table of its words (R7, R12, R23): its marks when the viewer may see them,
// the cells of its complete lines shown; a cell is a button when its player may mark it.
import type { GameSettings, GridView } from "../shared/api.ts";
import { completeLines } from "../shared/bingo.ts";
import { t } from "../shared/i18n.ts";
import { centreIndex } from "../shared/rules.ts";
import { h } from "./dom.ts";

export interface GridTableDeps {
  readonly grid: GridView;
  readonly settings: GameSettings;
  /** The text of each word, by its identifier. */
  readonly words: ReadonlyMap<string, string>;
  /** Called with a cell tapped; without it, the cells are not buttons. */
  readonly onMark?: (index: number) => void;
}

/** The table of the grid. */
export function gridTable(deps: GridTableDeps): HTMLTableElement {
  const { grid, settings } = deps;
  const { size } = settings;
  const centre = centreIndex(settings);
  const marked = new Set(grid.marked);
  const inLine = new Set(completeLines(settings, grid.marked).flat());
  const rows = Array.from({ length: size }, (_, row) =>
    h(
      "tr",
      {},
      ...Array.from({ length: size }, (_, col) => {
        const index = row * size + col;
        const free = index === centre;
        const text = free
          ? t("grids.freeCell")
          : (deps.words.get(grid.cells[index] ?? "") ?? "");
        const classes = [
          marked.has(index) || free ? "marked" : "",
          inLine.has(index) ? "line" : "",
        ];
        const label = free ? { "aria-label": t("grids.freeCell.label") } : {};
        const content =
          deps.onMark === undefined || free
            ? h("span", label, text)
            : h(
                "button",
                {
                  type: "button",
                  "aria-pressed": marked.has(index) ? "true" : "false",
                  "data-index": index,
                },
                text,
              );
        if (content instanceof HTMLButtonElement) {
          const onMark = deps.onMark;
          content.addEventListener("click", () => onMark?.(index));
        }
        return h(
          "td",
          { class: classes.filter((c) => c !== "").join(" ") || undefined },
          content,
        );
      }),
    ),
  );
  return h(
    "table",
    { class: "grid", "data-grid": grid.id, style: `--size: ${size}` },
    h("tbody", {}, ...rows),
  );
}
