import { expect, test } from "@playwright/test";
import { registerCreator } from "./helpers.ts";

// The instance of the tests has REGISTRATION=open: anyone creates an account, even once there
// are others.

const name = (base: string, project: string): string =>
  `${base}-${project}`.slice(0, 20);

test("registration open: a new account is offered and created next to the others", async ({
  page,
  request,
}, info) => {
  expect(await (await request.get("/api/auth/registration")).json()).toEqual({
    open: true,
  });
  await registerCreator(page, name("ouv", info.project.name));
  await page.context().clearCookies();
  await page.goto("/");
  await expect(page.locator("#registration-closed")).toHaveCount(0);
  await registerCreator(page, name("ouv2", info.project.name));
});
