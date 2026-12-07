import { expect, test, type Locator } from "@playwright/test";
import jsqr from "jsqr";
import { createGame, registerCreator } from "./helpers.ts";

// jsqr is CommonJS: under Node its function is the module, and its `default` as well.
const jsQR = jsqr.default;

// The QR code of the link of the players: shown in large on a click, as the browser draws it,
// and read back by a decoder as a camera would, in the dark theme too.

const name = (base: string, project: string): string =>
  `${base}-${project}`.slice(0, 20);

/** What a camera reads from the screenshot of `code`: the browser turns the PNG into pixels
 * (a script in a string, as the tests are typed without the DOM), the decoder reads them. */
async function read(code: Locator): Promise<string | undefined> {
  const png = (await code.screenshot()).toString("base64");
  const { width, height, data } = (await code.page().evaluate(`(async () => {
    const image = new Image();
    image.src = "data:image/png;base64,${png}";
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    return { width: pixels.width, height: pixels.height, data: [...pixels.data] };
  })()`)) as { width: number; height: number; data: number[] };
  return jsQR(Uint8ClampedArray.from(data), width, height)?.data;
}

test("the QR code of the link shows in large, reads as the link, and closes", async ({
  page,
}, info) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await registerCreator(page, name("qr", info.project.name));
  await createGame(page);
  const link = (await page.locator("#share-link").textContent()) ?? "";
  expect(link).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/join\//);

  await page.getByRole("button", { name: "Afficher le QR code" }).click();
  const dialog = page.getByRole("dialog", {
    name: "Scannez pour rejoindre la partie",
  });
  await expect(dialog).toBeVisible();
  const code = dialog.getByRole("img", { name: "QR code du lien des joueurs" });
  await expect(code).toBeVisible();
  await expect(dialog.locator(".qr-link")).toHaveText(link);

  // Large, and whole on the screen: on a phone as on a computer.
  const box = await code.boundingBox();
  const viewport = page.viewportSize();
  expect(box?.width).toBeGreaterThanOrEqual(250);
  expect((box?.x ?? -1) >= 0 && (box?.y ?? -1) >= 0).toBe(true);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(
    viewport?.width ?? 0,
  );
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(
    viewport?.height ?? 0,
  );
  expect(await read(code)).toBe(link);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Afficher le QR code" }).click();
  await dialog.getByRole("button", { name: "Fermer" }).click();
  await expect(dialog).toBeHidden();
});
