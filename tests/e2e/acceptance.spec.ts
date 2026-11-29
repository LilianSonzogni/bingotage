import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  createGame,
  openCreation,
  registerCreator,
  takeGrid,
  WORDS,
} from "./helpers.ts";

// The acceptance criteria of the specification that the browser shows, one test each (the
// journeys of creator.spec.ts, play.spec.ts and account.spec.ts cover the others).

const name = (base: string, project: string): string =>
  `${base}-${project}`.slice(0, 20);

async function join(
  browser: Browser,
  url: string,
  pseudo: string,
): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(url);
  await page.getByLabel("Votre pseudo").fill(pseudo);
  await page.getByRole("button", { name: "Rejoindre" }).click();
  await expect(
    page.getByText(`Vous jouez sous le pseudo « ${pseudo} ».`),
  ).toBeVisible();
  return page;
}

async function step(creator: Page, label: string): Promise<void> {
  await creator.getByRole("button", { name: label }).click();
  await expect(creator.getByRole("button", { name: label })).toHaveCount(0);
}

test("R1: without a session, the pages of a creator show the login only", async ({
  page,
}) => {
  await page.goto("/games/00000000-0000-0000-0000-000000000000");
  await expect(
    page.getByRole("heading", { name: "Se connecter" }),
  ).toBeVisible();
  await expect(
    page.locator("#create-form, #words-list, #steps-list"),
  ).toHaveCount(0);
});

test("R4, R37: the limits are said and block the creation", async ({
  page,
}, info) => {
  await registerCreator(page, name("lim", info.project.name));
  await openCreation(page);
  const words = page.getByLabel("Les mots, un par ligne");
  await page.getByLabel("Nom de la partie").fill("Limites");
  const cases: [string, string, string, string][] = [
    ["15", "2", WORDS.join("\n"), "La taille va de 1 à 14."],
    ["3", "61", WORDS.join("\n"), "Le nombre de grilles va de 1 à 60."],
    [
      "3",
      "2",
      [...WORDS, "x".repeat(51)].join("\n"),
      "Un mot a de 1 à 50 caractères",
    ],
    [
      "3",
      "2",
      Array.from({ length: 201 }, (_, i) => `m${i}`).join("\n"),
      "200 mots au plus : il y en a 201.",
    ],
  ];
  for (const [size, grids, list, reason] of cases) {
    await page.getByLabel("Taille de la grille (cases de côté)").fill(size);
    await page.getByLabel("Nombre de grilles").fill(grids);
    await words.fill(list);
    await page.getByRole("button", { name: "Créer la partie" }).click();
    await expect(page.locator("#create-form [role=alert]")).toContainText(
      reason,
    );
  }
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("#games li")).toHaveCount(0);
});

test("R11, R33: a player has no setting to change; the creator no size to change after creation", async ({
  page,
  browser,
}, info) => {
  await registerCreator(page, name("set", info.project.name));
  await createGame(page);
  await expect(
    page.locator("#create-size, #create-free, #create-grids"),
  ).toHaveCount(0);
  const url = (await page.locator("#share-link").textContent()) ?? "";
  const zoe = await join(browser, url, "Zoé");
  await expect(
    zoe.locator("#words-list, #steps-list, #steps-next, #delete-game"),
  ).toHaveCount(0);
  await zoe.context().close();
});

test("R12: words and pseudonyms show as typed, never as HTML", async ({
  page,
  browser,
}, info) => {
  await registerCreator(page, name("esc", info.project.name));
  await createGame(page, [
    "<b>gras</b>",
    "<img src=x onerror=alert(1)>",
    ...WORDS.slice(2),
  ]);
  const url = (await page.locator("#share-link").textContent()) ?? "";
  const zoe = await join(browser, url, "Zoé");
  await zoe.getByRole("button", { name: /^Grille 1 —/ }).click();
  await expect(zoe.locator("#selected-grid")).toContainText("<b>gras</b>");
  await expect(zoe.locator("#selected-grid img, #selected-grid b")).toHaveCount(
    0,
  );
  await zoe.context().close();
});

test("R17: one grid per player, as many players as grids", async ({
  page,
  browser,
}, info) => {
  await registerCreator(page, name("max", info.project.name));
  await openCreation(page);
  await page.getByLabel("Nom de la partie").fill("Une seule grille");
  await page.getByLabel("Taille de la grille (cases de côté)").fill("3");
  await page.getByLabel("Nombre de grilles").fill("1");
  await page.getByLabel("Les mots, un par ligne").fill(WORDS.join("\n"));
  await page.getByRole("button", { name: "Créer la partie" }).click();
  await expect(page.locator("#game-title")).toHaveText("Une seule grille");
  const url = (await page.locator("#share-link").textContent()) ?? "";
  const zoe = await join(browser, url, "Zoé");
  const max = await join(browser, url, "Max");
  await step(page, "Ouvrir la réservation des grilles");
  await takeGrid(zoe, 1);
  await expect(zoe.locator("#my-grid")).toBeVisible();
  await max
    .getByRole("button", { name: "Grille 1 — réservée par Zoé" })
    .click();
  await expect(max.locator("#selected-grid-title")).toHaveText(
    "Grille 1 — réservée par Zoé",
  );
  await expect(
    max.getByRole("button", { name: /Prendre la grille/ }),
  ).toHaveCount(0);
  await zoe.context().close();
  await max.context().close();
});

test("R21, R26, R29: an identifier and a password only, in the format of the server", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("input[type=email]")).toHaveCount(0);
  // No way to recover a password (the screen says so), no question of age.
  await expect(page.getByText("ne peut pas être récupéré")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /oubli|réinitialis/i }),
  ).toHaveCount(0);
  await expect(page.getByText(/(^|\s)âge(\s|$)|naissance|parent/i)).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await page.locator("#register-identifier").fill("user@name");
  await page.locator("#register-password").fill("a long password");
  await page.getByRole("button", { name: "Créer le compte" }).click();
  await expect(page.locator("#profile")).toHaveCount(0);
  // The browser itself refuses the field: its pattern is the one of the server.
  await expect(page.locator("#register-identifier:invalid")).toHaveCount(1);
});

test("R27: one word per line, the empty lines ignored", async ({
  page,
}, info) => {
  await registerCreator(page, name("lin", info.project.name));
  await openCreation(page);
  await page.getByLabel("Taille de la grille (cases de côté)").fill("3");
  await page
    .getByLabel("Les mots, un par ligne")
    .fill(`un\n\n\ndeux\n   \ntrois\n`);
  await expect(page.locator("#create-count")).toHaveText(
    "3 mots ; il en faut 8 au moins.",
  );
});

test("R31: the pages ask nothing from another origin", async ({
  page,
  browser,
}, info) => {
  const foreign: string[] = [];
  const watch = (target: Page): void => {
    target.on("request", (request) => {
      if (
        !request.url().startsWith("http://127.0.0.1") &&
        !request.url().startsWith("ws://127.0.0.1")
      ) {
        foreign.push(request.url());
      }
    });
  };
  watch(page);
  await registerCreator(page, name("fnt", info.project.name));
  await createGame(page);
  const zoe = await (await browser.newContext()).newPage();
  watch(zoe);
  await zoe.goto((await page.locator("#share-link").textContent()) ?? "");
  await expect(zoe.locator("#join-pseudo")).toBeVisible();
  expect(foreign).toEqual([]);
  const font = await page.evaluate(
    "getComputedStyle(document.body).fontFamily",
  );
  expect(font).toContain("system-ui");
  await zoe.context().close();
});

test("R32: a lost session asks the creator to log in again", async ({
  page,
  context,
}, info) => {
  await registerCreator(page, name("ses", info.project.name));
  await context.clearCookies();
  await openCreation(page);
  await page.getByLabel("Nom de la partie").fill("Perdue");
  await page
    .getByLabel("Les mots, un par ligne")
    .fill(Array.from({ length: 24 }, (_, i) => `m${i}`).join("\n"));
  await page.getByRole("button", { name: "Créer la partie" }).click();
  await expect(
    page.getByText("Votre session a pris fin : reconnectez-vous."),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Se connecter" }),
  ).toBeVisible();
});

test("R8, R23, R38: a mark reaches the creator within 2 s; a word changed mid-game keeps the marks", async ({
  page,
  browser,
}, info) => {
  await registerCreator(page, name("mid", info.project.name));
  await createGame(page);
  const url = (await page.locator("#share-link").textContent()) ?? "";
  const zoe = await join(browser, url, "Zoé");
  await step(page, "Ouvrir la réservation des grilles");
  await takeGrid(zoe, 1);
  await step(page, "Commencer à cocher");
  const cell = zoe.locator('#my-grid button[data-index="0"]');
  const before = (await cell.textContent()) ?? "";
  await cell.click();
  await expect(
    page.locator("#tracking tbody tr").first().locator("td").nth(2),
  ).toHaveText("1", { timeout: 2000 });

  const index = WORDS.indexOf(before);
  await page.getByLabel(`Mot ${index + 1}`).fill("mot nouveau");
  await page.getByRole("button", { name: "Enregistrer les mots" }).click();
  await expect(cell).toHaveText("mot nouveau", { timeout: 2000 });
  await expect(cell).toHaveAttribute("aria-pressed", "true");

  for (const other of [2, 6]) {
    // The free centre counts: 0, 4, 8 is a diagonal; 2, 4, 6 the other.
    await zoe.locator(`#my-grid button[data-index="${other}"]`).click();
  }
  await expect(zoe.locator("#my-grid td.line")).toHaveCount(3);
  await expect(zoe.locator("#my-grid .bingo")).toHaveText(
    "Bingo ! 1 ligne(s) complète(s).",
  );
  await zoe.context().close();
});
