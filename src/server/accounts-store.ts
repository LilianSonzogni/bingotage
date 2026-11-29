import type { AccountStore, StoredAccount } from "./stores.ts";
import type { DatabaseSync } from "node:sqlite";

function parseAccountRow(
  row: Record<string, unknown> | undefined,
): StoredAccount | undefined {
  if (row === undefined) return undefined;
  return {
    id: row.id as string,
    identifier: row.identifier as string,
    passwordHash: row.passwordHash as string,
    salt: row.salt as string,
  };
}

export function sqliteAccountStore(_db: DatabaseSync): AccountStore {
  const db = _db;

  // Initialize the accounts table
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      identifier TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      salt TEXT NOT NULL
    )
  `);

  const save = (account: StoredAccount): void => {
    const stmt = db.prepare(
      "INSERT OR REPLACE INTO accounts (id, identifier, passwordHash, salt) VALUES (?, ?, ?, ?)",
    );
    stmt.run(
      account.id,
      account.identifier,
      account.passwordHash,
      account.salt,
    );
  };

  const byId = (id: string): StoredAccount | undefined => {
    const stmt = db.prepare(
      "SELECT id, identifier, passwordHash, salt FROM accounts WHERE id = ?",
    );
    const row = stmt.get(id) as Record<string, unknown> | undefined;
    return parseAccountRow(row);
  };

  const byIdentifier = (identifier: string): StoredAccount | undefined => {
    const stmt = db.prepare(
      "SELECT id, identifier, passwordHash, salt FROM accounts WHERE identifier = ?",
    );
    const row = stmt.get(identifier) as Record<string, unknown> | undefined;
    return parseAccountRow(row);
  };

  const remove = (id: string): void => {
    const stmt = db.prepare("DELETE FROM accounts WHERE id = ?");
    stmt.run(id);
  };

  const count = (): number => {
    const row = db.prepare("SELECT COUNT(*) AS n FROM accounts").get() as {
      n: number;
    };
    return Number(row.n);
  };

  return { save, byId, byIdentifier, remove, count };
}
