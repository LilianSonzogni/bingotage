import { describe, expect, it } from "vitest";
import { beforeEach } from "vitest";
import { createSessionService } from "../../src/server/session.ts";

describe("createSessionService", () => {
  let service: ReturnType<typeof createSessionService>;

  beforeEach(() => {
    service = createSessionService();
  });

  describe("generateSessionUrl", () => {
    it("returns a URL matching the pattern /join/[token]?game=[gameId]", () => {
      const gameId = "test-game-123";
      const url = service.generateSessionUrl(gameId);

      expect(url).toMatch(/^\/join\//);
      expect(url).toContain("?game=");
    });

    it("includes the gameId in the URL query parameter", () => {
      const gameId = "my-special-game-456";
      const url = service.generateSessionUrl(gameId);

      expect(url).toContain(`?game=${encodeURIComponent(gameId)}`);
    });

    it("generates a random token for each call with the same gameId", () => {
      const gameId = "same-game-id";
      const url1 = service.generateSessionUrl(gameId);
      const url2 = service.generateSessionUrl(gameId);

      expect(url1).not.toBe(url2);
    });

    it("generates different URLs for different gameIds", () => {
      const gameId1 = "game-a";
      const gameId2 = "game-b";
      const url1 = service.generateSessionUrl(gameId1);
      const url2 = service.generateSessionUrl(gameId2);

      expect(url1).not.toBe(url2);
    });

    it("handles empty gameId", () => {
      const url = service.generateSessionUrl("");
      expect(url).toMatch(/^\/join\//);
      expect(url).toContain("?game=");
    });

    it("handles special characters in gameId", () => {
      const gameId = "game-with-dashes_and_underscores";
      const url = service.generateSessionUrl(gameId);

      expect(url).toMatch(/^\/join\//);
      expect(url).toContain(`?game=${encodeURIComponent(gameId)}`);
    });

    it("returns a URL that is not empty", () => {
      const gameId = "test";
      const url = service.generateSessionUrl(gameId);

      expect(url).toBeDefined();
      expect(url.length).toBeGreaterThan(0);
    });
  });
});
