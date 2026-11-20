import { describe, expect, it } from "vitest";
import { completeLines, lines } from "../../src/shared/bingo.ts";
import {
  parseClientMessage,
  parseServerMessage,
} from "../../src/shared/protocol.ts";
import { pseudoProblem } from "../../src/shared/pseudo.ts";

describe("the lines of a bingo (R23)", () => {
  it("are the rows, the columns and the two diagonals", () => {
    expect(lines(3)).toEqual([
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ]);
  });

  it("are complete with every cell marked, the free centre counting", () => {
    const free = { size: 3, hasFreeCenter: true };
    expect(completeLines(free, [0, 8])).toEqual([[0, 4, 8]]);
    expect(completeLines({ ...free, hasFreeCenter: false }, [0, 8])).toEqual(
      [],
    );
    expect(completeLines({ size: 1, hasFreeCenter: false }, [0])).toHaveLength(
      4,
    );
  });
});

describe("a pseudonym (R6, R42)", () => {
  it.each([
    "Zoé",
    "Jean-Luc",
    "o_o",
    "M. Dupont",
    "l'Ami",
    "l’Ami",
    "Ça 2",
    "李雷",
  ])("accepts %j", (pseudo) => {
    expect(pseudoProblem(pseudo)).toBeUndefined();
  });

  it.each([
    ["", "empty"],
    ["   ", "empty"],
    ["é".repeat(31), "long"],
    ["a@b", "characters"],
    ["<b>", "characters"],
    ["a\u0000", "characters"],
  ])("refuses %j: %s", (pseudo, problem) => {
    expect(pseudoProblem(pseudo)).toBe(problem);
  });

  it("counts the characters, not the code units", () => {
    expect(pseudoProblem("é".repeat(30))).toBeUndefined();
  });
});

describe("the messages of the WebSocket (R14)", () => {
  it("read what a page asks, and nothing else", () => {
    expect(parseClientMessage('{"type":"reserve","gridId":"g"}')).toEqual({
      type: "reserve",
      gridId: "g",
    });
    expect(
      parseClientMessage('{"type":"mark","gridId":"g","index":3}'),
    ).toEqual({ type: "mark", gridId: "g", index: 3 });
    for (const raw of [
      "not json",
      "[]",
      '{"type":"mark","gridId":"g","index":-1}',
      '{"type":"mark","gridId":"g","index":1.5}',
      '{"type":"reserve","gridId":""}',
      '{"type":"close","gridId":"g"}',
    ]) {
      expect(parseClientMessage(raw), raw).toBeNull();
    }
  });

  it("read what the server sends, and nothing else", () => {
    const messages = [
      { type: "reserved", gridId: "g", pseudo: "Zoé", mine: false },
      { type: "marked", gridId: "g", index: 2, marked: true },
      { type: "bingo", gridId: "g", pseudo: "Zoé", lines: 1 },
      { type: "words", words: [{ id: "word0", text: "nouveau" }] },
      { type: "status", status: "CLOSED" },
      { type: "error", reason: "Not your grid" },
    ];
    for (const message of messages) {
      expect(parseServerMessage(JSON.stringify(message))).toEqual(message);
    }
    expect(parseServerMessage('{"type":"status","status":"LATER"}')).toBeNull();
    expect(
      parseServerMessage('{"type":"words","words":[{"id":1}]}'),
    ).toBeNull();
  });
});
