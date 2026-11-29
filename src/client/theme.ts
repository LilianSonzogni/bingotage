// The light and dark themes: the one of the system, unless the person chose the other with the
// button; the choice is kept in localStorage, read and written under try/catch (a private window
// or a blocked storage just forget it).
import { t } from "../shared/i18n.ts";
import { h } from "./dom.ts";
import { icon } from "./icons.ts";

export type Theme = "light" | "dark";

/** The key of the choice in localStorage; index.html reads it too, before the page draws. */
export const THEME_KEY = "bingotage-theme";

export interface ThemeDeps {
  /** The element whose data-theme sets the theme: the <html> of the page. */
  readonly root: HTMLElement;
  /** The storage of the choice; undefined or throwing, nothing is kept. */
  readonly storage: () => Pick<Storage, "getItem" | "setItem"> | undefined;
  /** Whether the system asks for the dark theme. */
  readonly prefersDark: () => boolean;
}

/** The theme chosen and kept, or undefined. */
export function storedTheme(
  deps: Pick<ThemeDeps, "storage">,
): Theme | undefined {
  try {
    const value = deps.storage()?.getItem(THEME_KEY);
    return value === "light" || value === "dark" ? value : undefined;
  } catch {
    return undefined;
  }
}

/** The theme shown now: the one chosen, or the one of the system. */
export function currentTheme(deps: ThemeDeps): Theme {
  const chosen = deps.root.dataset.theme;
  if (chosen === "light" || chosen === "dark") return chosen;
  return deps.prefersDark() ? "dark" : "light";
}

/** Fill `place` with the button that switches to the other theme, and keeps the choice. */
export function themeToggle(place: HTMLElement, deps: ThemeDeps): void {
  const kept = storedTheme(deps);
  if (kept !== undefined) deps.root.dataset.theme = kept;
  const button = h("button", {
    type: "button",
    id: "theme-toggle",
    class: "icon",
  });
  // The icon of the theme it switches to; its label says it.
  const label = (): void => {
    const dark = currentTheme(deps) === "dark";
    const text = dark ? t("theme.toLight") : t("theme.toDark");
    button.setAttribute("aria-label", text);
    button.title = text;
    button.replaceChildren(icon(dark ? "sun" : "moon"));
  };
  button.addEventListener("click", () => {
    const next: Theme = currentTheme(deps) === "dark" ? "light" : "dark";
    deps.root.dataset.theme = next;
    try {
      deps.storage()?.setItem(THEME_KEY, next);
    } catch {
      // Not kept: the page still shows the theme chosen.
    }
    label();
  });
  label();
  place.replaceChildren(button);
}
