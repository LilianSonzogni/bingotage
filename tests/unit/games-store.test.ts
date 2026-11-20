import { describe, it, expect, beforeEach } from "vitest";
import { sqliteGameStore } from "../../src/server/games-store.ts";
import { DatabaseSync } from "node:sqlite";

const now = Date.now();
const threshold = 86400000;

function makeGame(
  id: string,
  creatorId: string,
  status: "VIEWING" | "RESERVING" | "PLAYING" | "CLOSED",
) {
  return {
    id,
    creatorId,
    status,
    settings: { size: 5, hasFreeCenter: true, gridCount: 10 },
    grids: [],
    words: [],
    lastActivity: now,
    inactivityThresholdMs: threshold,
  };
}

describe("sqliteGameStore", () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = new DatabaseSync(":memory:");
  });

  describe("save", () => {
    it("adds a game", async () => {
      const store = sqliteGameStore(db);
      await store.save(makeGame("g1", "c1", "VIEWING"));
      const found = await store.get("g1");
      if (!found) throw new Error("not found");
      expect(found.id).toBe("g1");
      expect(found.creatorId).toBe("c1");
    });

    it("persists across store instances", async () => {
      await sqliteGameStore(db).save(makeGame("g2", "c2", "RESERVING"));
      const found = await sqliteGameStore(db).get("g2");
      if (!found) throw new Error("not found");
      expect(found.id).toBe("g2");
    });
  });

  describe("get", () => {
    it("retrieves a game by id", async () => {
      const store = sqliteGameStore(db);
      await store.save(makeGame("g1", "c1", "PLAYING"));
      const found = await store.get("g1");
      if (!found) throw new Error("not found");
      expect(found.id).toBe("g1");
      expect(found.creatorId).toBe("c1");
    });

    it("returns undefined for unknown id", async () => {
      expect(await sqliteGameStore(db).get("unknown")).toBeUndefined();
    });
  });

  describe("byCreator", () => {
    it("returns games for a creator", async () => {
      const store = sqliteGameStore(db);
      await store.save(makeGame("g1", "c1", "VIEWING"));
      await store.save(makeGame("g2", "c2", "VIEWING"));
      const games = await store.byCreator("c1");
      expect(games).toHaveLength(1);
      const first = games[0];
      if (!first) throw new Error("game not found");
      expect(first.id).toBe("g1");
    });
  });

  describe("remove", () => {
    it("deletes a game", async () => {
      const store = sqliteGameStore(db);
      await store.save(makeGame("g1", "c1", "VIEWING"));
      await store.remove("g1");
      expect(await store.get("g1")).toBeUndefined();
    });
  });
});
