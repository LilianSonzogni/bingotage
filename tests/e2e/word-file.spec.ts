import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { openCreation, registerCreator, WORDS } from "./helpers.ts";

// A list of words as a text file: chosen in the dialog of the system for a new game, downloaded
// from the game, then completed by a second file and saved.

const name = (base: string, project: string): string =>
  `${base}-${project}`.slice(0, 20);

test("a list of words is imported for a new game, exported from it, then completed", async ({
  page,
}, info) => {
  await registerCreator(page, name("liste", info.project.name));
  await openCreation(page);
  await page.getByLabel("Nom de la partie").fill("Réunion du lundi");
  await page.getByLabel("Taille de la grille (cases de côté)").fill("3");
  await page.getByLabel("Nombre de grilles").fill("2");

  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Importer une liste" }).click();
  await (
    await chooser
  ).setFiles({
    name: "liste.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(`\uFEFF${WORDS.join("\r\n")}\r\n\r\n`),
  });
  await expect(page.getByLabel("Les mots, un par ligne")).toHaveValue(
    WORDS.join("\n"),
  );
  await expect(page.locator("#create-words-status")).toHaveText(
    "8 mots repris de « liste.txt ».",
  );
  await expect(page.locator("#create-count")).toHaveText(
    "8 mots ; il en faut 8 au moins.",
  );
  await page.getByRole("button", { name: "Créer la partie" }).click();
  await expect(page.locator("#game-title")).toHaveText("Réunion du lundi");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exporter la liste" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("Réunion du lundi - mots.txt");
  expect(await readFile(await file.path(), "utf8")).toBe(
    WORDS.map((word) => `${word}\n`).join(""),
  );

  await page.locator("#words-file").setInputFiles({
    name: "plus.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("mot 1\nneuf\n"),
  });
  await expect(page.locator("#words-status")).toContainText(
    "1 mots ajoutés depuis « plus.txt »",
  );
  await expect(page.locator("#words-list input").last()).toHaveValue("neuf");
  // Saved, the page shows the game again from the server: the status of the import is gone.
  await page.getByRole("button", { name: "Enregistrer les mots" }).click();
  await expect(page.locator("#words-status")).toBeEmpty();
  await expect(page.getByLabel("Mot 9")).toHaveValue("neuf");
  await page.reload();
  await expect(page.locator("#words-list input")).toHaveCount(9);
  await expect(page.locator("#words-list input").last()).toHaveValue("neuf");
});
