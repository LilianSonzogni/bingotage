// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { accountBar } from "../../src/client/account-bar.ts";
import { deleteGame } from "../../src/client/delete-game.ts";
import { gamePage } from "../../src/client/game-page.ts";
import { ApiError } from "../../src/client/http.ts";
import {
  ANA,
  fakeAuth,
  fakeGamesApi,
  find,
  rootElement,
  settle,
  submit,
  textOf,
  type,
} from "./fakes.ts";

describe("the deletion of the account (R22)", () => {
  function shown() {
    const root = rootElement();
    const auth = fakeAuth(ANA);
    const onLoggedOut = vi.fn();
    accountBar(root, { user: ANA, auth, onLoggedOut });
    return { root, auth, onLoggedOut };
  }

  it("is folded, says what it deletes, and asks the password again", () => {
    const { root } = shown();
    expect(textOf(root, "details summary")).toBe("Supprimer mon compte");
    expect(textOf(root, "#delete-account p")).toBe(
      "Votre compte et toutes vos parties sont supprimés tout de suite, sans retour possible.",
    );
    expect(find(root, "#delete-password").getAttribute("type")).toBe(
      "password",
    );
  });

  it("deletes the account with its password, then logs out", async () => {
    const { root, auth, onLoggedOut } = shown();
    type(root, "#delete-password", "a long password");
    submit(root, "#delete-account");
    await settle();
    expect(auth.deleteAccount).toHaveBeenCalledWith("a long password");
    expect(onLoggedOut).toHaveBeenCalledOnce();
  });

  it("says a wrong password, and keeps the account", async () => {
    const { root, onLoggedOut } = shown();
    type(root, "#delete-password", "wrong password");
    submit(root, "#delete-account");
    await settle();
    expect(textOf(root, "#delete-account [role=alert]")).toBe(
      "Identifiant ou mot de passe incorrect.",
    );
    expect(onLoggedOut).not.toHaveBeenCalled();
  });
});

describe("the deletion of a game (R35)", () => {
  it("asks a confirmation, then deletes the game", async () => {
    const root = rootElement();
    const api = fakeGamesApi();
    const onDeleted = vi.fn();
    deleteGame(root, { gameId: "g1", api, onDeleted, onSessionLost: vi.fn() });
    const confirm = find<HTMLButtonElement>(root, "#delete-game-confirm");
    expect(confirm.hidden).toBe(true);
    find<HTMLButtonElement>(root, "#delete-game").click();
    expect(confirm.hidden).toBe(false);
    expect(api.remove).not.toHaveBeenCalled();
    confirm.click();
    await settle();
    expect(api.remove).toHaveBeenCalledWith("g1");
    expect(onDeleted).toHaveBeenCalledOnce();
  });

  it("says the refusal of the server, or brings back the login", async () => {
    const root = rootElement();
    const api = fakeGamesApi();
    const onSessionLost = vi.fn();
    deleteGame(root, { gameId: "g1", api, onDeleted: vi.fn(), onSessionLost });
    api.remove.mockRejectedValueOnce(new ApiError(404, "No such game"));
    find<HTMLButtonElement>(root, "#delete-game-confirm").click();
    await settle();
    expect(textOf(root, "[role=alert]")).toBe("Cette partie n'existe pas.");
    api.remove.mockRejectedValueOnce(new ApiError(401, "Not logged in"));
    find<HTMLButtonElement>(root, "#delete-game-confirm").click();
    await settle();
    expect(onSessionLost).toHaveBeenCalledOnce();
  });

  it("is on the page of a game when the page can leave it", async () => {
    const root = rootElement();
    const deps = {
      gameId: "g1",
      api: fakeGamesApi(),
      origin: "https://bingo.example",
      onSessionLost: vi.fn(),
    };
    await gamePage(root, deps);
    expect(root.querySelector("#delete-game")).toBeNull();
    await gamePage(root, { ...deps, onDeleted: vi.fn() });
    expect(textOf(root, "#delete-game")).toBe("Supprimer la partie");
  });
});
