// @vitest-environment happy-dom
import jsQR from "jsqr";
import { describe, expect, it, vi } from "vitest";
import { gamePage } from "../../src/client/game-page.ts";
import { QUIET_ZONE, qrCode } from "../../src/client/qr-code.ts";
import { shareBox } from "../../src/client/share-box.ts";
import { fakeGamesApi, find, rootElement, textOf } from "./fakes.ts";

const LINK =
  "https://bingo.example/join/4f1c2d3e-5a6b-4c7d-8e9f-0a1b2c3d4e5f?game=0d8e7f6a-5b4c-4d3e-9f2a-1b0c9d8e7f6a";
/** The pixels of a module, in the image given to the decoder. */
const SCALE = 4;

/** The side of `svg`, in modules, and its dark modules, read back from its path alone. */
function modules(svg: SVGSVGElement): { side: number; dark: Set<string> } {
  const box = (svg.getAttribute("viewBox") ?? "").split(" ").map(Number);
  expect(box.slice(0, 2)).toEqual([0, 0]);
  expect(box[2]).toBe(box[3]);
  const d = svg.querySelector("path")?.getAttribute("d") ?? "";
  // Nothing but squares of one module: a stray command would draw what the decoder misses.
  expect(d).toMatch(/^(M\d+ \d+h1v1h-1z)+$/);
  const dark = new Set(
    [...d.matchAll(/M(\d+) (\d+)/g)].map(([, x, y]) => `${x},${y}`),
  );
  return { side: box[2] ?? 0, dark };
}

/** What a camera reads from `svg`: its modules drawn black on white, then decoded. */
function read(svg: SVGSVGElement): string | undefined {
  const { side, dark } = modules(svg);
  const width = side * SCALE;
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let i = 0; i < width * width; i += 1) {
    const x = Math.floor((i % width) / SCALE);
    const y = Math.floor(Math.floor(i / width) / SCALE);
    if (dark.has(`${x},${y}`)) pixels.fill(0, i * 4, i * 4 + 3);
  }
  return jsQR(pixels, width, width, { inversionAttempts: "dontInvert" })?.data;
}

describe("the QR code of a link", () => {
  it("reads back as the link itself", () => {
    expect(read(qrCode(LINK, "QR code"))).toBe(LINK);
    expect(read(qrCode("https://b.example/join/x?game=y", "QR code"))).toBe(
      "https://b.example/join/x?game=y",
    );
  });

  it("is black on white whatever the theme, with the quiet zone of the standard", () => {
    const svg = qrCode(LINK, "QR code");
    const { side, dark } = modules(svg);
    const ground = find<SVGRectElement>(svg, "rect");
    expect(ground.getAttribute("fill")).toBe("#fff");
    expect(ground.getAttribute("width")).toBe(String(side));
    expect(ground.getAttribute("height")).toBe(String(side));
    expect(find(svg, "path").getAttribute("fill")).toBe("#000");
    expect(dark.size).toBeGreaterThan(0);
    for (const module of dark) {
      const [x = -1, y = -1] = module.split(",").map(Number);
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(QUIET_ZONE);
      expect(Math.max(x, y)).toBeLessThan(side - QUIET_ZONE);
    }
  });

  it("is an image named for screen readers", () => {
    const svg = qrCode(LINK, "QR code du lien des joueurs");
    expect(svg.getAttribute("role")).toBe("img");
    expect(svg.getAttribute("aria-label")).toBe("QR code du lien des joueurs");
  });
});

describe("the QR code in the box of the link", () => {
  it("opens in a dialog with the link under it, and closes", () => {
    const root = rootElement();
    root.append(shareBox(LINK));
    const dialog = find<HTMLDialogElement>(root, "#qr-dialog");
    expect(dialog.open).toBe(false);
    expect(textOf(root, "#share-qr")).toBe("Afficher le QR code");

    find<HTMLButtonElement>(root, "#share-qr").click();
    expect(dialog.open).toBe(true);
    expect(textOf(dialog, "#qr-title")).toBe(
      "Scannez pour rejoindre la partie",
    );
    const svg = find<SVGSVGElement>(dialog, "svg");
    expect(svg.getAttribute("aria-label")).toBe("QR code du lien des joueurs");
    expect(read(svg)).toBe(LINK);
    expect(textOf(dialog, ".qr-link")).toBe(LINK);

    find<HTMLButtonElement>(dialog, ".dialog-close").click();
    expect(dialog.open).toBe(false);
  });

  it("closes on a click on the backdrop, not on the code", () => {
    const root = rootElement();
    root.append(shareBox(LINK));
    const dialog = find<HTMLDialogElement>(root, "#qr-dialog");
    find<HTMLButtonElement>(root, "#share-qr").click();
    find(dialog, "svg").dispatchEvent(
      new MouseEvent("click", { bubbles: true }),
    );
    expect(dialog.open).toBe(true);
    dialog.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(dialog.open).toBe(false);
  });

  it("on the page of a game, is the code of the whole link of the players", async () => {
    const root = rootElement();
    await gamePage(root, {
      gameId: "g1",
      api: fakeGamesApi(),
      origin: "https://bingo.example",
      onSessionLost: vi.fn(),
    });
    const dialog = find<HTMLDialogElement>(root, "#qr-dialog");
    const link = "https://bingo.example/join/token?game=g1";
    expect(textOf(dialog, ".qr-link")).toBe(link);
    expect(read(find<SVGSVGElement>(dialog, "svg"))).toBe(link);
  });
});
