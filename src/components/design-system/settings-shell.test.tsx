// @vitest-environment jsdom
import { texts } from "@/texts";
import { Palette } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ pathname: "/configuracoes" }));

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    ...rest
  }: { to: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
  useRouterState: ({
    select,
  }: {
    select: (state: { location: { pathname: string } }) => unknown;
  }) => select({ location: { pathname: router.pathname } }),
}));

const { SettingsLayout, SettingsPageHeader } = await import("./settings-shell");
const { SettingsOverviewPage } = await import("./settings-overview-page");

describe("casca da central de configurações", () => {
  beforeEach(() => {
    router.pathname = "/configuracoes";
  });

  it("mostra todas as categorias na navegação lateral e marca a seção ativa", () => {
    const html = renderToStaticMarkup(
      <SettingsLayout>
        <p>conteúdo</p>
      </SettingsLayout>,
    );

    for (const label of Object.values(texts.settings.nav)) {
      expect(html).toContain(`>${label}<`);
    }
    expect(html).toContain(`aria-label="${texts.settings.navLabel}"`);
    expect(html).toContain('aria-current="page"');
    // A visão geral é a única marcada no endereço exato.
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain('href="/configuracoes"');
    expect(html).toContain('href="/configuracoes/aparencia"');
    expect(html).toContain('href="/configuracoes/perfil"');
    expect(html).toContain('href="/configuracoes/experiencia"');
    expect(html).toContain('href="/configuracoes/bem-estar"');
    expect(html).toContain('href="/configuracoes/notificacoes"');
    expect(html).toContain('href="/configuracoes/privacidade"');
    expect(html).toContain('href="/configuracoes/rede-cooperativa"');
    expect(html).toContain('href="/configuracoes/conta"');
    expect(html).toContain("<p>conteúdo</p>");
  });

  it("marca a categoria certa em uma página filha", () => {
    router.pathname = "/configuracoes/aparencia";
    const html = renderToStaticMarkup(
      <SettingsLayout>
        <p>filha</p>
      </SettingsLayout>,
    );
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/href="\/configuracoes\/aparencia"[^>]*aria-current="page"/);
  });

  it("o cabeçalho de página traz título, descrição e o voltar do celular", () => {
    const html = renderToStaticMarkup(
      <SettingsPageHeader
        icon={Palette}
        title="Título da página"
        description="Descrição objetiva."
      />,
    );
    expect(html).toContain("<h1");
    expect(html).toContain("Título da página");
    expect(html).toContain("Descrição objetiva.");
    expect(html).toContain('href="/configuracoes"');
    expect(html).toContain(texts.settings.back);
  });

  it("a visão geral não repete o voltar", () => {
    const html = renderToStaticMarkup(
      <SettingsPageHeader icon={Palette} title="Configurações" description="Mapa." back={false} />,
    );
    expect(html).not.toContain('<a href="/configuracoes"');
  });
});

describe("visão geral das configurações", () => {
  it("lista uma categoria por cartão, com link e sem seção fictícia", () => {
    const html = renderToStaticMarkup(<SettingsOverviewPage />);
    expect(html).toContain(texts.settings.title);
    expect(html).toContain(texts.settings.description);
    expect(html).toContain(texts.settings.overview.intro);

    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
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

    // O convite de apoio abre a visão geral com o caminho para a página de doação existente.
    expect(html).toContain(texts.settings.overview.support.title);
    expect(html).toContain(texts.settings.overview.support.description);
    expect(html).toContain(texts.settings.overview.support.cta);
    expect(html.match(/href="\/apoiar"/g)).toHaveLength(1);

    for (const key of [
      "appearance",
      "profile",
      "experience",
      "wellbeing",
      "notifications",
      "privacy",
      "cooperative",
      "account",
    ] as const) {
      expect(html).toContain(texts.settings.categories[key].title);
      expect(html).toContain(texts.settings.categories[key].description);
    }
    // A visão geral é a própria página: não vira cartão de si mesma.
    expect(html).not.toContain(`>${texts.settings.nav.overview}<`);
  });
});
