// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import type { GameStatus } from "../../src/shared/rules.ts";
import { ApiError } from "../../src/client/http.ts";
import { stepsScreen } from "../../src/client/steps-screen.ts";
import { fakeGamesApi, find, rootElement, settle, textOf } from "./fakes.ts";

function shown(status: GameStatus) {
  const root = rootElement();
  const api = fakeGamesApi();
  const onAdvanced = vi.fn();
  const onSessionLost = vi.fn();
  stepsScreen(root, {
    game: { id: "g1", status },
    api,
    onAdvanced,
    onSessionLost,
  });
  return { root, api, onAdvanced, onSessionLost };
}

describe("the steps of a game (R20)", () => {
  it("lists the steps in their order, the current one marked", () => {
    const { root } = shown("RESERVING");
    const steps = [...root.querySelectorAll("#steps-list li")].map(
      (li) => li.textContent,
    );
    expect(steps).toEqual([
      "Étape 1 : les joueurs voient les grilles",
      "Étape 2 : les joueurs réservent leur grille (en cours)",
      "Étape 3 : les joueurs cochent leurs cases",
      "Partie close",
    ]);
    expect(find(root, "[aria-current=step]").textContent).toContain("Étape 2");
  });

  it.each([
    ["VIEWING", "Ouvrir la réservation des grilles", "RESERVING"],
    ["RESERVING", "Commencer à cocher", "PLAYING"],
    ["PLAYING", "Clore la partie", "CLOSED"],
  ] as const)(
    "from %s, validates the next step: %s",
    async (status, label, next) => {
      const { root, api, onAdvanced } = shown(status);
      const button = find<HTMLButtonElement>(root, "#steps-next");
      expect(button.textContent).toBe(label);
      button.click();
      await settle();
      expect(api.advance).toHaveBeenCalledWith("g1", next);
      expect(onAdvanced).toHaveBeenCalledWith(next);
    },
  );

  it("has no step to validate once closed", () => {
    const { root } = shown("CLOSED");
    expect(root.querySelector("#steps-next")).toBeNull();
  });

  it("says the refusal of the server, or brings back the login", async () => {
    const { root, api, onAdvanced, onSessionLost } = shown("VIEWING");
    api.advance.mockRejectedValueOnce(
      new ApiError(400, "From RESERVING, the next step is PLAYING"),
    );
    find<HTMLButtonElement>(root, "#steps-next").click();
    await settle();
    expect(textOf(root, "[role=alert]")).toBe(
      "Cette étape n'est pas la suivante : rechargez la page.",
    );
    expect(onAdvanced).not.toHaveBeenCalled();
    api.advance.mockRejectedValueOnce(new ApiError(401, "Not logged in"));
    find<HTMLButtonElement>(root, "#steps-next").click();
    await settle();
    expect(onSessionLost).toHaveBeenCalledOnce();
  });
});
