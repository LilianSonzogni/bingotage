import { describe, expect, it } from "vitest";
import { createI18nProvider } from "../../src/shared/i18n.ts";

describe("createI18nProvider", () => {
  const translations = {
    project_name: "Bingotage",
    tagline_1: "Transformez votre temps perdu en partie gagnée",
    tagline_2: "L'art de survivre aux discours interminables",
  };

  it("creates a provider that returns the correct values for project_name", () => {
    const provider = createI18nProvider(translations);
    expect(provider.get("project_name")).toBe(translations.project_name);
  });

  it("creates a provider that returns the correct values for tagline_1", () => {
    const provider = createI18nProvider(translations);
    expect(provider.get("tagline_1")).toBe(translations.tagline_1);
  });

  it("creates a provider that returns the correct values for tagline_2", () => {
    const provider = createI18nProvider(translations);
    expect(provider.get("tagline_2")).toBe(translations.tagline_2);
  });

  it("returns an empty string for unknown keys", () => {
    const provider = createI18nProvider(translations);
    expect(provider.get("unknown_key")).toBe("");
  });
});
