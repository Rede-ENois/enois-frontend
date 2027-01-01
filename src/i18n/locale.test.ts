import { describe, expect, it, vi } from "vitest";

import { detectDeviceLocale, languageName, normalizeAppLocale, translate } from "./locale";

describe("i18n", () => {
  it("normaliza tags de idioma conhecidas para os três idiomas do app", () => {
    expect(normalizeAppLocale("pt")).toBe("pt-BR");
    expect(normalizeAppLocale("pt_BR")).toBe("pt-BR");
    expect(normalizeAppLocale("en-US")).toBe("en");
    expect(normalizeAppLocale("es-419")).toBe("es");
    expect(normalizeAppLocale("fr")).toBeNull();
    expect(normalizeAppLocale("")).toBeNull();
    expect(normalizeAppLocale(null)).toBeNull();
  });

  it("detecta o idioma do aparelho pela ordem de preferência e cai em pt-BR", () => {
    vi.stubGlobal("navigator", { languages: ["es-MX", "en-US"], language: "es-MX" });
    expect(detectDeviceLocale()).toBe("es");

    vi.stubGlobal("navigator", { languages: ["fr-FR", "en-GB"], language: "fr-FR" });
    expect(detectDeviceLocale()).toBe("en");

    vi.stubGlobal("navigator", { languages: ["fr-FR"], language: "fr-FR" });
    expect(detectDeviceLocale()).toBe("pt-BR");
    vi.unstubAllGlobals();
  });

  it("traduz os catálogos de desenvolvimento e interpola parâmetros", () => {
    expect(translate("pt-BR", "settings.experience.title")).toBe("Experiência");
    expect(translate("en", "settings.experience.title")).toBe("Experience");
    expect(translate("es", "settings.experience.title")).toBe("Experiencia");
    expect(translate("pt-BR", "postTranslation.translatedFrom", { language: "inglês" })).toBe(
      "Traduzido do inglês",
    );
    expect(translate("en", "postTranslation.translatedFrom", { language: "Spanish" })).toBe(
      "Translated from Spanish",
    );
  });

  it("traduz o nome do idioma de origem no idioma da interface", () => {
    expect(languageName("pt-BR", "en")).toBe("inglês");
    expect(languageName("en", "es")).toBe("Spanish");
    expect(languageName("es", "pt-BR")).toBe("portugués");
  });

  it("os três catálogos têm exatamente as mesmas chaves do catálogo-fonte", async () => {
    const [pt, en, es] = await Promise.all([
      import("./messages-pt-br"),
      import("./messages-en"),
      import("./messages-es"),
    ]);
    const keys = Object.keys(pt.ptBrMessages).sort();
    expect(Object.keys(en.enMessages).sort()).toEqual(keys);
    expect(Object.keys(es.esMessages).sort()).toEqual(keys);
    for (const key of keys) {
      expect(pt.ptBrMessages[key as keyof typeof pt.ptBrMessages]).toBeTruthy();
      expect(en.enMessages[key as keyof typeof en.enMessages]).toBeTruthy();
      expect(es.esMessages[key as keyof typeof es.esMessages]).toBeTruthy();
    }
  });
});
