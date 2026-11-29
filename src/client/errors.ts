// What the page says of a refusal: the server answers in English for its logs and its tests,
// the creator and the players read the text of the interface (R13).
import { t, type TextKey } from "../shared/i18n.ts";
import { ApiError } from "./http.ts";

/** A message of the server, and the text that says it; its groups give the values. */
interface Known {
  readonly pattern: RegExp;
  readonly key: TextKey;
  readonly names?: readonly string[];
}

const KNOWN: readonly Known[] = [
  { pattern: /^Identifier already taken$/, key: "error.identifierTaken" },
  {
    pattern: /^Registration is closed on this instance$/,
    key: "error.registrationClosed",
  },
  { pattern: /^Invalid credentials$/, key: "error.invalidCredentials" },
  {
    pattern: /^Invalid identifier (length|format)$/,
    key: "error.identifierFormat",
  },
  { pattern: /^Password too short$/, key: "error.passwordShort" },
  {
    pattern: /^Too many attempts, retry in (\d+) s$/,
    key: "error.tooManyAttempts",
    names: ["seconds"],
  },
  { pattern: /^Not logged in$/, key: "error.notLoggedIn" },
  { pattern: /^No such game$/, key: "error.noGame" },
  { pattern: /^A game has a name of 1 to \d+ characters$/, key: "error.name" },
  { pattern: /^A name has no control character$/, key: "invalid.name.control" },
  { pattern: /^Only the creator of the game/, key: "error.notCreator" },
  { pattern: /^The game is closed$/, key: "error.closed" },
  {
    pattern: /^At least (\d+) words are needed$/,
    key: "error.tooFewWords",
    names: ["count"],
  },
  {
    pattern: /^At most (\d+) words$/,
    key: "error.tooManyWords",
    names: ["count"],
  },
  {
    pattern: /^A word has 1 to (\d+) characters$/,
    key: "error.wordLength",
    names: ["max"],
  },
  { pattern: /^A word has no control character$/, key: "invalid.control" },
  { pattern: /^The word .* is used by a grid$/, key: "error.wordUsed" },
  { pattern: /^From \w+, the next step is/, key: "error.step" },
  { pattern: /^Join the game first$/, key: "error.joinFirst" },
  { pattern: /^Already joined$/, key: "error.alreadyJoined" },
  { pattern: /^Invalid pseudonym: empty$/, key: "invalid.pseudo.empty" },
  { pattern: /^Invalid pseudonym: long$/, key: "invalid.pseudo.long" },
  {
    pattern: /^Invalid pseudonym: characters$/,
    key: "invalid.pseudo.characters",
  },
  { pattern: /^The reservations are not open$/, key: "error.notReserving" },
  { pattern: /^The marking has not started$/, key: "error.notPlaying" },
  { pattern: /^Not your grid$/, key: "error.notYourGrid" },
  { pattern: /^The grid is reserved$/, key: "error.gridTaken" },
  { pattern: /^Every grid is reserved$/, key: "error.allTaken" },
  { pattern: /^A player reserves one grid$/, key: "error.oneGrid" },
  { pattern: /^Too many messages$/, key: "error.tooManyMessages" },
  { pattern: /^A free centre needs an odd size$/, key: "invalid.freeCenter" },
  {
    pattern: /^The size of a grid is from 1 to (\d+)$/,
    key: "invalid.size",
    names: ["max"],
  },
  {
    pattern: /^The number of grids is from 1 to (\d+)$/,
    key: "invalid.grids",
    names: ["max"],
  },
];

/** The text of a message of the server (an `error` of the WebSocket too). */
export function textOfRefusal(message: string): string {
  for (const { pattern, key, names = [] } of KNOWN) {
    const match = pattern.exec(message);
    if (match === null) continue;
    const values: Record<string, string> = {};
    names.forEach((name, index) => {
      values[name] = match[index + 1] ?? "";
    });
    return t(key, values);
  }
  return t("error.unknown");
}

/** The text of an error for the person in front of the page. */
export function messageOf(error: unknown): string {
  if (error instanceof ApiError) return textOfRefusal(error.message);
  if (error instanceof TypeError) return t("error.network");
  return t("error.unknown");
}

/** Whether the error says the session of the creator is no longer valid (R32). */
export function isSessionLost(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}
