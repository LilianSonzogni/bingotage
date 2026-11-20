import { describe, expect, it } from "vitest";
import { createGameService } from "../../src/server/game.ts";
import {
  centreIndex,
  hasControl,
  nextStep,
  parseWords,
  requiredWords,
} from "../../src/shared/rules.ts";

describe("the shared rules of a game", () => {
  it("need one word per cell, the free centre apart (R3)", () => {
    expect(requiredWords({ size: 5, hasFreeCenter: true })).toBe(24);
    expect(requiredWords({ size: 4, hasFreeCenter: false })).toBe(16);
    expect(centreIndex({ size: 5, hasFreeCenter: true })).toBe(12);
    expect(centreIndex({ size: 5, hasFreeCenter: false })).toBeNull();
  });

  it("read one word per line, empty lines ignored, words kept as typed (R12, R27)", () => {
    expect(parseWords("un\r\n\n  \n deux \ntrois")).toEqual([
      "un",
      " deux ",
      "trois",
    ]);
  });

  it("go through the steps in order (R20)", () => {
    expect(nextStep("VIEWING")).toBe("RESERVING");
    expect(nextStep("RESERVING")).toBe("PLAYING");
    expect(nextStep("PLAYING")).toBe("CLOSED");
    expect(nextStep("CLOSED")).toBeUndefined();
  });

  it("find the control characters, not the accents (R12, R42)", () => {
    expect(hasControl("a\u0000b")).toBe(true);
    expect(hasControl("tab\there")).toBe(true);
    expect(hasControl("\u007f")).toBe(true);
    expect(hasControl("Élodie à l'œil")).toBe(false);
  });

  it("make the game service refuse a word with a control character (R12)", async () => {
    const words = Array.from({ length: 8 }, (_, i) => `w${i}`);
    const games = createGameService();
    const settings = { size: 3, hasFreeCenter: true, gridCount: 1 };
    await expect(
      games.createGame("u1", settings, [...words.slice(1), "bad\u0007"], 1000),
    ).rejects.toThrow("A word has no control character");
    const game = await games.createGame("u1", settings, words, 1000);
    await expect(
      games.updateWords("u1", game.id, [{ id: "word0", text: "x\u001b" }]),
    ).rejects.toThrow("A word has no control character");
  });
});
