// What the page checks before it sends a game or its words: the limits of v1 (R3, R4, R37,
// R46), said in the texts of the interface. The server checks them again.
import type { GameSettings } from "../shared/api.ts";
import { t } from "../shared/i18n.ts";
import {
  hasControl,
  MAX_GRIDS,
  MAX_SIZE,
  MAX_WORD_LENGTH,
  MAX_NAME,
  MAX_WORDS,
  nameProblem,
  requiredWords,
  type GridShape,
} from "../shared/rules.ts";

/** What is wrong with the name of a game, said, or undefined (R12: as typed, no control). */
export function nameText(name: string): string | undefined {
  const problem = nameProblem(name);
  if (problem === undefined) return undefined;
  return t(`invalid.name.${problem}`, { max: MAX_NAME });
}

/** The first problem of the settings, or undefined. */
export function settingsProblem(settings: GameSettings): string | undefined {
  const { size, hasFreeCenter, gridCount } = settings;
  if (!Number.isInteger(size) || size < 1 || size > MAX_SIZE) {
    return t("invalid.size", { max: MAX_SIZE });
  }
  if (hasFreeCenter && size % 2 === 0) return t("invalid.freeCenter");
  if (!Number.isInteger(gridCount) || gridCount < 1 || gridCount > MAX_GRIDS) {
    return t("invalid.grids", { max: MAX_GRIDS });
  }
  return undefined;
}

/** The first problem of the words of a grid of `shape`, or undefined. */
export function wordsProblem(
  words: readonly string[],
  shape: GridShape,
): string | undefined {
  const long = words.find((word) => word.length > MAX_WORD_LENGTH);
  if (long !== undefined) {
    return t("invalid.wordLength", { max: MAX_WORD_LENGTH, word: long });
  }
  if (words.some(hasControl)) return t("invalid.control");
  const required = requiredWords(shape);
  if (words.length < required) {
    return t("invalid.tooFew", { required, count: words.length });
  }
  if (words.length > MAX_WORDS) {
    return t("invalid.tooMany", { max: MAX_WORDS, count: words.length });
  }
  return undefined;
}
