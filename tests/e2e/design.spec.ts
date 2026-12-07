import { expect, test } from "@playwright/test";
import { createGame, registerCreator, takeGrid } from "./helpers.ts";

// The layout and the themes: columns on a computer, one column on a phone; the theme of the
// system, the button, the choice kept; a marked cell carries a sign; the login slides.

const name = (base: string, project: string): string =>
  `${base}-${project}`.slice(0, 20);

test("the theme follows the system, switches with its button, and is kept", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  // Polled: the colours change with a transition of 180 ms.
  const background = () =>
    page.evaluate("getComputedStyle(document.body).backgroundColor");
  await expect.poll(background).toBe("rgb(28, 25, 23)");
  await page.getByRole("button", { name: "Thème clair" }).click();
  await expect.poll(background).toBe("rgb(240, 240, 239)");
  await page.reload();
  await expect.poll(background).toBe("rgb(240, 240, 239)");
  await page.getByRole("button", { name: "Thème sombre" }).click();
  await page.emulateMedia({ colorScheme: "light" });
  await page.reload();
  await expect.poll(background).toBe("rgb(28, 25, 23)");
});

test("the login slides to the new account and back", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".auth")).toHaveAttribute("data-mode", "login");
  await expect(page.locator("#login-identifier")).toBeVisible();
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await expect(page.locator(".auth")).toHaveAttribute("data-mode", "register");
  await expect(page.locator("#register-identifier")).toBeFocused();
  await page.getByRole("button", { name: "Me connecter" }).click();
  await expect(page.locator("#login-identifier")).toBeFocused();
});

test("the page of a game is in columns on a computer, in one on a phone", async ({
  page,
}, info) => {
  await registerCreator(page, name("col", info.project.name));
  await createGame(page);
  const main = await page.locator(".game-main").boundingBox();
  const panel = await page.locator(".game-panel").boundingBox();
  if (main === null || panel === null) throw new Error("no layout");
  if (info.project.name === "ordinateur") {
    // The follow-up on the right, 400 px at most; the game and its settings take the rest.
    expect(panel.x).toBeGreaterThan(main.x + main.width - 1);
    expect(panel.width).toBeLessThanOrEqual(400.5);
    expect(main.width).toBeGreaterThan(panel.width);
    expect(Math.abs(panel.y - main.y)).toBeLessThan(5);
    // The words fill the width before the height. Measured again until it holds: the list is
    // drawn again when the live connection opens, and a word measured then is no longer there.
    const words = page.locator("#words-list li");
    await expect(async () => {
      const first = await words.nth(0).boundingBox();
      const second = await words.nth(1).boundingBox();
      if (first === null || second === null) throw new Error("no words");
      expect(Math.abs(second.y - first.y)).toBeLessThan(2);
      expect(second.x).toBeGreaterThan(first.x + first.width - 1);
    }).toPass();
  } else {
    expect(panel.y).toBeGreaterThanOrEqual(main.y + main.height - 1);
  }
  // In the page, as a string: the tests of the browser have no DOM types of their own.
  const paragraph = (await page.evaluate(
    `(() => { const s = getComputedStyle(document.querySelector("#words p"));
      return { width: parseFloat(s.width), font: parseFloat(s.fontSize) }; })()`,
  )) as { width: number; font: number };
  expect(paragraph.width).toBeLessThanOrEqual(paragraph.font * 70);
  await page.getByRole("link", { name: "← Vos parties" }).click();
  await expect(page.locator("#games .card")).toHaveCount(1);
});

test("a marked cell is orange and carries a sign", async ({
  page,
  browser,
}, info) => {
  await registerCreator(page, name("chk", info.project.name));
  await createGame(page);
  const url = (await page.locator("#share-link").textContent()) ?? "";
  const zoe = await (await browser.newContext()).newPage();
  await zoe.goto(url);
  await zoe.getByLabel("Votre pseudo").fill("Zoé");
  await zoe.getByRole("button", { name: "Rejoindre" }).click();
  await page
    .getByRole("button", { name: "Ouvrir la réservation des grilles" })
    .click();
  await takeGrid(zoe, 1);
  await page.getByRole("button", { name: "Commencer à cocher" }).click();
  const cell = zoe.locator('#my-grid button[data-index="0"]');
  await cell.click();
  await expect(cell).toHaveAttribute("aria-pressed", "true");
  const look = (await zoe.evaluate(
    `(() => { const b = document.querySelector('#my-grid button[data-index="0"]');
      return { background: getComputedStyle(b.parentElement).backgroundColor,
        sign: getComputedStyle(b, "::after").content }; })()`,
  )) as { background: string; sign: string };
  expect(look).toEqual({ background: "rgb(245, 158, 11)", sign: '"✓"' });
  await zoe.context().close();
});

test("the profile menu and the dialog of a new game", async ({
  page,
}, info) => {
  await registerCreator(page, name("hdr", info.project.name));
  await expect(page.locator("#profile-menu")).toBeHidden();
  await page.locator("#profile").click();
  await expect(page.locator("#profile-menu")).toContainText(
    `Connecté : ${name("hdr", info.project.name)}`,
  );
  await page.keyboard.press("Escape");
  await expect(page.locator("#profile-menu")).toBeHidden();
  const button = await page
    .getByRole("button", { name: "Nouvelle partie" })
    .boundingBox();
  const title = await page
    .getByRole("heading", { name: "Vos parties" })
    .boundingBox();
  if (button === null || title === null) throw new Error("no head");
  expect(button.x).toBeGreaterThan(title.x + title.width);
  await page.getByRole("button", { name: "Nouvelle partie" }).click();
  const dialog = await page.locator("#create-dialog").boundingBox();
  const width = page.viewportSize()?.width ?? 0;
  if (dialog === null) throw new Error("no dialog");
  expect(Math.abs(dialog.x + dialog.width / 2 - width / 2)).toBeLessThan(2);
  await page.getByRole("button", { name: "Fermer" }).click();
  await expect(page.locator("#create-dialog")).toBeHidden();
});

test("the numbers of the grids are on top, centred, in rows", async ({
  page,
  browser,
}, info) => {
  await registerCreator(page, name("num", info.project.name));
  await createGame(page);
  const url = (await page.locator("#share-link").textContent()) ?? "";
  const zoe = await (await browser.newContext()).newPage();
  await zoe.goto(url);
  const numbers = zoe.locator(".grid-numbers ol button");
  await expect(numbers).toHaveText(["1", "2"]);
  // Measured again until it holds: the page is drawn again when the live connection opens,
  // and a number measured then is no longer there.
  await expect(async () => {
    const first = await numbers.nth(0).boundingBox();
    const second = await numbers.nth(1).boundingBox();
    if (first === null || second === null) throw new Error("no numbers");
    expect(Math.abs(first.y - second.y)).toBeLessThan(1);
    const middle = (first.x + second.x + second.width) / 2;
    expect(
      Math.abs(middle - (zoe.viewportSize()?.width ?? 0) / 2),
    ).toBeLessThan(20);
  }).toPass();
  await zoe.context().close();
});
