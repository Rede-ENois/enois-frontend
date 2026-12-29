// @vitest-environment jsdom
import { act } from "react";

import { texts } from "@/texts";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    className,
  }: {
    to: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
}));

const { SettingsOverviewPage } = await import("./settings-overview-page");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Visão geral das configurações", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
  });

  async function render() {
    await act(async () => root.render(<SettingsOverviewPage />));
  }

  it("mostra o convite de apoio com link para a página de doação existente", async () => {
    await render();

    const supportLink = [...host.querySelectorAll("a")].find(
      (anchor) => anchor.textContent === texts.settings.overview.support.cta,
    );
    expect(supportLink).toBeDefined();
    expect(supportLink?.getAttribute("href")).toBe("/apoiar");

    const heading = [...host.querySelectorAll("h2")].find(
      (element) => element.textContent === texts.settings.overview.support.title,
    );
    expect(heading).toBeDefined();
    expect(heading?.id).toBeTruthy();

    const supportSection = heading?.closest("section");
    expect(supportSection?.getAttribute("aria-labelledby")).toBe(heading?.id);
    expect(supportSection?.textContent).toContain(texts.settings.overview.support.description);

    // O convite aparece uma vez só, antes da grade de categorias.
    expect(
      [...host.querySelectorAll("h2")].filter(
        (element) => element.textContent === texts.settings.overview.support.title,
      ),
    ).toHaveLength(1);
    const firstCategoryLink = [...host.querySelectorAll("a")].find(
      (anchor) => anchor.getAttribute("href") === "/configuracoes/aparencia",
    );
    expect(
      supportLink!.compareDocumentPosition(firstCategoryLink!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("mantém o índice com todas as categorias e seus links", async () => {
    await render();

    const hrefs = [...host.querySelectorAll("a")].map((anchor) => anchor.getAttribute("href"));
    expect(hrefs).toEqual([
      "/apoiar",
      "/configuracoes/aparencia",
      "/configuracoes/perfil",
      "/configuracoes/experiencia",
      "/configuracoes/bem-estar",
      "/configuracoes/notificacoes",
      "/configuracoes/privacidade",
      "/configuracoes/rede-cooperativa",
      "/configuracoes/conta",
    ]);

    expect(host.textContent).toContain(texts.settings.categories.appearance.title);
    expect(host.textContent).toContain(texts.settings.categories.profile.title);
    expect(host.textContent).toContain(texts.settings.categories.experience.title);
    expect(host.textContent).toContain(texts.settings.categories.wellbeing.title);
    expect(host.textContent).toContain(texts.settings.categories.notifications.title);
    expect(host.textContent).toContain(texts.settings.categories.privacy.title);
    expect(host.textContent).toContain(texts.settings.categories.cooperative.title);
    expect(host.textContent).toContain(texts.settings.categories.account.title);
  });
});
