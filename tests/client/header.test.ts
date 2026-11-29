// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { accountBar } from "../../src/client/account-bar.ts";
import { homeScreen } from "../../src/client/home-screen.ts";
import { themeToggle } from "../../src/client/theme.ts";
import {
  ANA,
  fakeAuth,
  fakeGamesApi,
  find,
  rootElement,
  textOf,
} from "./fakes.ts";

describe("the profile of the creator, in the header", () => {
  function shown() {
    const root = rootElement();
    accountBar(root, { user: ANA, auth: fakeAuth(ANA), onLoggedOut: vi.fn() });
    return {
      root,
      toggle: find<HTMLButtonElement>(root, "#profile"),
      menu: find(root, "#profile-menu"),
    };
  }

  it("is an icon whose label names the creator; its menu starts closed", () => {
    const { toggle, menu } = shown();
    expect(toggle.getAttribute("aria-label")).toBe("Profil : ana");
    expect(toggle.querySelector("svg")?.dataset.icon).toBe("user");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(menu.hidden).toBe(true);
  });

  it("opens a menu with the identifier, the logout and the deletion of the account", () => {
    const { root, toggle, menu } = shown();
    toggle.click();
    expect(menu.hidden).toBe(false);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(textOf(root, ".menu-name")).toBe("Connecté : ana");
    expect(textOf(root, "#logout")).toBe("Se déconnecter");
    expect(textOf(root, "#profile-menu details summary")).toBe(
      "Supprimer mon compte",
    );
  });

  it("closes on Escape, and on a click outside it", () => {
    const { toggle, menu } = shown();
    toggle.click();
    menu.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    expect(menu.hidden).toBe(true);
    toggle.click();
    document.body.click();
    expect(menu.hidden).toBe(true);
  });
});

describe("the theme button", () => {
  it("is an icon: the moon to go dark, the sun to go light", () => {
    const place = rootElement();
    const root = document.createElement("html");
    themeToggle(place, {
      root,
      storage: () => undefined,
      prefersDark: () => false,
    });
    const button = find<HTMLButtonElement>(place, "#theme-toggle");
    expect(button.querySelector("svg")?.dataset.icon).toBe("moon");
    button.click();
    expect(button.querySelector("svg")?.dataset.icon).toBe("sun");
    expect(button.getAttribute("aria-label")).toBe("Thème clair");
  });
});

describe("the new game", () => {
  it("opens its form in a dialog from the button above the games", async () => {
    const root = rootElement();
    await homeScreen(root, {
      api: fakeGamesApi(),
      open: vi.fn(),
      onSessionLost: vi.fn(),
    });
    const head = find(root, ".home-head");
    expect(textOf(head, "h2")).toBe("Vos parties");
    expect(textOf(head, "#new-game")).toBe("Nouvelle partie");
    const dialog = find<HTMLDialogElement>(root, "#create-dialog");
    expect(dialog.open).toBe(false);
    expect(dialog.querySelector("#create-form")).not.toBeNull();
    find<HTMLButtonElement>(root, "#new-game").click();
    expect(dialog.open).toBe(true);
    find<HTMLButtonElement>(dialog, ".dialog-close").click();
    expect(dialog.open).toBe(false);
  });
});
