import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { createGameService } from "../../src/server/game.ts";
import { createPlay } from "../../src/server/play.ts";
import { playerIdOf, sqlitePlayers } from "../../src/server/players.ts";
import { memoryGameStore } from "../../src/server/stores.ts";
import type { GameStatus } from "../../src/shared/rules.ts";

const DAY = 86_400_000;
const SETTINGS = { size: 3, hasFreeCenter: true, gridCount: 2 };
const WORDS = Array.from({ length: 8 }, (_, i) => `word ${i}`);

async function world(status: GameStatus = "PLAYING", threshold = DAY) {
  const store = memoryGameStore();
  const games = createGameService(store);
  const players = sqlitePlayers(new DatabaseSync(":memory:"));
  const play = createPlay({ games, store, players });
  const game = await games.createGame("creator", SETTINGS, WORDS, threshold);
  for (const step of ["RESERVING", "PLAYING", "CLOSED"] as const) {
    if (game.status === status) break;
    await games.advanceStatus("creator", game.id, step);
    if (step === status) break;
  }
  const [first, second] = game.grids.map((grid) => grid.id);
  return {
    store,
    games,
    players,
    play,
    gameId: game.id,
    first: first ?? "",
    second: second ?? "",
  };
}

describe("joining a game (R6, R34, R42)", () => {
  it("keeps the pseudonym of the player, once", async () => {
    const { play, players, gameId } = await world("VIEWING");
    await play.join(gameId, "p1", "Zoé l'Été");
    expect(players.pseudo(gameId, "p1")).toBe("Zoé l'Été");
    await expect(play.join(gameId, "p1", "Autre")).rejects.toThrow(
      "Already joined",
    );
  });

  it.each([
    ["", "empty"],
    ["a".repeat(31), "long"],
    ["<script>", "characters"],
    ["tab\there", "characters"],
  ])("refuses the pseudonym %j (%s)", async (pseudo, problem) => {
    const { play, gameId } = await world("VIEWING");
    await expect(play.join(gameId, "p1", pseudo)).rejects.toThrow(
      `Invalid pseudonym: ${problem}`,
    );
  });

  it("refuses a closed game, or no game", async () => {
    const { play, gameId } = await world("CLOSED");
    await expect(play.join(gameId, "p1", "Zoé")).rejects.toThrow(
      "The game is closed",
    );
    await expect(play.join("none", "p1", "Zoé")).rejects.toThrow(
      "No such game",
    );
  });
});

describe("reserving a grid (R17, R20)", () => {
  it("waits for the step of the reservations, and a joined player", async () => {
    const viewing = await world("VIEWING");
    await viewing.play.join(viewing.gameId, "p1", "Zoé");
    await expect(
      viewing.play.reserve(viewing.gameId, "p1", viewing.first),
    ).rejects.toThrow("The reservations are not open");
    const { play, gameId, first } = await world("RESERVING");
    await expect(play.reserve(gameId, "p1", first)).rejects.toThrow(
      "Join the game first",
    );
  });

  it("gives the grid asked, one per player, each grid to one player", async () => {
    const { play, store, gameId, first, second } = await world("RESERVING");
    await play.join(gameId, "p1", "Zoé");
    await play.join(gameId, "p2", "Max");
    await play.join(gameId, "p3", "Léa");
    await expect(play.reserve(gameId, "p1", second)).resolves.toBe(second);
    await expect(play.reserve(gameId, "p1", first)).rejects.toThrow(
      "A player reserves one grid",
    );
    await expect(play.reserve(gameId, "p2", second)).rejects.toThrow(
      "The grid is reserved",
    );
    await play.reserve(gameId, "p2", first);
    await expect(play.reserve(gameId, "p3", first)).rejects.toThrow(
      "Every grid is reserved",
    );
    expect(store.get(gameId)?.grids.map((grid) => grid.reservedBy)).toEqual([
      "p2",
      "p1",
    ]);
  });

  it("stays open once the marking started, for the late players", async () => {
    const { play, gameId, first } = await world("PLAYING");
    await play.join(gameId, "p1", "Zoé");
    await expect(play.reserve(gameId, "p1", first)).resolves.toBe(first);
  });
});

describe("marking a cell (R8, R23, R30, R34)", () => {
  async function playing() {
    const w = await world("RESERVING");
    await w.play.join(w.gameId, "p1", "Zoé");
    await w.play.join(w.gameId, "p2", "Max");
    await w.play.reserve(w.gameId, "p1", w.first);
    await w.play.reserve(w.gameId, "p2", w.second);
    await w.games.advanceStatus("creator", w.gameId, "PLAYING");
    return w;
  }

  it("toggles a cell of the grid of the player, kept by the store", async () => {
    const { play, store, gameId, first } = await playing();
    await expect(play.mark(gameId, "p1", first, 0)).resolves.toMatchObject({
      marked: true,
      lines: 0,
      bingo: false,
    });
    expect(store.get(gameId)?.grids[0]?.markedIndices).toEqual([0]);
    await expect(play.mark(gameId, "p1", first, 0)).resolves.toMatchObject({
      marked: false,
    });
    expect(store.get(gameId)?.grids[0]?.markedIndices).toEqual([]);
  });

  it("tells a bingo when a line completes, the free centre counting as marked", async () => {
    const { play, gameId, first } = await playing();
    await play.mark(gameId, "p1", first, 0);
    // The diagonal 0, 4 (the free centre), 8.
    await expect(play.mark(gameId, "p1", first, 8)).resolves.toMatchObject({
      lines: 1,
      bingo: true,
      pseudo: "Zoé",
    });
    await expect(play.mark(gameId, "p1", first, 1)).resolves.toMatchObject({
      lines: 1,
      bingo: false,
    });
    await expect(play.mark(gameId, "p1", first, 2)).resolves.toMatchObject({
      lines: 2,
      bingo: true,
    });
  });

  it("refuses the grid of another player, a cell outside, the free centre", async () => {
    const { play, gameId, first, second } = await playing();
    await expect(play.mark(gameId, "p1", second, 0)).rejects.toThrow(
      "Not your grid",
    );
    await expect(play.mark(gameId, "p1", "none", 0)).rejects.toThrow(
      "No such grid",
    );
    await expect(play.mark(gameId, "p1", first, 9)).rejects.toThrow(
      "No such cell",
    );
    await expect(play.mark(gameId, "p1", first, 4)).rejects.toThrow(
      "The free centre is always marked",
    );
  });

  it("waits for the marking step, and stops at the closing", async () => {
    const w = await world("RESERVING");
    await w.play.join(w.gameId, "p1", "Zoé");
    await w.play.reserve(w.gameId, "p1", w.first);
    await expect(w.play.mark(w.gameId, "p1", w.first, 0)).rejects.toThrow(
      "The marking has not started",
    );
    await w.games.advanceStatus("creator", w.gameId, "PLAYING");
    await w.games.advanceStatus("creator", w.gameId, "CLOSED");
    await expect(w.play.mark(w.gameId, "p1", w.first, 0)).rejects.toThrow(
      "The game is closed",
    );
  });

  it("closes the game idle past its threshold before acting (R15)", async () => {
    const w = await world("RESERVING", 1);
    await new Promise((done) => setTimeout(done, 5));
    await expect(w.play.join(w.gameId, "p1", "Zoé")).rejects.toThrow(
      "The game is closed",
    );
    expect(w.store.get(w.gameId)?.status).toBe("CLOSED");
  });

  it("counts a mark as activity, not the time passing (R28)", async () => {
    const { play, store, gameId, first } = await playing();
    const before = store.get(gameId)?.lastActivity ?? 0;
    await new Promise((done) => setTimeout(done, 5));
    await play.mark(gameId, "p1", first, 0);
    expect(store.get(gameId)?.lastActivity).toBeGreaterThan(before);
  });
});

describe("the identifier of a player", () => {
  it("is the hash of their token, never the token", () => {
    const id = playerIdOf("secret-token");
    expect(id).toMatch(/^[0-9a-f]{64}$/);
    expect(id).not.toContain("secret");
    expect(playerIdOf("secret-token")).toBe(id);
  });
});
