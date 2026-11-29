import { expect, test } from "@playwright/test";
import { createGame, registerCreator, WORDS, openCreation } from "./helpers.ts";

// The name of a game: required at its creation, shown as typed to its creator and its players,
// changed by its creator.

test("a game is named at its creation, the name required", async ({
  page,
}, info) => {
  await registerCreator(page, `nom-${info.project.name}`.slice(0, 20));
  await openCreation(page);
  await page.getByLabel("Taille de la grille (cases de côté)").fill("3");
  await page.getByLabel("Les mots, un par ligne").fill(WORDS.join("\n"));
  await page.getByRole("button", { name: "Créer la partie" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Donnez un nom à la partie." }),
  ).toBeVisible();
  await expect(page.getByLabel("Nom de la partie")).toHaveAttribute(
    "maxlength",
    "60",
  );
  await page.getByRole("button", { name: "Fermer" }).click();
  await createGame(page, WORDS, "<b>Réunion</b> & café");
  await expect(page.locator("#game-title b")).toHaveCount(0);
  await page.getByRole("link", { name: "← Vos parties" }).click();
  await expect(page.locator("#games li a")).toHaveText("<b>Réunion</b> & café");
});

test("the players see the name at the top of their page, renamed live", async ({
  page,
  browser,
}, info) => {
  await registerCreator(page, `ren-${info.project.name}`.slice(0, 20));
  await createGame(page, WORDS, "Conférence");
  const url = (await page.locator("#share-link").textContent()) ?? "";
  const context = await browser.newContext();
  const player = await context.newPage();
  await player.goto(url);
  await expect(player.locator("#game-name")).toHaveText("Conférence");
  await expect(player.locator("#game-name")).toHaveCount(1);

  await page.getByLabel("Le nom de la partie").fill("Conférence du matin");
  await page.getByRole("button", { name: "Renommer" }).click();
  await expect(page.locator("#game-title")).toHaveText("Conférence du matin");
  await expect(player.locator("#game-name")).toHaveText("Conférence du matin", {
    timeout: 2000,
  });
  await page.reload();
  await expect(page.locator("#game-title")).toHaveText("Conférence du matin");
  await context.close();
});
