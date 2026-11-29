import { expect, test } from "@playwright/test";
import { createGame, registerCreator, WORDS, openCreation } from "./helpers.ts";

// The journey of a creator (R52): log in, create a game, change a word, validate the steps.

test("a creator creates a game, changes a word and validates its steps (R2, R5, R20, R38, R52)", async ({
  page,
}, info) => {
  await registerCreator(page, `crea-${info.project.name}`.slice(0, 20));
  await expect(page.getByText("Aucune partie pour l'instant")).toBeVisible();

  await openCreation(page);
  await page.getByLabel("Nom de la partie").fill("Trop courte");
  await page
    .getByLabel("Les mots, un par ligne")
    .fill(WORDS.slice(1).join("\n"));
  await page.getByLabel("Taille de la grille (cases de côté)").fill("3");
  await page.getByRole("button", { name: "Créer la partie" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Il faut 8 mots au moins" }),
  ).toBeVisible();

  await createGame(page);
  await expect(page.locator("#share-link")).toHaveText(
    /\/join\/[0-9a-f-]{36}\?game=/,
  );
  await expect(page.locator("[aria-current=step]")).toContainText("Étape 1");

  await page.getByLabel("Mot 3").fill("mot changé");
  await page.getByRole("button", { name: "Enregistrer les mots" }).click();
  await expect(page.getByLabel("Mot 3")).toHaveValue("mot changé");
  await page.reload();
  await expect(page.getByLabel("Mot 3")).toHaveValue("mot changé");

  await page
    .getByRole("button", { name: "Ouvrir la réservation des grilles" })
    .click();
  await expect(page.locator("[aria-current=step]")).toContainText("Étape 2");
  await page.getByRole("button", { name: "Commencer à cocher" }).click();
  await expect(page.locator("[aria-current=step]")).toContainText("Étape 3");
  await page.getByLabel("Mot 3").fill("encore un");
  await page.getByRole("button", { name: "Enregistrer les mots" }).click();
  await expect(page.getByLabel("Mot 3")).toHaveValue("encore un");
  await page.getByRole("button", { name: "Clore la partie" }).click();
  await expect(page.locator("[aria-current=step]")).toContainText(
    "Partie close",
  );
  await expect(page.getByLabel("Mot 3")).toBeDisabled();

  await page.getByRole("link", { name: "← Vos parties" }).click();
  await expect(page.locator("#games li")).toContainText("Partie close");
});

test("the page of a game is refused to another creator (R11)", async ({
  page,
  browser,
}, info) => {
  await registerCreator(page, `own-${info.project.name}`.slice(0, 20));
  await createGame(page);
  const url = page.url();
  const other = await browser.newContext();
  const intruder = await other.newPage();
  await registerCreator(intruder, `oth-${info.project.name}`.slice(0, 20));
  await intruder.goto(url);
  await expect(intruder.getByRole("alert")).toHaveText(
    "Seul le créateur de la partie peut faire cela.",
  );
  await expect(intruder.locator("#words-list")).toHaveCount(0);
  await other.close();
});
