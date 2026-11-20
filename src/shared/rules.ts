// The rules of a game that the page and the server both apply: the limits of v1, the words
// needed, the reading of a list of words, the steps.

/** Limits of v1 (R4, R17, R37). */
export const MAX_SIZE = 14;
export const MAX_GRIDS = 60;
export const MAX_WORDS = 200;
export const MAX_WORD_LENGTH = 50;

/** The steps of a game, in the order the creator validates them (R20). */
export type GameStatus = "VIEWING" | "RESERVING" | "PLAYING" | "CLOSED";

export const STEPS: readonly GameStatus[] = [
  "VIEWING",
  "RESERVING",
  "PLAYING",
  "CLOSED",
];

/** The step after `status`, or undefined after the last one. */
export function nextStep(status: GameStatus): GameStatus | undefined {
  return STEPS[STEPS.indexOf(status) + 1];
}

export interface GridShape {
  readonly size: number;
  readonly hasFreeCenter: boolean;
}

/** The words a grid needs: one per cell, the free centre apart (R3). */
export function requiredWords(shape: GridShape): number {
  return shape.size * shape.size - (shape.hasFreeCenter ? 1 : 0);
}

/** The index of the free centre of a grid, or null without one. */
export function centreIndex(shape: GridShape): number | null {
  if (!shape.hasFreeCenter) return null;
  return Math.floor((shape.size * shape.size) / 2);
}

/** The words of a list typed one per line; empty lines are no word (R27). */
export function parseWords(input: string): string[] {
  return input.split(/\r?\n/).filter((line) => line.trim() !== "");
}

/** Whether a text has a control character: refused in words and pseudonyms (R12). */
export function hasControl(text: string): boolean {
  return /\p{Cc}/u.test(text);
}

/** The name of a game (shown to its creator and its players): 1 to 60 characters, as typed. */
export const MAX_NAME = 60;

export type NameProblem = "empty" | "long" | "control";

/** What is wrong with the name of a game, or undefined when it is valid. */
export function nameProblem(name: string): NameProblem | undefined {
  if (name.trim() === "") return "empty";
  if ([...name].length > MAX_NAME) return "long";
  if (hasControl(name)) return "control";
  return undefined;
}
