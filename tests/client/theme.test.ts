// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { storedTheme, THEME_KEY, themeToggle } from "../../src/client/theme.ts";
import { find, rootElement } from "./fakes.ts";

function memory(start: Record<string, string> = {}) {
  const items = new Map(Object.entries(start));
  return {
    getItem: vi.fn((key: string) => items.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => void items.set(key, value)),
  };
}

function shown(
  prefersDark: boolean,
  storage: () => ReturnType<typeof memory> | undefined,
) {
  const place = rootElement();
  const root = document.createElement("html");
  themeToggle(place, { root, storage, prefersDark: () => prefersDark });
  return {
    place,
    root,
    button: find<HTMLButtonElement>(place, "#theme-toggle"),
  };
}

describe("the themes", () => {
  it("follow the system until the button is used", () => {
    expect(shown(false, () => memory()).button.getAttribute("aria-label")).toBe(
      "Thème sombre",
    );
    const dark = shown(true, () => memory());
    expect(dark.root.dataset.theme).toBeUndefined();
    expect(dark.button.getAttribute("aria-label")).toBe("Thème clair");
  });

  it("switch with the button, and keep the choice", () => {
    const storage = memory();
    const { root, button } = shown(false, () => storage);
    button.click();
    expect(root.dataset.theme).toBe("dark");
    expect(storage.setItem).toHaveBeenCalledWith(THEME_KEY, "dark");
    expect(button.getAttribute("aria-label")).toBe("Thème clair");
    button.click();
    expect(root.dataset.theme).toBe("light");
    expect(button.getAttribute("aria-label")).toBe("Thème sombre");
  });

  it("take back the choice kept, over the system", () => {
    const { root, button } = shown(true, () =>
      memory({ [THEME_KEY]: "light" }),
    );
    expect(root.dataset.theme).toBe("light");
    expect(button.getAttribute("aria-label")).toBe("Thème sombre");
  });

  it("work without a storage, or with one that throws, or a value not theirs", () => {
    const throwing = () => {
      throw new Error("blocked");
    };
    expect(storedTheme({ storage: throwing })).toBeUndefined();
    expect(storedTheme({ storage: () => undefined })).toBeUndefined();
    expect(
      storedTheme({ storage: () => memory({ [THEME_KEY]: "pink" }) }),
    ).toBeUndefined();
    const failing = {
      getItem: () => null,
      setItem: () => {
        throw new Error("full");
      },
    };
    const place = rootElement();
    const root = document.createElement("html");
    themeToggle(place, {
      root,
      storage: () => failing,
      prefersDark: () => false,
    });
    find<HTMLButtonElement>(place, "#theme-toggle").click();
    expect(root.dataset.theme).toBe("dark");
  });
});
