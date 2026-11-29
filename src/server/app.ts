// The services of the server on its SQLite file, and its routes: the accounts (L1, L5), the
// games of the creator (L2, L5, L6), the link of the players and the WebSocket of play (L3).
import { chmodSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { sqliteAccessLog, type AccessLog } from "./access-log.ts";
import { accountRoutes } from "./account-routes.ts";
import { sqliteAccountStore } from "./accounts-store.ts";
import { authRoutes } from "./auth-routes.ts";
import { createAuthService, type Registration } from "./auth.ts";
import { creatorRoutes } from "./creator-routes.ts";
import { gameRoutes } from "./game-routes.ts";
import { createGameService } from "./game.ts";
import { sqliteGameStore } from "./games-store.ts";
import type { Route } from "./http.ts";
import { sqliteLinks } from "./links.ts";
import { loginThrottle, rateLimit, throttled } from "./limits.ts";
import { createLive, type Live } from "./live.ts";
import { observed, sweep } from "./observed.ts";
import { createPlay } from "./play.ts";
import { playerRoutes } from "./player-routes.ts";
import { sqlitePlayers } from "./players.ts";

export interface App {
  readonly db: DatabaseSync;
  /** The routes, in the order they are tried. */
  readonly routes: readonly Route[];
  readonly live: Live;
  readonly log: AccessLog;
  /** Close the watched games idle too long, and tell their pages (R15); purge the log. */
  sweep(): Promise<void>;
}

/** The settings of an instance (R16): the inactivity before a game closes, the retention of
 * the access log, whether a reverse proxy gives the address of the requests, whether anyone
 * may create an account. */
export interface Settings {
  readonly thresholdMs: number;
  readonly logRetentionDays: number;
  readonly trustProxy: boolean;
  readonly registration: Registration;
}

/** The server on the SQLite file `database`, readable by its user alone. */
export function openApp(database: string, settings: Settings): App {
  const db = new DatabaseSync(database);
  if (database !== ":memory:") chmodSync(database, 0o600);
  const accounts = sqliteAccountStore(db);
  const auth = throttled(
    createAuthService(accounts, settings.registration),
    loginThrottle(),
  );
  const store = sqliteGameStore(db);
  const games = createGameService(store);
  const links = sqliteLinks(db);
  const players = sqlitePlayers(db);
  const play = createPlay({ games, store, players });
  const live = createLive({
    auth,
    store,
    players,
    play,
    allow: rateLimit(20, 5),
  });
  const log = sqliteAccessLog(
    db,
    settings.logRetentionDays,
    settings.trustProxy,
  );
  const forget = (gameId: string): void => {
    players.removeGame(gameId);
    links.remove(gameId);
    live.notify(gameId, { type: "status", status: "CLOSED" });
  };
  const pseudoOf = (gameId: string) => (playerId: string) =>
    players.pseudo(gameId, playerId);
  return {
    db,
    live,
    log,
    routes: [
      authRoutes(auth),
      accountRoutes({ auth, accounts, store, forget }),
      gameRoutes(
        auth,
        observed(games, live.notify),
        links,
        settings.thresholdMs,
      ),
      creatorRoutes({ auth, games, store, links, pseudoOf }),
      playerRoutes({ auth, games, store, players, play }),
    ],
    sweep: async () => {
      log.purge();
      await sweep(live.watched(), games, store, live.notify);
    },
  };
}
