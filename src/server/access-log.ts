// The access log (R16, R22, R41, R45): the only data with a retention period, 30 days unless the
// instance says otherwise. It keeps the time, the method, the path without its query and with
// the identifiers of games and links masked, the status and the address with its last part
// masked: never a password, a word or a pseudonym.
import type { IncomingMessage, ServerResponse } from "node:http";
import type { DatabaseSync } from "node:sqlite";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The address of a request, its last part masked: 203.0.113.0, 2001:db8:85a3::. */
export function maskAddress(address: string): string {
  const ipv4 = /^(?:::ffff:)?(\d+\.\d+\.\d+)\.\d+$/i.exec(address);
  if (ipv4 !== null) return `${ipv4[1] ?? ""}.0`;
  if (address.includes(":")) {
    const groups = address.split("::")[0]?.split(":") ?? [];
    return `${groups.slice(0, 3).join(":")}::`;
  }
  return "";
}

/** The path of a request, without its query, the identifiers in it masked. */
export function maskPath(url: string): string {
  const path = new URL(url, "http://localhost").pathname;
  return path.replace(/^\/(api\/games|api\/play|games|join)\/[^/]+/, "/$1/:id");
}

export interface AccessLog {
  /** Write the request in the log once it is answered. */
  record(req: IncomingMessage, res: ServerResponse): void;
  /** Delete the lines older than the retention period. */
  purge(now?: number): void;
}

/** The log in the SQLite base `db`; `trustProxy`: read the address from X-Forwarded-For. */
export function sqliteAccessLog(
  db: DatabaseSync,
  retentionDays: number,
  trustProxy = false,
): AccessLog {
  db.exec(`CREATE TABLE IF NOT EXISTS access_log (
    time INTEGER NOT NULL,
    method TEXT NOT NULL,
    path TEXT NOT NULL,
    status INTEGER NOT NULL,
    address TEXT NOT NULL
  )`);
  db.exec("CREATE INDEX IF NOT EXISTS access_log_time ON access_log (time)");
  const insert = db.prepare(
    "INSERT INTO access_log (time, method, path, status, address) VALUES (?, ?, ?, ?, ?)",
  );
  const purge = db.prepare("DELETE FROM access_log WHERE time < ?");
  return {
    record(req, res) {
      res.once("finish", () => {
        const forwarded = trustProxy
          ? String(req.headers["x-forwarded-for"] ?? "")
              .split(",")[0]
              ?.trim()
          : undefined;
        const address = forwarded || (req.socket.remoteAddress ?? "");
        insert.run(
          Date.now(),
          req.method ?? "",
          maskPath(req.url ?? "/"),
          res.statusCode,
          maskAddress(address),
        );
      });
    },
    purge(now = Date.now()) {
      purge.run(now - retentionDays * DAY_MS);
    },
  };
}
