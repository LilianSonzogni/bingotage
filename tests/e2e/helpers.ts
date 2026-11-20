// What the tests of the browser share: a creator registered, a game created.
import { expect, type Page } from "@playwright/test";

export const WORDS = Array.from({ length: 8 }, (_, i) => `mot ${i + 1}`);

export async function registerCreator(page: Page, who: string): Promise<void> {
  await page.goto("/");
  await page.locator("#register-identifier").fill(who);
  await page.locator("#register-password").fill("a long password");
  await page.getByRole("button", { name: "Créer le compte" }).click();
  await expect(page.getByText(`Connecté : ${who}`)).toBeVisible();
}

export async function createGame(
  page: Page,
  words: readonly string[] = WORDS,
  name = "Réunion du lundi",
): Promise<void> {
  await page.getByLabel("Nom de la partie").fill(name);
  await page.getByLabel("Taille de la grille (cases de côté)").fill("3");
  await page.getByLabel("Nombre de grilles").fill("2");
  await page.getByLabel("Les mots, un par ligne").fill(words.join("\n"));
  await expect(page.locator("#create-count")).toHaveText(
    `${words.length} mots ; il en faut 8 au moins.`,
  );
  await page.getByRole("button", { name: "Créer la partie" }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]{36}$/);
  await expect(page.locator("#game-title")).toHaveText(name);
  await expect(page.locator("#game-shape")).toContainText("Partie de 3×3");
}
