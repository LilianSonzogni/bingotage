// The screen where the creator validates each step of a game in turn (R20, R52): the players
// see the grids, then reserve theirs, then mark their cells; the creator closes the game (R18).
import type { CreatorGame } from "../shared/api.ts";
import { t, type TextKey } from "../shared/i18n.ts";
import { nextStep, STEPS, type GameStatus } from "../shared/rules.ts";
import { alertBox, busy, h } from "./dom.ts";
import { isSessionLost, messageOf } from "./errors.ts";
import type { GamesApi } from "./games-api.ts";

export interface StepsScreenDeps {
  readonly game: Pick<CreatorGame, "id" | "status">;
  readonly api: Pick<GamesApi, "advance">;
  /** Called with the new step once the server took it. */
  readonly onAdvanced: (status: GameStatus) => void;
  readonly onSessionLost: () => void;
}

const NEXT: Readonly<Partial<Record<GameStatus, TextKey>>> = {
  RESERVING: "steps.next.RESERVING",
  PLAYING: "steps.next.PLAYING",
  CLOSED: "steps.next.CLOSED",
};

/** Fill `root` with the steps of the game, the current one marked, and the next to validate. */
export function stepsScreen(root: HTMLElement, deps: StepsScreenDeps): void {
  const { id, status } = deps.game;
  const list = h(
    "ol",
    { id: "steps-list" },
    ...STEPS.map((step) =>
      h(
        "li",
        step === status ? { "aria-current": "step", class: "current" } : {},
        t(`status.${step}`),
        step === status ? ` ${t("steps.current")}` : "",
      ),
    ),
  );
  const next = nextStep(status);
  const label = next === undefined ? undefined : NEXT[next];
  const error = alertBox();
  const children: Node[] = [h("h2", {}, t("steps.title")), list];
  if (next !== undefined && label !== undefined) {
    const button = h("button", { type: "button", id: "steps-next" }, t(label));
    button.addEventListener("click", () => {
      error.textContent = "";
      void busy(
        button,
        async () => {
          await deps.api.advance(id, next);
          deps.onAdvanced(next);
        },
        (refusal) => {
          if (isSessionLost(refusal)) deps.onSessionLost();
          else error.textContent = messageOf(refusal);
        },
      );
    });
    children.push(button);
  }
  root.replaceChildren(...children, error);
}
