import { describe, it, expect, beforeEach } from "vitest";
import { sqliteAccountStore } from "../../src/server/accounts-store.ts";
import { DatabaseSync } from "node:sqlite";

describe("sqliteAccountStore", () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = new DatabaseSync(":memory:");
  });

  describe("save", () => {
    it("adds an account", async () => {
      const store = sqliteAccountStore(db);
      await store.save({
        id: "a1",
        identifier: "user1",
        passwordHash: "h1",
        salt: "s1",
      });
      const found = await store.byIdentifier("user1");
      if (!found) throw new Error("not found");
      expect(found.identifier).toBe("user1");
      expect(found.passwordHash).toBe("h1");
      expect(found.salt).toBe("s1");
    });

    it("persists across store instances", async () => {
      await sqliteAccountStore(db).save({
        id: "a2",
        identifier: "user2",
        passwordHash: "h2",
        salt: "s2",
      });
      const found = await sqliteAccountStore(db).byIdentifier("user2");
      if (!found) throw new Error("not found");
      expect(found.identifier).toBe("user2");
    });
  });

  describe("byId", () => {
    it("retrieves an account by id", async () => {
      const store = sqliteAccountStore(db);
      await store.save({
        id: "a1",
        identifier: "user1",
        passwordHash: "h1",
        salt: "s1",
      });
      const found = await store.byId("a1");
      if (!found) throw new Error("not found");
      expect(found.identifier).toBe("user1");
    });

    it("returns undefined for unknown id", async () => {
      expect(await sqliteAccountStore(db).byId("unknown")).toBeUndefined();
    });
  });

  describe("byIdentifier", () => {
    it("retrieves an account by identifier", async () => {
      const store = sqliteAccountStore(db);
      await store.save({
        id: "a1",
        identifier: "user1",
        passwordHash: "h1",
        salt: "s1",
      });
      const found = await store.byIdentifier("user1");
      if (!found) throw new Error("not found");
      expect(found.identifier).toBe("user1");
    });

    it("returns undefined for unknown identifier", async () => {
      expect(
        await sqliteAccountStore(db).byIdentifier("unknown"),
      ).toBeUndefined();
    });
  });

  describe("remove", () => {
    it("deletes an account", async () => {
      const store = sqliteAccountStore(db);
      await store.save({
        id: "a1",
        identifier: "user1",
        passwordHash: "h1",
        salt: "s1",
      });
      await store.remove("a1");
      expect(await store.byId("a1")).toBeUndefined();
    });
  });
});
