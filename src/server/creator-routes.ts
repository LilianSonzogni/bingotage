// The routes where the creator reads their games: the list, and one game whole (R9, R11, R52).
// A game past its inactivity threshold is closed before it is shown (R15).
import type { AuthService } from "./auth.ts";
import type { GameService } from "./game.ts";
import { pathOf, send, sessionOf, type Route } from "./http.ts";
import type { SessionService } from "./session.ts";
import type { GameStore } from "./stores.ts";
import { creatorView, summaryOf, type PseudoOf } from "./views.ts";

export interface CreatorRoutesDeps {
  readonly auth: AuthService;
  readonly games: GameService;
  readonly store: GameStore;
  readonly links: SessionService;
  /** The pseudonym of a player of a game. */
  readonly pseudoOf: (gameId: string) => PseudoOf;
}

/** GET /api/games: the games of the creator, the latest first; GET /api/games/:id: one of
 * them. 401 without a session, 403 for the game of another creator, 404 for no game. */
export function creatorRoutes(deps: CreatorRoutesDeps): Route {
  return async (req, res) => {
    if (req.method !== "GET") return false;
    const path = pathOf(req);
    const one = /^\/api\/games\/([^/]+)$/.exec(path);
    if (path !== "/api/games" && one === null) return false;
    const sessionId = sessionOf(req);
    const user =
      sessionId === undefined ? null : await deps.auth.verifySession(sessionId);
    if (user === null) {
      send(res, 401, { error: "Not logged in" });
      return true;
    }
    const now = new Date();
    if (one === null) {
      for (const game of deps.store.byCreator(user.id)) {
        await deps.games.checkInactivity(game.id, now);
      }
      const games = deps.store
        .byCreator(user.id)
        .sort((a, b) => b.lastActivity - a.lastActivity)
        .map(summaryOf);
      send(res, 200, games);
      return true;
    }
    const gameId = decodeURIComponent(one[1] ?? "");
    const stored = deps.store.get(gameId);
    if (stored === undefined) {
      send(res, 404, { error: "No such game" });
    } else if (stored.creatorId !== user.id) {
      send(res, 403, { error: "Only the creator of the game may do this" });
    } else {
      await deps.games.checkInactivity(gameId, now);
      const game = await deps.games.getGame(gameId);
      const joinUrl = deps.links.generateSessionUrl(gameId);
      send(res, 200, creatorView(game, joinUrl, deps.pseudoOf(gameId)));
    }
    return true;
  };
}
