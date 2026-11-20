// The players of the games, without an account (R6): the browser of a player keeps a random
// token in an HttpOnly cookie; the server keeps only its hash, which a reserved grid names,
// with the pseudonym of the player in each game they joined.
import { createHash, randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

/** The HttpOnly cookie of a player, the same for every game of the browser. */
export const PLAYER_COOKIE = "player";

export interface PlayerStore {
  /** Add the player `playerId` to the game, with their pseudonym. */
  add(gameId: string, playerId: string, pseudo: string): void;
  /** The pseudonym of the player in the game, if they joined it. */
  pseudo(gameId: string, playerId: string): string | undefined;
  /** Forget the players of a game deleted. */
  removeGame(gameId: string): void;
}

/** A new token for the cookie of a player. */
export function newPlayerToken(): string {
  return randomBytes(32).toString("hex");
}

/** The identifier of a player in the games: the hash of their token, never the token. */
export function playerIdOf(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sqlitePlayers(db: DatabaseSync): PlayerStore {
  db.exec(`CREATE TABLE IF NOT EXISTS players (
    gameId TEXT NOT NULL,
    playerId TEXT NOT NULL,
    pseudo TEXT NOT NULL,
    PRIMARY KEY (gameId, playerId)
  )`);
  const insert = db.prepare(
    "INSERT INTO players (gameId, playerId, pseudo) VALUES (?, ?, ?)",
  );
  const select = db.prepare(
    "SELECT pseudo FROM players WHERE gameId = ? AND playerId = ?",
  );
  const remove = db.prepare("DELETE FROM players WHERE gameId = ?");
  return {
    add: (gameId, playerId, pseudo) =>
      void insert.run(gameId, playerId, pseudo),
    pseudo: (gameId, playerId) => {
      const row = select.get(gameId, playerId);
      return row !== undefined && typeof row.pseudo === "string"
        ? row.pseudo
        : undefined;
    },
    removeGame: (gameId) => void remove.run(gameId),
  };
}
