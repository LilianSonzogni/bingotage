import { describe, expect, it } from "vitest";
import {
  createI18nProvider,
  defaultI18nProvider,
  LANGUAGES,
  providerFor,
  t,
} from "../../src/shared/i18n.ts";
import { fr } from "../../src/shared/texts/fr.ts";

describe("the texts of the interface (R13, R24)", () => {
  it("are French by default, with the name and the taglines of the project", () => {
    expect(defaultI18nProvider.get("app.name")).toBe("Bingotage");
    expect(t("app.tagline")).toBe(
      "Transformez votre temps perdu en partie gagnée",
    );
    expect(t("app.tagline2")).toBe(
      "L'art de survivre aux discours interminables",
    );
  });

  it("have a text for every key", () => {
    for (const [key, text] of Object.entries(fr)) {
      expect(text.trim(), key).not.toBe("");
    }
  });

  it("replace each {name} by its value, and leave an unknown one", () => {
    expect(t("auth.loggedAs", { identifier: "ana" })).toBe("Connecté : ana");
    expect(t("auth.loggedAs")).toBe("Connecté : {identifier}");
  });

  it("come from the provider given, so that another language needs no other code", () => {
    const english = createI18nProvider({
      "auth.loggedAs": "Logged in: {identifier}",
    });
    expect(t("auth.loggedAs", { identifier: "ana" }, english)).toBe(
      "Logged in: ana",
    );
  });

  it("fall back to French for a language without a table", () => {
    expect(Object.keys(LANGUAGES)).toEqual(["fr"]);
    expect(providerFor("en-GB").get("auth.logout")).toBe(fr["auth.logout"]);
    expect(providerFor("fr-CA").get("auth.logout")).toBe(fr["auth.logout"]);
  });
});
