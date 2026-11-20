import { EventEmitter } from "node:events";
import type { IncomingMessage, ServerResponse } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import {
  maskAddress,
  maskPath,
  sqliteAccessLog,
} from "../../src/server/access-log.ts";

const DAY = 86_400_000;

/** A request answered `status`, from `address`. */
function answered(
  url: string,
  status: number,
  address: string,
  forwarded?: string,
) {
  const req = {
    method: "GET",
    url,
    headers: forwarded === undefined ? {} : { "x-forwarded-for": forwarded },
    socket: { remoteAddress: address },
  } as unknown as IncomingMessage;
  const res = Object.assign(new EventEmitter(), { statusCode: status });
  return {
    req,
    res: res as unknown as ServerResponse,
    finish: () => res.emit("finish"),
  };
}

function rows(db: DatabaseSync): Record<string, unknown>[] {
  return db
    .prepare("SELECT method, path, status, address FROM access_log")
    .all();
}

describe("the access log (R41, constraints of the specification)", () => {
  it("masks the last part of an address", () => {
    expect(maskAddress("203.0.113.77")).toBe("203.0.113.0");
    expect(maskAddress("::ffff:192.168.1.20")).toBe("192.168.1.0");
    expect(maskAddress("2001:db8:85a3:8d3:1319:8a2e:370:7348")).toBe(
      "2001:db8:85a3::",
    );
    expect(maskAddress("::1")).toBe("::");
  });

  it("keeps the path without its query, the identifiers of games and links masked", () => {
    expect(maskPath("/api/games/0b7c-41/words?x=1")).toBe(
      "/api/games/:id/words",
    );
    expect(maskPath("/join/9f1e?game=0b7c")).toBe("/join/:id");
    expect(maskPath("/api/play/0b7c/join")).toBe("/api/play/:id/join");
    expect(maskPath("/games/0b7c")).toBe("/games/:id");
    expect(maskPath("/api/auth/login")).toBe("/api/auth/login");
  });

  it("writes each request once answered: never its body, its address masked", () => {
    const db = new DatabaseSync(":memory:");
    const log = sqliteAccessLog(db, 30);
    const { req, res, finish } = answered(
      "/api/games/abc?secret=1",
      200,
      "203.0.113.77",
    );
    log.record(req, res);
    expect(rows(db)).toEqual([]);
    finish();
    expect(rows(db)).toEqual([
      {
        method: "GET",
        path: "/api/games/:id",
        status: 200,
        address: "203.0.113.0",
      },
    ]);
  });

  it("reads X-Forwarded-For only behind a trusted proxy", () => {
    const db = new DatabaseSync(":memory:");
    const trusting = sqliteAccessLog(db, 30, true);
    const proxied = answered("/", 200, "127.0.0.1", "198.51.100.9, 10.0.0.1");
    trusting.record(proxied.req, proxied.res);
    proxied.finish();
    const direct = sqliteAccessLog(db, 30, false);
    const spoofed = answered("/", 200, "203.0.113.5", "198.51.100.9");
    direct.record(spoofed.req, spoofed.res);
    spoofed.finish();
    expect(rows(db).map((row) => row.address)).toEqual([
      "198.51.100.0",
      "203.0.113.0",
    ]);
  });

  it("deletes the lines older than its retention, and those only (R16, R45)", () => {
    const db = new DatabaseSync(":memory:");
    const log = sqliteAccessLog(db, 30);
    const insert = db.prepare(
      "INSERT INTO access_log VALUES (?, 'GET', '/', 200, '')",
    );
    const now = Date.now();
    insert.run(now - 31 * DAY);
    insert.run(now - 29 * DAY);
    log.purge(now);
    expect(db.prepare("SELECT time FROM access_log").all()).toEqual([
      { time: now - 29 * DAY },
    ]);
  });
});
