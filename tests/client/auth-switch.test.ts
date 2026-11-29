// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { authScreen } from "../../src/client/auth-screen.ts";
import { fakeAuth, find, rootElement, textOf } from "./fakes.ts";

function shown() {
  const root = rootElement();
  authScreen(root, { auth: fakeAuth(), onLoggedIn: vi.fn() });
  return { root, auth: find(root, ".auth") };
}

describe("the two sides of the login screen", () => {
  it("shows the login first, the side of the new account inert behind the coloured one", () => {
    const { root, auth } = shown();
    expect(auth.dataset.mode).toBe("login");
    expect(find(root, "#login-panel").inert).toBe(false);
    expect(find(root, "#register-panel").inert).toBe(true);
    expect(find(root, "#register-panel").getAttribute("aria-hidden")).toBe(
      "true",
    );
    expect(textOf(root, ".auth-name")).toBe("Bingotage");
    expect(textOf(root, ".auth-pitch")).toBe(
      "Des grilles de bingo pour vos réunions, conférences et cours, jouées en direct.",
    );
  });

  it("switches to the new account, and back, the field of the side shown focused", () => {
    const { root, auth } = shown();
    find<HTMLButtonElement>(root, "#login-panel .auth-switch button").click();
    expect(auth.dataset.mode).toBe("register");
    expect(find(root, "#register-panel").inert).toBe(false);
    expect(find(root, "#register-panel").hasAttribute("aria-hidden")).toBe(
      false,
    );
    expect(find(root, "#login-panel").inert).toBe(true);
    expect(document.activeElement?.id).toBe("register-identifier");
    expect(textOf(root, "#register-panel .auth-switch")).toBe(
      "Déjà un compte ? Me connecter",
    );
    find<HTMLButtonElement>(
      root,
      "#register-panel .auth-switch button",
    ).click();
    expect(auth.dataset.mode).toBe("login");
    expect(document.activeElement?.id).toBe("login-identifier");
  });
});
