// @vitest-environment jsdom
import { act } from "react";

import { useI18n } from "@/i18n/use-i18n";
import { useLocaleStore } from "@/stores/locale.store";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/components/i18n-provider";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Probe() {
  const { locale, t, setLocale } = useI18n();
  return (
    <div>
      <span>{locale}</span>

      <span>{t("settings.experience.title")}</span>

      <button type="button" onClick={() => setLocale("en")}>
        trocar
      </button>
    </div>
  );
}

describe("I18nProvider", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    vi.stubGlobal("navigator", { languages: ["es-MX"], language: "es-MX" });
    useLocaleStore.setState({ preference: null });
    host = document.createElement("div");
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    useLocaleStore.setState({ preference: null });
    vi.unstubAllGlobals();
  });

  it("detecta o idioma do aparelho e deixa a escolha trocar a interface na hora", async () => {
    await act(async () =>
      root.render(
        <I18nProvider>
          <Probe />
        </I18nProvider>,
      ),
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(host.textContent).toContain("es");
    expect(host.textContent).toContain("Experiencia");
    expect(document.documentElement.lang).toBe("es");

    await act(async () => host.querySelector("button")!.click());
    expect(host.textContent).toContain("en");
    expect(host.textContent).toContain("Experience");
    expect(document.documentElement.lang).toBe("en");
  });

  it("a preferência da conta vence o idioma do aparelho", async () => {
    useLocaleStore.setState({ preference: "en" });
    await act(async () =>
      root.render(
        <I18nProvider>
          <Probe />
        </I18nProvider>,
      ),
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(host.textContent).toContain("en");
    expect(host.textContent).toContain("Experience");
  });
});
