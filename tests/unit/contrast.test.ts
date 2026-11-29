import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The contrasts of the colours of the two themes (WCAG 2.1 AA): 4.5 for text, 3 for large text
// (the coloured side of the login) and for the outline of the focus.

const css = readFileSync(
  new URL("../../src/client/style.css", import.meta.url),
  "utf8",
);

/** The colours of the first block of rules after `selector`. */
function colours(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no ${selector}`);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)].map(
      ([, name = "", hex = ""]) => [name, hex],
    ),
  );
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

const TEXT: [string, string][] = [
  ["text", "bg"],
  ["text", "surface"],
  ["muted", "bg"],
  ["muted", "surface"],
  ["accent-text", "bg"],
  ["accent-text", "surface"],
  ["button-text", "button"],
  ["button-text", "button-hover"],
  ["mark-text", "mark"],
  ["taken-text", "taken"],
  ["error", "bg"],
  ["error", "surface"],
];
const LARGE: [string, string][] = [
  ["brand-text", "brand-from"],
  ["brand-text", "brand-to"],
  ["focus", "bg"],
  ["focus", "surface"],
];

const light = colours(":root");
const dark = colours(':root:not([data-theme="light"])');

describe("the colours of the themes", () => {
  it("are the ones asked", () => {
    expect(light).toMatchObject({
      bg: "#f0f0ef",
      surface: "#ffffff",
      text: "#1c1917",
      "accent-text": "#c2410c",
      button: "#f59e0b",
      "button-hover": "#f97316",
      "button-text": "#1c1917",
      "brand-from": "#f59e0b",
      "brand-to": "#ea580c",
    });
    expect(dark).toMatchObject({
      bg: "#1c1917",
      surface: "#292524",
      text: "#f5f5f4",
      "accent-text": "#fbbf24",
    });
  });

  it("are the same for the dark theme of the system and the one of the button", () => {
    expect(colours(':root[data-theme="dark"]')).toEqual(dark);
  });

  for (const [name, theme] of [
    ["light", light],
    ["dark", dark],
  ] as const) {
    it.each(TEXT)(`${name}: %s on %s is 4.5:1 at least`, (fore, back) => {
      expect(
        contrast(theme[fore] ?? "", theme[back] ?? ""),
      ).toBeGreaterThanOrEqual(4.5);
    });
    it.each(LARGE)(
      `${name}: %s on %s (large text, focus) is 3:1 at least`,
      (fore, back) => {
        expect(
          contrast(theme[fore] ?? "", theme[back] ?? ""),
        ).toBeGreaterThanOrEqual(3);
      },
    );
  }
});
