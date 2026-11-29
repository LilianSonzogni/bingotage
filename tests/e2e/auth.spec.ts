import { expect, test, type Page } from "@playwright/test";
import { openProfile, profile } from "./helpers.ts";

// Each test runs twice: on a computer and on an emulated phone (playwright.config.js). Each
// run uses its own identifiers: the base of the server is shared by the whole run.

function identifier(base: string, project: string): string {
  return `${base}-${project}`.slice(0, 20);
}

async function register(
  page: Page,
  who: string,
  password: string,
): Promise<void> {
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await page.locator("#register-identifier").fill(who);
  await page.locator("#register-password").fill(password);
  await page.getByRole("button", { name: "Créer le compte" }).click();
}

test("the page shows the name and the taglines of the project (R24)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Bingotage");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bingotage");
  await expect(
    page.getByText("Transformez votre temps perdu en partie gagnée"),
  ).toBeVisible();
  await expect(
    page.getByText("L'art de survivre aux discours interminables"),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Se connecter" }),
  ).toBeVisible();
});

test("a creator registers, stays logged in over a reload, logs out and in again (R1, R32)", async ({
  page,
}, info) => {
  const who = identifier("ana", info.project.name);
  await page.goto("/");
  await register(page, who, "a long password");
  await expect(profile(page, who)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Vos parties" }),
  ).toBeVisible();

  await page.reload();
  await expect(profile(page, who)).toBeVisible();

  await openProfile(page);
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(
    page.getByRole("heading", { name: "Se connecter" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Se connecter" }),
  ).toBeVisible();

  await page.locator("#login-identifier").fill(who);
  await page.locator("#login-password").fill("wrong password");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "incorrect" }),
  ).toBeVisible();
  await page.locator("#login-password").fill("a long password");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(profile(page, who)).toBeVisible();
});

test("an identifier already taken is refused, in French", async ({
  page,
  browser,
}, info) => {
  const who = identifier("bob", info.project.name);
  await page.goto("/");
  await register(page, who, "a long password");
  await expect(profile(page, who)).toBeVisible();

  const other = await browser.newContext();
  const second = await other.newPage();
  await second.goto("/");
  await register(second, who, "another password");
  await expect(
    second.getByText("Cet identifiant est déjà pris."),
  ).toBeVisible();
  await other.close();
});

test("the session cookie is HttpOnly, Secure and SameSite=Lax (R32)", async ({
  page,
  context,
}, info) => {
  await page.goto("/");
  await register(
    page,
    identifier("cleo", info.project.name),
    "a long password",
  );
  await expect(page.locator("#profile")).toBeVisible();
  const cookie = (await context.cookies()).find((c) => c.name === "session");
  expect(cookie).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
  });
  expect(await page.evaluate("document.cookie")).not.toContain("session=");
});
