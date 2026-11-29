// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import type { PlayerGame } from "../../src/shared/api.ts";
import { gridsScreen } from "../../src/client/grids-screen.ts";
import { find, playerGame, rootElement, textOf } from "./fakes.ts";

function shown(game: PlayerGame, selected?: string) {
  const root = rootElement();
  const send = vi.fn();
  const onSelect = vi.fn();
  gridsScreen(root, {
    game,
    send,
    onSelect,
    ...(selected === undefined ? {} : { selected }),
  });
  return { root, send, onSelect };
}

/** The labels of the numbers of the grids, in order. */
function numbers(root: HTMLElement): (string | null)[] {
  return [...root.querySelectorAll(".grid-numbers ol button")].map((button) =>
    button.getAttribute("aria-label"),
  );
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
  it("lists the numbers of every grid on top, and shows a grid chosen with its words (R7)", () => {
    const { root, onSelect } = shown(playerGame({ status: "VIEWING" }));
    expect(numbers(root)).toEqual(["Grille 1 — libre", "Grille 2 — libre"]);
    expect(textOf(root, ".grid-numbers ol")).toBe("12");
    find<HTMLButtonElement>(root, ".grid-numbers ol button").click();
    expect(onSelect).toHaveBeenCalledWith("a");
    const chosen = shown(playerGame({ status: "VIEWING" }), "a").root;
    expect(textOf(chosen, "#selected-grid-title")).toBe("Grille 1 — libre");
    expect(textOf(chosen, "#selected-grid")).toContain("mot 0");
    expect(
      find(chosen, '.grid-numbers button[data-grid="a"]').getAttribute(
        "aria-pressed",
      ),
    ).toBe("true");
    expect(textOf(root, "#grids-hint")).toBe(
      "Regardez les grilles : les réservations ouvrent à l'étape suivante.",
    );
  });

  it("offers no grid before the reservations, nor to a player without a pseudonym (R20)", () => {
    expect(
      shown(playerGame({ status: "VIEWING" }), "a").root.querySelector(
        ".reserve",
      ),
    ).toBeNull();
    expect(
      shown(playerGame({ me: {} }), "a").root.querySelector(".reserve"),
    ).toBeNull();
  });

  it("reserves the free grid the player chooses (R17)", () => {
    const { root, send } = shown(playerGame(), "b");
    const take = find<HTMLButtonElement>(root, "#selected-grid .reserve");
    expect(take.textContent).toBe("Prendre la grille 2");
    take.click();
    expect(send).toHaveBeenCalledWith({ type: "reserve", gridId: "b" });
  });

  it("shows the pseudonym on a reserved grid, and offers it no more", () => {
    const { root } = shown(reserved(), "b");
    expect(numbers(root)).toEqual([
      "Grille 1 — Votre grille",
      "Grille 2 — réservée par Max",
    ]);
    expect(textOf(root, "#selected-grid-title")).toBe(
      "Grille 2 — réservée par Max",
    );
    expect(root.querySelector(".reserve")).toBeNull();
    expect(
      find(root, '.grid-numbers button[data-grid="a"]').className,
    ).toContain("mine");
    expect(
      find(root, '.grid-numbers button[data-grid="b"]').className,
    ).toContain("taken");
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
    const { root } = shown(game, "a");
    expect(root.querySelector("img")).toBeNull();
    expect(root.textContent).toContain("<img src=x onerror=alert(1)>");
  });
});
