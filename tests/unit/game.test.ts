import { describe, expect, it, beforeEach } from "vitest";
import { createGameService } from "../../src/server/game.ts";

describe("parseWords", () => {
  let service: ReturnType<typeof createGameService>;

  beforeEach(() => {
    service = createGameService();
  });

  it("parses newline-delimited words", () => {
    const input = "word1\nword2\n\nword3";
    const result = service.parseWords(input);
    expect(result).toEqual(["word1", "word2", "word3"]);
  });
});

describe("createGame", () => {
  let service: ReturnType<typeof createGameService>;

  beforeEach(() => {
    service = createGameService();
  });

  it("rejects if grid size >= 15", async () => {
    await expect(
      service.createGame(
        "creator-1",
        { size: 15, hasFreeCenter: false, gridCount: 10 },
        Array.from({ length: 225 }, (_, i) => `w${i}`),
        24 * 60 * 60 * 1000,
      ),
    ).rejects.toThrow();
  });

  it("rejects if grid count > 60", async () => {
    await expect(
      service.createGame(
        "creator-1",
        { size: 4, hasFreeCenter: false, gridCount: 61 },
        Array.from({ length: 16 }, (_, i) => `w${i}`),
        24 * 60 * 60 * 1000,
      ),
    ).rejects.toThrow();
  });

  it("rejects if word count is below minimum", async () => {
    await expect(
      service.createGame(
        "creator-1",
        { size: 4, hasFreeCenter: false, gridCount: 5 },
        ["a", "b"],
        24 * 60 * 60 * 1000,
      ),
    ).rejects.toThrow();
  });

  it("rejects if any word exceeds 50 characters", async () => {
    await expect(
      service.createGame(
        "creator-1",
        { size: 4, hasFreeCenter: false, gridCount: 5 },
        Array.from({ length: 16 }, () => "a".repeat(51)),
        24 * 60 * 60 * 1000,
      ),
    ).rejects.toThrow();
  });

  it("returns a game with correct settings and grids", async () => {
    const result = await service.createGame(
      "creator-1",
      { size: 4, hasFreeCenter: false, gridCount: 5 },
      Array.from({ length: 16 }, (_, i) => `word${i}`),
      24 * 60 * 60 * 1000,
    );

    expect(result.status).toBe("VIEWING");
    expect(result.settings.size).toBe(4);
    expect(result.settings.hasFreeCenter).toBe(false);
    expect(result.settings.gridCount).toBe(5);
    expect(result.grids).toBeDefined();
    expect(result.words).toBeDefined();
    expect(result.lastActivity).toBeDefined();
    expect(result.inactivityThresholdMs).toBe(24 * 60 * 60 * 1000);
  });

  it("returns a game with free center cell when enabled", async () => {
    const result = await service.createGame(
      "creator-1",
      { size: 3, hasFreeCenter: true, gridCount: 5 },
      Array.from({ length: 9 }, (_, i) => `word${i}`),
      24 * 60 * 60 * 1000,
    );

    expect(result.settings.hasFreeCenter).toBe(true);
  });
});

describe("updateWords", () => {
  let service: ReturnType<typeof createGameService>;
  let game: Awaited<ReturnType<typeof service.createGame>>;

  beforeEach(async () => {
    service = createGameService();
    game = await service.createGame(
      "creator-1",
      { size: 3, hasFreeCenter: false, gridCount: 5 },
      Array.from({ length: 9 }, (_, i) => `word${i}`),
      24 * 60 * 60 * 1000,
    );
  });

  it("modifies text of existing word by ID", async () => {
    await service.updateWords("creator-1", game.id, [
      { id: "word0", text: "updated-word0" },
    ]);

    const updatedGame = await service.getGame(game.id);
    expect(updatedGame.words[0].text).toBe("updated-word0");
  });

  it("adds a new word by ID", async () => {
    await service.updateWords("creator-1", game.id, [
      { id: "new-word", text: "brand-new" },
    ]);

    const updatedGame = await service.getGame(game.id);
    expect(updatedGame.words.some((w) => w.id === "new-word")).toBe(true);
  });

  it("rejects if removing a word used in any grid", async () => {
    await expect(
      service.updateWords("creator-1", game.id, [{ id: "word0", text: "" }]),
    ).rejects.toThrow();
  });

  it("rejects if any updated word exceeds 50 characters", async () => {
    await expect(
      service.updateWords("creator-1", game.id, [
        { id: "word0", text: "a".repeat(51) },
      ]),
    ).rejects.toThrow();
  });

  it("rejects if word count falls below minimum", async () => {
    await expect(
      service.updateWords("creator-1", game.id, [{ id: "word0", text: "" }]),
    ).rejects.toThrow();
  });

  it("rejects if caller is not the creator", async () => {
    await expect(
      service.updateWords("other-user", game.id, [
        { id: "word0", text: "updated" },
      ]),
    ).rejects.toThrow();
  });
});

describe("reserveGrid", () => {
  let service: ReturnType<typeof createGameService>;
  let game: Awaited<ReturnType<typeof service.createGame>>;

  beforeEach(async () => {
    service = createGameService();
    game = await service.createGame(
      "creator-1",
      { size: 4, hasFreeCenter: false, gridCount: 5 },
      Array.from({ length: 16 }, (_, i) => `word${i}`),
      24 * 60 * 60 * 1000,
    );
  });

  it("returns a grid ID when successful", async () => {
    const result = await service.reserveGrid(game.id, "player-1");
    expect(typeof result).toBe("string");
  });

  it("rejects if player has already reserved a grid", async () => {
    await service.reserveGrid(game.id, "player-1");

    await expect(service.reserveGrid(game.id, "player-1")).rejects.toThrow();
  });

  it("rejects if reservations reach gridCount", async () => {
    for (let i = 0; i < 5; i++) {
      await service.reserveGrid(game.id, `player-${i}`);
    }

    await expect(service.reserveGrid(game.id, "player-6")).rejects.toThrow();
  });
});

describe("advanceStatus", () => {
  let service: ReturnType<typeof createGameService>;
  let game: Awaited<ReturnType<typeof service.createGame>>;

  beforeEach(async () => {
    service = createGameService();
    game = await service.createGame(
      "creator-1",
      { size: 4, hasFreeCenter: false, gridCount: 5 },
      Array.from({ length: 16 }, (_, i) => `word${i}`),
      24 * 60 * 60 * 1000,
    );
  });

  it("allows sequence VIEWING -> RESERVING -> PLAYING -> CLOSED", async () => {
    await service.advanceStatus("creator-1", game.id, "RESERVING");
    const gameAfterReserving = await service.getGame(game.id);
    expect(gameAfterReserving.status).toBe("RESERVING");

    await service.advanceStatus("creator-1", game.id, "PLAYING");
    const gameAfterPlaying = await service.getGame(game.id);
    expect(gameAfterPlaying.status).toBe("PLAYING");

    await service.advanceStatus("creator-1", game.id, "CLOSED");
    const gameAfterClosed = await service.getGame(game.id);
    expect(gameAfterClosed.status).toBe("CLOSED");
  });

  it("rejects skipping a step (e.g., VIEWING -> PLAYING)", async () => {
    await expect(
      service.advanceStatus("creator-1", game.id, "PLAYING"),
    ).rejects.toThrow();
  });

  it("rejects if caller is not the creator", async () => {
    await expect(
      service.advanceStatus("other-user", game.id, "RESERVING"),
    ).rejects.toThrow();
  });
});

describe("getGame", () => {
  let service: ReturnType<typeof createGameService>;
  let game: Awaited<ReturnType<typeof service.createGame>>;

  beforeEach(async () => {
    service = createGameService();
    game = await service.createGame(
      "creator-1",
      { size: 4, hasFreeCenter: false, gridCount: 5 },
      Array.from({ length: 16 }, (_, i) => `word${i}`),
      24 * 60 * 60 * 1000,
    );
  });

  it("returns the game when called with valid ID", async () => {
    const retrievedGame = await service.getGame(game.id);
    expect(retrievedGame).toBeDefined();
    expect(retrievedGame.id).toBe(game.id);
  });
});

describe("checkInactivity", () => {
  let service: ReturnType<typeof createGameService>;
  let game: Awaited<ReturnType<typeof service.createGame>>;

  beforeEach(async () => {
    service = createGameService();
    game = await service.createGame(
      "creator-1",
      { size: 4, hasFreeCenter: false, gridCount: 5 },
      Array.from({ length: 16 }, (_, i) => `word${i}`),
      24 * 60 * 60 * 1000,
    );
  });

  it("does not throw on recent activity", async () => {
    const now = new Date();
    await service.checkInactivity(game.id, now);
  });

  it("marks game as CLOSED when inactivity exceeds threshold", async () => {
    // Calculate a date that is after the inactivity threshold has passed since game creation
    const pastDate = new Date(
      game.lastActivity.getTime() + game.inactivityThresholdMs + 1000,
    );
    await service.checkInactivity(game.id, pastDate);

    const updatedGame = await service.getGame(game.id);
    expect(updatedGame.status).toBe("CLOSED");
  });
});
