// What the creator deletes, at once (R22, R35): one of their games, or their account with all its
// games. The access log stays: it ends at the end of its own retention period (R16, R41).
import type { AuthService } from "./auth.ts";
import {
  clearedSessionCookie,
  fields,
  pathOf,
  readJson,
  send,
  sessionOf,
  type Route,
} from "./http.ts";
import type { AccountStore, GameStore } from "./stores.ts";

export interface AccountRoutesDeps {
  readonly auth: AuthService;
  readonly accounts: AccountStore;
  readonly store: GameStore;
  /** Forget what else a game has: its players, its link, its open pages. */
  readonly forget: (gameId: string) => void;
}

/** DELETE /api/games/:id (its creator only), DELETE /api/user/current { password }. */
export function accountRoutes(deps: AccountRoutesDeps): Route {
  const removeGame = (gameId: string): void => {
    deps.store.remove(gameId);
    deps.forget(gameId);
  };
  return async (req, res) => {
    if (req.method !== "DELETE") return false;
    const path = pathOf(req);
    const game = /^\/api\/games\/([^/]+)$/.exec(path);
    if (game === null && path !== "/api/user/current") return false;
    const sessionId = sessionOf(req);
    const user =
      sessionId === undefined ? null : await deps.auth.verifySession(sessionId);
    if (user === null) {
      send(res, 401, { error: "Not logged in" });
      return true;
    }
    if (game !== null) {
      const gameId = decodeURIComponent(game[1] ?? "");
      const stored = deps.store.get(gameId);
      if (stored === undefined) send(res, 404, { error: "No such game" });
      else if (stored.creatorId !== user.id)
        send(res, 403, { error: "Only the creator of the game may do this" });
      else {
        removeGame(gameId);
        send(res, 204);
      }
      return true;
    }
    // The password again: a session left open is not enough to delete an account.
    const { password } = fields(await readJson(req));
    try {
      if (typeof password !== "string") throw new Error("Invalid credentials");
      const check = await deps.auth.login(user.identifier, password);
      await deps.auth.logout?.(check.sessionId);
    } catch {
      send(res, 403, { error: "Invalid credentials" });
      return true;
    }
    for (const owned of deps.store.byCreator(user.id)) removeGame(owned.id);
    deps.accounts.remove(user.id);
    await deps.auth.logout?.(sessionId ?? "");
    res.setHeader("Set-Cookie", clearedSessionCookie());
    send(res, 204);
    return true;
  };
}
