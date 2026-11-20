// The routes of the link of a game, for its players (R6, R7, R19, R35, R47): the game as the
// viewer may see it, and joining it with a pseudonym. Reserving and marking go through the
// WebSocket (live.ts).
import type { AuthService } from "./auth.ts";
import type { GameService } from "./game.ts";
import {
  cookieOf,
  fields,
  lastingCookie,
  messageOf,
  pathOf,
  readJson,
  send,
  sessionOf,
  type Route,
} from "./http.ts";
import type { Play } from "./play.ts";
import {
  newPlayerToken,
  PLAYER_COOKIE,
  playerIdOf,
  type PlayerStore,
} from "./players.ts";
import type { GameStore } from "./stores.ts";
import { playerView, type Viewer } from "./views.ts";

export interface PlayerRoutesDeps {
  readonly auth: AuthService;
  readonly games: GameService;
  readonly store: GameStore;
  readonly players: PlayerStore;
  readonly play: Play;
}

function statusOf(message: string): number {
  if (message === "No such game") return 404;
  if (message === "Already joined") return 409;
  return 400;
}

/** GET /api/play/:id: the game for its viewer; POST /api/play/:id/join { pseudo }: join it,
 * the cookie of the player set when the browser has none. Others: false. */
export function playerRoutes(deps: PlayerRoutesDeps): Route {
  async function viewerOf(
    gameId: string,
    token: string | undefined,
    sessionId: string | undefined,
  ): Promise<Viewer> {
    const user =
      sessionId === undefined ? null : await deps.auth.verifySession(sessionId);
    const creator =
      user !== null && deps.store.get(gameId)?.creatorId === user.id;
    return {
      ...(token === undefined ? {} : { playerId: playerIdOf(token) }),
      creator,
    };
  }

  return async (req, res) => {
    const match = /^\/api\/play\/([^/]+)(\/join)?$/.exec(pathOf(req));
    if (match === null) return false;
    const gameId = decodeURIComponent(match[1] ?? "");
    const joining = match[2] !== undefined;
    if (req.method !== (joining ? "POST" : "GET")) return false;
    let token = cookieOf(req, PLAYER_COOKIE);
    try {
      if (joining) {
        const { pseudo } = fields(await readJson(req));
        if (typeof pseudo !== "string")
          throw new Error("A pseudonym is needed");
        const fresh = token === undefined;
        token ??= newPlayerToken();
        await deps.play.join(gameId, playerIdOf(token), pseudo);
        if (fresh)
          res.setHeader("Set-Cookie", lastingCookie(PLAYER_COOKIE, token));
        send(res, 201, { pseudo });
        return true;
      }
      if (deps.store.get(gameId) === undefined) throw new Error("No such game");
      await deps.games.checkInactivity(gameId, new Date());
      const viewer = await viewerOf(gameId, token, sessionOf(req));
      const game = await deps.games.getGame(gameId);
      const pseudoOf = (playerId: string) =>
        deps.players.pseudo(gameId, playerId);
      send(res, 200, playerView(game, viewer, pseudoOf));
    } catch (error) {
      const message = messageOf(error);
      send(res, statusOf(message), { error: message });
    }
    return true;
  };
}
