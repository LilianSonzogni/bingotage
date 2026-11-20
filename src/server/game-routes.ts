import type { AuthService } from "./auth.ts";
import {
  MAX_WORDS,
  type GameService,
  type GameSettings,
  type GameStatus,
  type WordUpdate,
} from "./game.ts";
import {
  fields,
  messageOf,
  pathOf,
  readJson,
  send,
  sessionOf,
  type Route,
} from "./http.ts";
import type { SessionService } from "./session.ts";

const STEPS: readonly GameStatus[] = [
  "VIEWING",
  "RESERVING",
  "PLAYING",
  "CLOSED",
];

type Asked =
  | { readonly action: "create" }
  | { readonly action: "words" | "step" | "name"; readonly gameId: string };

/** The route of a game the request asks for, and the game it names. */
function askedOf(method: string | undefined, path: string): Asked | undefined {
  if (method === "POST" && path === "/api/games") return { action: "create" };
  const match = /^\/api\/games\/([^/]+)\/(words|step|name)$/.exec(path);
  if (match === null) return undefined;
  const [, id = "", what] = match;
  const gameId = decodeURIComponent(id);
  if (what === "words" && method === "PUT") return { action: "words", gameId };
  if (what === "step" && method === "POST") return { action: "step", gameId };
  if (what === "name" && method === "PUT") return { action: "name", gameId };
  return undefined;
}

function settingsOf(value: unknown): GameSettings | undefined {
  const { size, hasFreeCenter, gridCount } = fields(value);
  return typeof size === "number" &&
    typeof hasFreeCenter === "boolean" &&
    typeof gridCount === "number"
    ? { size, hasFreeCenter, gridCount }
    : undefined;
}

function wordsOf(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const words = value.filter(
    (word): word is string => typeof word === "string",
  );
  return words.length === value.length ? words : undefined;
}

function updatesOf(value: unknown): WordUpdate[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const updates: WordUpdate[] = [];
  for (const item of value) {
    const { id, text } = fields(item);
    if (typeof id !== "string" || typeof text !== "string") return undefined;
    updates.push({ id, text });
  }
  return updates;
}

/** The status of a refusal of the game service: its creator alone (R11, R50), a known game. */
function refusalStatus(message: string): number {
  if (message === "Only the creator of the game may do this") return 403;
  if (message === "No such game") return 404;
  return 400;
}

/** The routes of the games of the logged-in creator (R47, R49, R50): create one, named, with
 * the inactivity threshold of the instance, edit its words, rename it, advance its step.
 * Others: false. */
export function gameRoutes(
  auth: AuthService,
  games: GameService,
  sessions: SessionService,
  thresholdMs: number,
): Route {
  return async (req, res) => {
    const asked = askedOf(req.method, pathOf(req));
    if (asked === undefined) return false;
    const sessionId = sessionOf(req);
    const user =
      sessionId === undefined ? null : await auth.verifySession(sessionId);
    if (user === null) {
      send(res, 401, { error: "Not logged in" });
      return true;
    }
    const body = fields(await readJson(req));
    try {
      if (asked.action === "create") {
        const settings = settingsOf(body.settings);
        const words = wordsOf(body.words);
        const { name } = body;
        if (settings === undefined || words === undefined) {
          send(res, 400, { error: "Settings and words are needed" });
        } else if (typeof name !== "string") {
          send(res, 400, { error: "A game has a name of 1 to 60 characters" });
        } else if (words.length > MAX_WORDS) {
          send(res, 400, { error: `At most ${MAX_WORDS} words` });
        } else {
          const game = await games.createGame(
            user.id,
            settings,
            words,
            thresholdMs,
            name,
          );
          const sessionUrl = sessions.generateSessionUrl(game.id);
          send(res, 201, { gameId: game.id, sessionUrl });
        }
      } else if (asked.action === "words") {
        const updates = updatesOf(body.updates);
        if (updates === undefined || updates.length > MAX_WORDS) {
          send(res, 400, {
            error: `At most ${MAX_WORDS} updates, each { id, text }`,
          });
        } else {
          await games.updateWords(user.id, asked.gameId, updates);
          send(res, 200, {});
        }
      } else if (asked.action === "name") {
        if (typeof body.name !== "string") {
          send(res, 400, { error: "A game has a name of 1 to 60 characters" });
        } else {
          await games.renameGame(user.id, asked.gameId, body.name);
          send(res, 200, {});
        }
      } else {
        const status = STEPS.find((step) => step === body.status);
        if (status === undefined) {
          send(res, 400, { error: "A step is needed" });
        } else {
          await games.advanceStatus(user.id, asked.gameId, status);
          send(res, 200, {});
        }
      }
    } catch (error) {
      const message = messageOf(error);
      send(res, refusalStatus(message), { error: message });
    }
    return true;
  };
}
