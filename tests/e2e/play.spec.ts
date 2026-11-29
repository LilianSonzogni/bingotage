import { expect, test, type Browser, type Page } from "@playwright/test";
import { createGame, registerCreator, takeGrid } from "./helpers.ts";

// A whole game (R6–R10, R17–R20, R23, R34, R35): a creator, two players on their phone or
// computer, live over the WebSocket.

async function player(
  browser: Browser,
  url: string,
  pseudo: string,
): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(url);
  await expect(
    page.getByRole("heading", { name: "Rejoindre la partie" }),
  ).toBeVisible();
  await page.getByLabel("Votre pseudo").fill(pseudo);
  await page.getByRole("button", { name: "Rejoindre" }).click();
  await expect(
    page.getByText(`Vous jouez sous le pseudo « ${pseudo} ».`),
  ).toBeVisible();
  return page;
}

async function nextStep(
  creator: Page,
  label: string,
  step: string,
): Promise<void> {
  await creator.getByRole("button", { name: label }).click();
  await expect(creator.locator("[aria-current=step]")).toContainText(step);
}

test("players join, reserve, mark; the creator follows and is told of the bingo", async ({
  page,
  browser,
}, info) => {
  await registerCreator(page, `game-${info.project.name}`.slice(0, 20));
  await createGame(page);
  const url = (await page.locator("#share-link").textContent()) ?? "";

  const zoe = await player(browser, url, "Zoé l'Été");
  const max = await player(browser, url, "Max_2");
  await expect(zoe.locator(".grid-numbers ol button")).toHaveCount(2);
  await zoe.getByRole("button", { name: "Grille 1 — libre" }).click();
  await expect(
    zoe.getByRole("button", { name: /Prendre la grille/ }),
  ).toHaveCount(0);

  await nextStep(page, "Ouvrir la réservation des grilles", "Étape 2");
  await expect(
    zoe.getByRole("button", { name: "Prendre la grille 1" }),
  ).toBeVisible();
  await zoe.getByRole("button", { name: "Prendre la grille 1" }).click();
  await expect(
    zoe.getByRole("heading", { name: "Votre grille — Grille 1" }),
  ).toBeVisible();
  await max
    .getByRole("button", { name: "Grille 1 — réservée par Zoé l'Été" })
    .click();
  await expect(max.locator("#selected-grid-title")).toHaveText(
    "Grille 1 — réservée par Zoé l'Été",
  );
  await expect(
    max.getByRole("button", { name: "Prendre la grille 1" }),
  ).toHaveCount(0);
  await takeGrid(max, 2);
  await expect(page.locator("#tracking")).toContainText("Zoé l'Été");
  await expect(page.locator("#tracking")).toContainText("Max_2");

  await nextStep(page, "Commencer à cocher", "Étape 3");
  const cells = zoe.locator("#my-grid button");
  await expect(cells).toHaveCount(8);
  for (const index of [0, 1, 2]) {
    await zoe.locator(`#my-grid button[data-index="${index}"]`).click();
    await expect(
      zoe.locator(`#my-grid button[data-index="${index}"]`),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await expect(zoe.locator("#my-grid .bingo")).toHaveText(
    "Bingo ! 1 ligne(s) complète(s).",
  );
  await expect(page.locator("#bingo-alerts")).toContainText(
    "Bingo ! Zoé l'Été, grille 1 : 1 ligne(s).",
  );
  await expect(page.locator("#tracking tr[data-grid] td").nth(2)).toHaveText(
    "3",
  );
  // The marks of Zoé stay hers: Max sees her grid, never her marks (R7); no alert for him (R9).
  await max.getByRole("button", { name: /^Grille 1 —/ }).click();
  await expect(max.locator("#selected-grid td.marked")).toHaveCount(1);
  await expect(max.locator("#bingo-alerts")).toHaveCount(0);

  await nextStep(page, "Clore la partie", "Partie close");
  await expect(zoe.locator("#live-status")).toHaveText("Partie close");
  await expect(zoe.locator("#my-grid button")).toHaveCount(0);
  await expect(zoe.locator("#my-grid td.marked")).toHaveCount(4);
  await page.reload();
  await expect(page.locator("#tracking")).toContainText("Zoé l'Été");
  await zoe.context().close();
  await max.context().close();
});

test("a pseudonym is checked: length, characters; accents are welcome (R6, R42)", async ({
  page,
  browser,
}, info) => {
  await registerCreator(page, `pseu-${info.project.name}`.slice(0, 20));
  await createGame(page);
  const url = (await page.locator("#share-link").textContent()) ?? "";
  const context = await browser.newContext();
  const visitor = await context.newPage();
  await visitor.goto(url);
  // The field takes 30 characters at most; the server refuses more (tests/unit).
  await visitor.getByLabel("Votre pseudo").fill("a".repeat(31));
  await expect(visitor.getByLabel("Votre pseudo")).toHaveValue("a".repeat(30));
  await visitor.getByLabel("Votre pseudo").fill("<b>moi</b>");
  await visitor.getByRole("button", { name: "Rejoindre" }).click();
  await expect(
    visitor
      .getByRole("alert")
      .filter({ hasText: "Un pseudo n'a que des lettres" }),
  ).toBeVisible();
  await visitor.getByLabel("Votre pseudo").fill("Çédric ŒUF-ñ.2");
  await visitor.getByRole("button", { name: "Rejoindre" }).click();
  await expect(
    visitor.getByText("Vous jouez sous le pseudo « Çédric ŒUF-ñ.2 »."),
  ).toBeVisible();
  await context.close();
});

test("the creator plays on a grid too and keeps the follow-up (R10, R39)", async ({
  page,
}, info) => {
  await registerCreator(page, `play-${info.project.name}`.slice(0, 20));
  await createGame(page);
  await nextStep(page, "Ouvrir la réservation des grilles", "Étape 2");
  const [tab] = await Promise.all([
    page.context().waitForEvent("page"),
    page
      .getByRole("link", { name: "Jouer aussi : ouvrir la page des joueurs" })
      .click(),
  ]);
  await tab.getByLabel("Votre pseudo").fill("La créatrice");
  await tab.getByRole("button", { name: "Rejoindre" }).click();
  await takeGrid(tab, 2);
  await expect(
    tab.getByRole("heading", { name: "Votre grille — Grille 2" }),
  ).toBeVisible();
  await expect(
    tab.getByRole("link", { name: "Retour au suivi de la partie" }),
  ).toBeVisible();
  await expect(page.locator("#tracking")).toContainText("La créatrice");
  await nextStep(page, "Commencer à cocher", "Étape 3");
  await tab.locator('#my-grid button[data-index="0"]').click();
  await expect(
    page.locator("#tracking tr[data-grid]").nth(1).locator("td").nth(2),
  ).toHaveText("1");
});
