import { expect, test } from "@playwright/test";
import { profile } from "./helpers.ts";

// An instance with REGISTRATION=closed, its base empty at the start (playwright.config.js): the
// first account is created, then the screen offers no other and the server refuses it.

test.describe.configure({ mode: "serial" });

const CLOSED =
  "Les inscriptions sont fermées sur cette instance : demandez un compte à la personne qui l'héberge.";

test("the first account is created on an empty instance", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await page.locator("#register-identifier").fill("hote");
  await page.locator("#register-password").fill("a long password");
  await page.getByRole("button", { name: "Créer le compte" }).click();
  await expect(profile(page, "hote")).toBeVisible();
});

test("then the screen offers no new account and says why", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#registration-closed")).toHaveText(CLOSED);
  await expect(
    page.getByRole("button", { name: "Créer un compte" }),
  ).toHaveCount(0);
  await expect(page.locator("#register-identifier")).toHaveCount(0);
  // The first account still logs in.
  await page.locator("#login-identifier").fill("hote");
  await page.locator("#login-password").fill("a long password");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(profile(page, "hote")).toBeVisible();
});

test("and the server refuses another account with a 403", async ({
  request,
}) => {
  const refused = await request.post("/api/auth/register", {
    data: { identifier: "intrus", password: "a long password" },
  });
  expect(refused.status()).toBe(403);
  expect(await refused.json()).toEqual({
    error: "Registration is closed on this instance",
  });
  expect(await (await request.get("/api/auth/registration")).json()).toEqual({
    open: false,
  });
});
