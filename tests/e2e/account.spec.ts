import { expect, test } from "@playwright/test";
import { createGame, openProfile, registerCreator } from "./helpers.ts";

// What a creator deletes (R22, R35), and the delay after failed logins (R25, R36).

test("a creator deletes a game, then their account with its games", async ({
  page,
  browser,
}, info) => {
  const who = `del-${info.project.name}`.slice(0, 20);
  await registerCreator(page, who);
  await createGame(page);
  const kept = page.url();
  const players = (await page.locator("#share-link").textContent()) ?? "";
  await page.getByRole("link", { name: "← Vos parties" }).click();
  await createGame(page);
  await page.getByRole("button", { name: "Supprimer la partie" }).click();
  await page.getByRole("button", { name: "Confirmer la suppression" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("#games li")).toHaveCount(1);

  await openProfile(page);
  await page.getByText("Supprimer mon compte").click();
  await page
    .getByLabel("Votre mot de passe, pour confirmer")
    .fill("wrong password");
  await page.getByRole("button", { name: "Supprimer définitivement" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "incorrect" }),
  ).toBeVisible();
  await page
    .getByLabel("Votre mot de passe, pour confirmer")
    .fill("a long password");
  await page.getByRole("button", { name: "Supprimer définitivement" }).click();
  await expect(
    page.getByRole("heading", { name: "Se connecter" }),
  ).toBeVisible();

  await page.locator("#login-identifier").fill(who);
  await page.locator("#login-password").fill("a long password");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "incorrect" }),
  ).toBeVisible();
  const context = await browser.newContext();
  const visitor = await context.newPage();
  await visitor.goto(players);
  await expect(visitor.getByRole("alert")).toHaveText(
    "Cette partie n'existe pas.",
  );
  await page.goto(kept);
  await expect(
    page.getByRole("heading", { name: "Se connecter" }),
  ).toBeVisible();
  await context.close();
});

test("logins of an account wait after repeated failures, said in French", async ({
  page,
}, info) => {
  const who = `thr-${info.project.name}`.slice(0, 20);
  await registerCreator(page, who);
  await openProfile(page);
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  for (let i = 0; i < 4; i++) {
    await page.locator("#login-identifier").fill(who);
    await page.locator("#login-password").fill("wrong password");
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "incorrect" }),
    ).toBeVisible();
  }
  await page.locator("#login-password").fill("a long password");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(
    page.getByRole("alert").filter({
      hasText: "Trop d'essais pour cet identifiant : réessayez dans 2 s.",
    }),
  ).toBeVisible();
});
