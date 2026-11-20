import type { GameStore, StoredGame, GameStep } from "./stores.ts";
import type { DatabaseSync } from "node:sqlite";

interface GameSettings {
  size: number;
  hasFreeCenter: boolean;
  gridCount: number;
}

export function sqliteGameStore(_db: DatabaseSync): GameStore {
  const db = _db;

  db.exec(`
    CREATE TABLE IF NOT EXISTS games (
      id TEXT PRIMARY KEY,
      creatorId TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'VIEWING',
      settings JSON NOT NULL,
      lastActivity INTEGER NOT NULL,
      inactivityThresholdMs INTEGER NOT NULL
    )
  `);
  // The name of a game came after the first bases: their table gets its column.
  const columns = db.prepare("PRAGMA table_info(games)").all();
  if (!columns.some((column) => column.name === "name")) {
    db.exec("ALTER TABLE games ADD COLUMN name TEXT");
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS grids (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gameId TEXT NOT NULL,
      data JSON NOT NULL,
      FOREIGN KEY (gameId) REFERENCES games(id) ON DELETE CASCADE
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS words (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gameId TEXT NOT NULL,
      data JSON NOT NULL,
      FOREIGN KEY (gameId) REFERENCES games(id) ON DELETE CASCADE
    )
  `);

  const save = (game: StoredGame): void => {
    const stmt = db.prepare(
      "INSERT OR REPLACE INTO games (id, creatorId, status, settings, lastActivity, inactivityThresholdMs, name) VALUES (?, ?, ?, ?, ?, ?, ?)",
    );
    stmt.run(
      game.id,
      game.creatorId,
      game.status,
      JSON.stringify(game.settings),
      game.lastActivity,
      game.inactivityThresholdMs,
      game.name ?? null,
    );

    const delGrids = db.prepare("DELETE FROM grids WHERE gameId = ?");
    delGrids.run(game.id);
    const delWords = db.prepare("DELETE FROM words WHERE gameId = ?");
    delWords.run(game.id);

    const gridStmt = db.prepare(
      "INSERT INTO grids (gameId, data) VALUES (?, ?)",
    );
    for (const grid of game.grids) {
      gridStmt.run(game.id, JSON.stringify(grid));
    }

    const wordStmt = db.prepare(
      "INSERT INTO words (gameId, data) VALUES (?, ?)",
    );
    for (const word of game.words) {
      wordStmt.run(game.id, JSON.stringify(word));
    }
  };

  const get = (id: string): StoredGame | undefined => {
    const stmt = db.prepare(
      "SELECT id, creatorId, status, settings, lastActivity, inactivityThresholdMs, name FROM games WHERE id = ?",
    );
    const row = stmt.get(id) as Record<string, unknown> | undefined;
    if (row === undefined) return undefined;

    const gridsStmt = db.prepare("SELECT data FROM grids WHERE gameId = ?");
    const gridRows = gridsStmt.all(id) as Record<string, unknown>[];
    const grids = gridRows.map((r) => JSON.parse(r.data as string));

    const wordsStmt = db.prepare("SELECT data FROM words WHERE gameId = ?");
    const wordRows = wordsStmt.all(id) as Record<string, unknown>[];
    const words = wordRows.map((r) => JSON.parse(r.data as string));

    return {
      id: row.id as string,
      ...(typeof row.name === "string" ? { name: row.name } : {}),
      creatorId: row.creatorId as string,
      status: row.status as GameStep,
      settings: JSON.parse(row.settings as string) as GameSettings,
      grids,
      words,
      lastActivity: row.lastActivity as number,
      inactivityThresholdMs: row.inactivityThresholdMs as number,
    };
  };

  const byCreator = (creatorId: string): StoredGame[] => {
    const stmt = db.prepare(
      "SELECT id, creatorId, status, settings, lastActivity, inactivityThresholdMs, name FROM games WHERE creatorId = ?",
    );
    const rows = stmt.all(creatorId) as Record<string, unknown>[];

    const games: StoredGame[] = [];
    for (const row of rows) {
      const gameId = row.id as string;
      const gridsStmt = db.prepare("SELECT data FROM grids WHERE gameId = ?");
      const gridRows = gridsStmt.all(gameId) as Record<string, unknown>[];
      const grids = gridRows.map((r) => JSON.parse(r.data as string));

      const wordsStmt = db.prepare("SELECT data FROM words WHERE gameId = ?");
      const wordRows = wordsStmt.all(gameId) as Record<string, unknown>[];
      const words = wordRows.map((r) => JSON.parse(r.data as string));

      games.push({
        id: gameId,
        ...(typeof row.name === "string" ? { name: row.name } : {}),
        creatorId: row.creatorId as string,
        status: row.status as GameStep,
        settings: JSON.parse(row.settings as string) as GameSettings,
        grids,
        words,
        lastActivity: row.lastActivity as number,
        inactivityThresholdMs: row.inactivityThresholdMs as number,
      });
    }
    return games;
  };

  const remove = (id: string): void => {
    const delGrids = db.prepare("DELETE FROM grids WHERE gameId = ?");
    delGrids.run(id);
    const delWords = db.prepare("DELETE FROM words WHERE gameId = ?");
    delWords.run(id);
    const stmt = db.prepare("DELETE FROM games WHERE id = ?");
    stmt.run(id);
  };

  return { save, get, byCreator, remove };
}
