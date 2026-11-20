// The pseudonym of a player, without an account (R6, R42, R12): 1 to 30 characters among the
// letters (accented ones too), the digits, the space, -, _, . and the apostrophe (' or ’, as
// some keyboards type it). Kept as typed; shown as text.

export const MAX_PSEUDO = 30;

const ALLOWED = /^[\p{L}\p{M}\p{Nd} ._'’-]+$/u;

export type PseudoProblem = "empty" | "long" | "characters";

/** What is wrong with a pseudonym, or undefined when it is valid. */
export function pseudoProblem(pseudo: string): PseudoProblem | undefined {
  if (pseudo.trim() === "") return "empty";
  if ([...pseudo].length > MAX_PSEUDO) return "long";
  if (!ALLOWED.test(pseudo)) return "characters";
  return undefined;
}
