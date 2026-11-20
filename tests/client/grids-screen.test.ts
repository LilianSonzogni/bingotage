// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import type { PlayerGame } from "../../src/shared/api.ts";
import { gridsScreen } from "../../src/client/grids-screen.ts";
import { find, playerGame, rootElement, textOf } from "./fakes.ts";

function shown(game: PlayerGame) {
  const root = rootElement();
  const send = vi.fn();
  gridsScreen(root, { game, send });
  return { root, send };
}

const reserved = (marked: number[] = []): PlayerGame => {
  const base = playerGame();
  const [first, second] = base.grids;
  if (first === undefined || second === undefined) throw new Error("two grids");
  return playerGame({
    status: "PLAYING",
    grids: [
      { ...first, pseudo: "Zoé", marked },
      { ...second, pseudo: "Max" },
    ],
    me: { pseudo: "Zoé", gridId: first.id },
  });
};

describe("the grids of a game, for a player", () => {
  it("lists every grid with its words and whether it is free (R7, R19)", () => {
    const { root } = shown(playerGame({ status: "VIEWING" }));
    const items = root.querySelectorAll(".grids > li");
    expect(items).toHaveLength(2);
    expect(textOf(items[0] ?? root, "summary")).toBe("Grille 1 — libre");
    expect(items[0]?.textContent).toContain("mot 0");
    expect(textOf(root, "#grids-hint")).toBe(
      "Regardez les grilles : les réservations ouvrent à l'étape suivante.",
    );
  });

  it("offers no grid before the reservations, nor to a player without a pseudonym (R20)", () => {
    expect(
      shown(playerGame({ status: "VIEWING" })).root.querySelector(".reserve"),
    ).toBeNull();
    expect(
      shown(playerGame({ me: {} })).root.querySelector(".reserve"),
    ).toBeNull();
  });

  it("reserves the free grid the player chooses (R17)", () => {
    const { root, send } = shown(playerGame());
    const buttons = root.querySelectorAll<HTMLButtonElement>(".reserve");
    expect([...buttons].map((button) => button.textContent)).toEqual([
      "Prendre la grille 1",
      "Prendre la grille 2",
    ]);
    buttons[1]?.click();
    expect(send).toHaveBeenCalledWith({ type: "reserve", gridId: "b" });
  });

  it("shows the pseudonym on a reserved grid, and offers it no more", () => {
    const { root } = shown(reserved());
    expect(textOf(root, ".grids > li:nth-child(2) summary")).toBe(
      "Grille 2 — réservée par Max",
    );
    expect(root.querySelector(".reserve")).toBeNull();
  });

  it("puts the grid of the player first, its cells to mark once playing (R8)", () => {
    const { root, send } = shown(reserved([0]));
    expect(textOf(root, "#my-grid-title")).toBe("Votre grille — Grille 1");
    const cells = root.querySelectorAll<HTMLButtonElement>("#my-grid button");
    expect(cells).toHaveLength(8);
    expect(cells[0]?.getAttribute("aria-pressed")).toBe("true");
    expect(cells[1]?.getAttribute("aria-pressed")).toBe("false");
    expect(
      find(root, "#my-grid span[aria-label]").getAttribute("aria-label"),
    ).toBe("Case libre, toujours cochée");
    cells[1]?.click();
    expect(send).toHaveBeenCalledWith({ type: "mark", gridId: "a", index: 1 });
  });

  it("shows the complete lines and says the bingo to the player (R23)", () => {
    const { root } = shown(reserved([0, 8]));
    expect(root.querySelectorAll("#my-grid td.line")).toHaveLength(3);
    expect(textOf(root, "#my-grid .bingo")).toBe(
      "Bingo ! 1 ligne(s) complète(s).",
    );
  });

  it("lets nothing be marked before the marking, nor once closed (R20, R34)", () => {
    for (const status of ["RESERVING", "CLOSED"] as const) {
      const { root } = shown({ ...reserved([0]), status });
      expect(root.querySelectorAll("#my-grid button")).toHaveLength(0);
      expect(root.querySelectorAll("#my-grid td.marked")).toHaveLength(2);
    }
  });

  it("shows the words as typed, never as HTML (R12)", () => {
    const game = playerGame({
      words: [{ id: "word0", text: "<img src=x onerror=alert(1)>" }],
    });
    const { root } = shown(game);
    expect(root.querySelector("img")).toBeNull();
    expect(root.textContent).toContain("<img src=x onerror=alert(1)>");
  });
});
