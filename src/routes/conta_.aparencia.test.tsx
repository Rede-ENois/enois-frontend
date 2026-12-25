// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * Página única de "Aparência e personalização" (`/conta/aparencia`): o app informa o que
 * montar; o design system desenha. Aqui se prende o contrato do app com a view.
 */

const mocks = vi.hoisted(() => ({
  useCurrentUser: vi.fn(),
  byUsername: vi.fn(),
}));

vi.mock("@/lib/require-auth", () => ({ requireAuth: () => undefined }));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/lib/current-user", () => ({ useCurrentUser: mocks.useCurrentUser }));
vi.mock("@/lib/api", () => ({
  contributorSealsApi: { byUsername: mocks.byUsername },
  marketplaceApi: { purchases: vi.fn().mockResolvedValue([]) },
  themesApi: { get: vi.fn() },
  profileApi: { setProfileAppearance: vi.fn() },
  preferencesApi: { setPersonalization: vi.fn() },
  cosmeticsApi: { setNameStyle: vi.fn(), setContributorTagColor: vi.fn() },
}));
vi.mock("@/lib/use-auth", () => ({
  useIsAuthenticated: () => true,
  isAuthenticated: () => true,
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  useNavigate: () => vi.fn(),
  useRouterState: () => "/conta/aparencia",
}));
vi.mock("@/lib/batata-mode", () => ({ writeBatataMode: vi.fn() }));
vi.mock("@/lib/healthy-usage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/healthy-usage")>()),
  readHealthyUsage: () => ({ enabled: false, minutes: 30 }),
}));
vi.mock("@/lib/lite-mode", () => ({
  prefersReducedMotion: () => false,
  readCardTilt: () => false,
  readForceMotion: () => false,
  writeCardTilt: vi.fn(),
  writeForceMotion: vi.fn(),
  writeLiteMode: vi.fn(),
}));
vi.mock("@/lib/use-personalization", () => ({
  usePersonalization: () => ({
    data: {
      likedTopics: [],
      blockedTopics: [],
      disabledModules: [],
      nightRestReminder: true,
      liteMode: false,
      batataMode: false,
    },
  }),
}));
vi.mock("@/stores/preferences.store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/stores/preferences.store")>()),
  usePreferencesStore: (select: (state: Record<string, unknown>) => unknown) =>
    select({
      theme: "dark",
      setTheme: vi.fn(),
      themeSettings: {},
      setThemeSettings: vi.fn(),
      resetThemeSettings: vi.fn(),
      themeCollection: null,
      setThemeCollection: vi.fn(),
      previewThemeCollection: null,
      setPreviewThemeCollection: vi.fn(),
      widgetBackground: null,
      setWidgetBackground: vi.fn(),
      pageBackground: null,
      setPageBackground: vi.fn(),
      revealSensitiveMedia: false,
      setRevealSensitiveMedia: vi.fn(),
      displayNameFont: null,
      setDisplayNameFont: vi.fn(),
      displayNameColor: null,
      setDisplayNameColor: vi.fn(),
      displayNameTheme: null,
      setDisplayNameTheme: vi.fn(),
    }),
}));
vi.mock("@/components/design-system/healthy-usage-panel", () => ({
  HealthyUsagePanel: () => <p>painel de uso saudável</p>,
}));
vi.mock("@/components/notifications/notification-preferences-panel", () => ({
  NotificationPreferencesPanel: () => <p>painel de avisos</p>,
}));
vi.mock("@/components/wallet/owned-items", () => ({
  OwnedItems: () => <p>itens possuídos</p>,
}));
vi.mock("@/components/appearance/profile-look-dialog-parts", () => ({
  ProfileIdentityTab: () => <p>identidade do perfil</p>,
  OwnedItemsTab: () => <p>aba de itens</p>,
}));
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/ui")>()),
  useToast: () => ({ toast: vi.fn() }),
}));
// A view do DS é um contrato: aqui ela devolve o que o app mandou, para o teste prender o que
// o app passa (voltar, tema com restaurar, vitrine, uso saudável, privacidade).
vi.mock("@rede-enois/design-system/domain", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/domain")>()),
  AccountAppearance: (props: Record<string, unknown>) => (
    <div>
      <span>voltar={String(props.backHref)}</span>

      <span>tema-reset={typeof (props.appTheme as { onReset?: unknown })?.onReset}</span>

      <span>vitrine={props.profileLook ? "sim" : "nao"}</span>

      <span>uso-saudavel={props.wellbeing ? "sim" : "nao"}</span>

      <span>
        privacidade=
        {String((props.privacy as { revealSensitiveMedia?: boolean })?.revealSensitiveMedia)}
      </span>
    </div>
  ),
}));

const { Route } = await import("./conta_.aparencia");
const options = (Route as unknown as { options: Record<string, unknown> }).options;
const RouteComponent = (options as { component: () => React.JSX.Element }).component;

const renderPage = () =>
  renderToStaticMarkup(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouteComponent />
    </QueryClientProvider>,
  );

describe("Aparência e personalização", () => {
  afterEach(() => {
    mocks.useCurrentUser.mockReset();
    mocks.byUsername.mockReset();
  });

  it("monta a página única com todas as seções e o restaurar do tema", () => {
    mocks.useCurrentUser.mockReturnValue({
      data: {
        username: "amelissariver",
        name: "Mel",
        profileAppearance: null,
        nameFont: null,
        nameColor: null,
        nameTheme: null,
        contributorTagColor: null,
      },
    });
    mocks.byUsername.mockResolvedValue([]);

    const html = renderPage();
    expect(html).toContain("voltar=/conta");
    expect(html).toContain("tema-reset=function");
    expect(html).toContain("vitrine=sim");
    expect(html).toContain("uso-saudavel=sim");
    expect(html).toContain("privacidade=false");
  });

  it("continua desenhando sem o perfil carregado (o tema e a privacidade já aparecem)", () => {
    mocks.useCurrentUser.mockReturnValue({ data: undefined });

    const html = renderPage();
    expect(html).toContain("voltar=/conta");
    expect(html).toContain("tema-reset=function");
    expect(html).toContain("privacidade=false");
  });

  it("aponta o título da aba", () => {
    const head = (options as { head?: () => { meta: { title: string }[] } }).head;
    expect(head?.().meta[0].title).toContain("Aparência e personalização");
  });
});
