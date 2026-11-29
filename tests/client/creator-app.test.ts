// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import type { User } from "../../src/shared/auth.ts";
import { creatorApp } from "../../src/client/creator-app.ts";
import {
  ANA,
  fakeAuth,
  find,
  rootElement,
  settle,
  submit,
  textOf,
  type,
} from "./fakes.ts";

function started(current: User | null) {
  const root = rootElement();
  const bar = document.createElement("nav");
  document.body.append(bar);
  const auth = fakeAuth(current);
  let lose = (): void => undefined;
  const home = vi.fn(
    (place: HTMLElement, user: User, sessionLost: () => void) => {
      place.replaceChildren(`home of ${user.identifier}`);
      lose = sessionLost;
    },
  );
  const ready = creatorApp(root, { auth, bar, home });
  return { root, bar, auth, home, ready, loseSession: () => lose() };
}

describe("the pages of the creator", () => {
  it("show the login screen without a session", async () => {
    const { root, bar, ready } = started(null);
    await ready;
    expect(textOf(root, "#login-title")).toBe("Se connecter");
    expect(bar.textContent).toBe("");
  });

  it("show the home and the account bar with a session", async () => {
    const { root, bar, home, ready } = started(ANA);
    await ready;
    expect(home).toHaveBeenCalledOnce();
    expect(root.textContent).toBe("home of ana");
    expect(bar.textContent).toContain("Connecté : ana");
  });

  it("go to the home once logged in", async () => {
    const { root, bar, ready } = started(null);
    await ready;
    type(root, "#login-identifier", "ana");
    type(root, "#login-password", "a long password");
    submit(root, "#login-form");
    await settle();
    expect(root.textContent).toBe("home of ana");
    expect(bar.textContent).toContain("Connecté : ana");
  });

  it("log out from the account bar, back to the login screen", async () => {
    const { root, bar, auth, ready } = started(ANA);
    await ready;
    find<HTMLButtonElement>(bar, "#logout").click();
    await settle();
    expect(auth.logout).toHaveBeenCalledOnce();
    expect(textOf(root, "#login-title")).toBe("Se connecter");
    expect(bar.textContent).toBe("");
  });

  it("ask to log in again when the home loses the session (R32)", async () => {
    const { root, ready, loseSession } = started(ANA);
    await ready;
    loseSession();
    expect(textOf(root, ".notice")).toBe(
      "Votre session a pris fin : reconnectez-vous.",
    );
    expect(textOf(root, "#login-title")).toBe("Se connecter");
  });

  it("say when the server does not answer", async () => {
    const root = rootElement();
    const auth = fakeAuth();
    auth.getCurrentUser.mockRejectedValueOnce(new TypeError("fetch failed"));
    const bar = document.createElement("nav");
    await creatorApp(root, { auth, bar, home: vi.fn() });
    expect(textOf(root, "[role=alert]")).toBe(
      "Le serveur ne répond pas : vérifiez la connexion.",
    );
  });
});
