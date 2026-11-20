import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { sqliteLinks } from "../../src/server/links.ts";

describe("the link of the players of a game (R47)", () => {
  it("is made once with a random token, then the same for its game", () => {
    const links = sqliteLinks(new DatabaseSync(":memory:"));
    const first = links.generateSessionUrl("g1");
    expect(first).toMatch(/^\/join\/[0-9a-f-]{36}\?game=g1$/);
    expect(links.generateSessionUrl("g1")).toBe(first);
    expect(links.generateSessionUrl("g2")).not.toBe(first);
  });

  it("survives a restart, and is forgotten with its game", () => {
    const dir = mkdtempSync(join(tmpdir(), "bingo-links-"));
    try {
      const file = join(dir, "links.sqlite");
      const db = new DatabaseSync(file);
      const url = sqliteLinks(db).generateSessionUrl("g1");
      db.close();
      const again = new DatabaseSync(file);
      const links = sqliteLinks(again);
      expect(links.generateSessionUrl("g1")).toBe(url);
      links.remove("g1");
      expect(links.generateSessionUrl("g1")).not.toBe(url);
      again.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
