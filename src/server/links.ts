// The link the players of a game join with (R47): made once, with its random token, and kept in
// SQLite, so that the creator shares the same link from one visit, or one restart, to the next.
import type { DatabaseSync } from "node:sqlite";

import { createSessionService, type SessionService } from "./session.ts";

export interface LinkService extends SessionService {
  /** The link of the game: the one it has, or a new one, kept. */
  generateSessionUrl(gameId: string): string;
  /** Forget the link of a game deleted. */
  remove(gameId: string): void;
}

/** The links of the games in the SQLite base `db`, made by `maker` (a random token each). */
export function sqliteLinks(
  db: DatabaseSync,
  maker: SessionService = createSessionService(),
): LinkService {
  db.exec(
    "CREATE TABLE IF NOT EXISTS links (gameId TEXT PRIMARY KEY, url TEXT NOT NULL)",
  );
  const select = db.prepare("SELECT url FROM links WHERE gameId = ?");
  const insert = db.prepare("INSERT INTO links (gameId, url) VALUES (?, ?)");
  const remove = db.prepare("DELETE FROM links WHERE gameId = ?");
  return {
    generateSessionUrl(gameId) {
      const row = select.get(gameId);
      if (row !== undefined && typeof row.url === "string") return row.url;
      const url = maker.generateSessionUrl(gameId);
      insert.run(gameId, url);
      return url;
    },
    remove(gameId) {
      remove.run(gameId);
    },
  };
}
