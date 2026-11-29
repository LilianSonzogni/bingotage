// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { authScreen } from "../../src/client/auth-screen.ts";
import { creatorApp } from "../../src/client/creator-app.ts";
import { messageOf } from "../../src/client/errors.ts";
import { ApiError } from "../../src/client/http.ts";
import {
  fakeAuth,
  find,
  rootElement,
  settle,
  submit,
  textOf,
  type,
} from "./fakes.ts";

const CLOSED =
  "Les inscriptions sont fermées sur cette instance : demandez un compte à la personne qui l'héberge.";

describe("the login screen, registration closed", () => {
  it("offers no new account and says why", () => {
    const root = rootElement();
    authScreen(root, {
      auth: fakeAuth(),
      onLoggedIn: vi.fn(),
      registration: false,
    });
    expect(root.querySelector("#register-panel")).toBeNull();
    expect(root.querySelector("#register-identifier")).toBeNull();
    expect(root.querySelector(".auth-switch button")).toBeNull();
    expect(textOf(root, "#registration-closed")).toBe(CLOSED);
    expect(find(root, ".auth").dataset.mode).toBe("login");
  });

  it("still logs in", async () => {
    const root = rootElement();
    const auth = fakeAuth();
    const onLoggedIn = vi.fn();
    authScreen(root, { auth, onLoggedIn, registration: false });
    type(root, "#login-identifier", "ana");
    type(root, "#login-password", "a long password");
    submit(root, "#login-panel form");
    await settle();
    expect(onLoggedIn).toHaveBeenCalledWith({ id: "u1", identifier: "ana" });
  });

  it("open, or not said, offers the new account", () => {
    for (const registration of [true, undefined]) {
      const root = rootElement();
      authScreen(root, {
        auth: fakeAuth(),
        onLoggedIn: vi.fn(),
        ...(registration === undefined ? {} : { registration }),
      });
      expect(root.querySelector("#register-panel")).not.toBeNull();
      expect(root.querySelector("#registration-closed")).toBeNull();
    }
  });
});

describe("the creator app asks the server first", () => {
  const home = vi.fn();
  it("closed: the login alone", async () => {
    const root = rootElement();
    const auth = { ...fakeAuth(), registrationOpen: vi.fn(async () => false) };
    await creatorApp(root, { auth, bar: rootElement(), home });
    await settle();
    expect(auth.registrationOpen).toHaveBeenCalled();
    expect(root.querySelector("#register-panel")).toBeNull();
    expect(textOf(root, "#registration-closed")).toBe(CLOSED);
  });

  it("open, or the question failed: the new account offered", async () => {
    for (const answer of [
      async () => true,
      async () => {
        throw new ApiError(500, "down");
      },
    ]) {
      const root = rootElement();
      const auth = { ...fakeAuth(), registrationOpen: vi.fn(answer) };
      await creatorApp(root, { auth, bar: rootElement(), home });
      await settle();
      expect(root.querySelector("#register-panel")).not.toBeNull();
    }
  });
});

it("says the refusal of the server in the words of the interface", () => {
  expect(
    messageOf(new ApiError(403, "Registration is closed on this instance")),
  ).toBe(CLOSED);
});
