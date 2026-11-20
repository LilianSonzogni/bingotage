// When a grid makes a bingo (R23): every cell of a row, a column or a diagonal marked, the free
// centre counting as marked. The server decides it; the page shows the lines of its grid.
import { centreIndex, type GridShape } from "./rules.ts";

/** The cells of every line of a grid of `size`: rows, columns, then the two diagonals. */
export function lines(size: number): number[][] {
  const range = Array.from({ length: size }, (_, i) => i);
  return [
    ...range.map((row) => range.map((col) => row * size + col)),
    ...range.map((col) => range.map((row) => row * size + col)),
    range.map((i) => i * size + i),
    range.map((i) => i * size + (size - 1 - i)),
  ];
}

/** The lines of the grid that are complete with the cells `marked`. */
export function completeLines(
  shape: GridShape,
  marked: readonly number[],
): number[][] {
  const done = new Set(marked);
  const centre = centreIndex(shape);
  if (centre !== null) done.add(centre);
  return lines(shape.size).filter((line) =>
    line.every((cell) => done.has(cell)),
  );
}
