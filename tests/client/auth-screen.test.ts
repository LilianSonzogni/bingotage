// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { authScreen } from "../../src/client/auth-screen.ts";
import {
  fakeAuth,
  find,
  rootElement,
  settle,
  submit,
  textOf,
  type,
} from "./fakes.ts";

function shown(notice?: string) {
  const root = rootElement();
  const auth = fakeAuth();
  const onLoggedIn = vi.fn();
  authScreen(root, {
    auth,
    onLoggedIn,
    ...(notice === undefined ? {} : { notice }),
  });
  return { root, auth, onLoggedIn };
}

describe("the screen of a creator without a session", () => {
  it("has a login form and the form of a new account, in French", () => {
    const { root } = shown();
    expect(textOf(root, "#login-title")).toBe("Se connecter");
    expect(textOf(root, "#register-title")).toBe("Créer un compte");
    expect(find(root, "label[for=login-identifier]").textContent).toBe(
      "Identifiant",
    );
    expect(find(root, "label[for=register-password]").textContent).toBe(
      "Mot de passe",
    );
    expect(find(root, "#login-password").getAttribute("type")).toBe("password");
  });

  it("asks for an identifier in the format of the server, without e-mail (R21, R29)", () => {
    const { root } = shown();
    const identifier = find(root, "#register-identifier");
    expect(identifier.getAttribute("maxlength")).toBe("20");
    expect(identifier.getAttribute("minlength")).toBe("3");
    expect(find(root, "#register-password").getAttribute("minlength")).toBe(
      "8",
    );
    expect(root.textContent).toContain("ne peut pas être récupéré");
    expect(root.querySelector("input[type=email]")).toBeNull();
  });

  it("logs in with the identifier and the password typed", async () => {
    const { root, auth, onLoggedIn } = shown();
    type(root, "#login-identifier", "ana");
    type(root, "#login-password", "a long password");
    submit(root, "#login-form");
    await settle();
    expect(auth.login).toHaveBeenCalledWith("ana", "a long password");
    expect(onLoggedIn).toHaveBeenCalledWith({ id: "u1", identifier: "ana" });
  });

  it("says in French why the login is refused, and stays", async () => {
    const { root, onLoggedIn } = shown();
    type(root, "#login-identifier", "ana");
    type(root, "#login-password", "wrong password");
    submit(root, "#login-form");
    await settle();
    expect(textOf(root, "#login-form [role=alert]")).toBe(
      "Identifiant ou mot de passe incorrect.",
    );
    expect(onLoggedIn).not.toHaveBeenCalled();
    expect(find<HTMLButtonElement>(root, "#login-form button").disabled).toBe(
      false,
    );
  });

  it("creates the account, then logs in with it", async () => {
    const { root, auth, onLoggedIn } = shown();
    type(root, "#register-identifier", "bob");
    type(root, "#register-password", "a long password");
    submit(root, "#register-form");
    await settle();
    expect(auth.register).toHaveBeenCalledWith("bob", "a long password");
    expect(auth.login).toHaveBeenCalledWith("bob", "a long password");
    expect(onLoggedIn).toHaveBeenCalledWith({ id: "u1", identifier: "bob" });
  });

  it("says that an identifier is taken, without logging in", async () => {
    const { root, auth, onLoggedIn } = shown();
    type(root, "#register-identifier", "taken");
    type(root, "#register-password", "a long password");
    submit(root, "#register-form");
    await settle();
    expect(textOf(root, "#register-form [role=alert]")).toBe(
      "Cet identifiant est déjà pris.",
    );
    expect(auth.login).not.toHaveBeenCalled();
    expect(onLoggedIn).not.toHaveBeenCalled();
  });

  it("shows why the creator logs in again after a lost session (R32)", () => {
    const { root } = shown("Votre session a pris fin : reconnectez-vous.");
    expect(textOf(root, ".notice")).toBe(
      "Votre session a pris fin : reconnectez-vous.",
    );
  });
});
