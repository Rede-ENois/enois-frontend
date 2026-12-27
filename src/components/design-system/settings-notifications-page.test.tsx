// @vitest-environment jsdom
import { texts } from "@/texts";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  toggle: vi.fn(),
  state: {
    push: { active: true, available: true, denied: false, busy: false, toggle: vi.fn() },
    data: undefined as Record<string, unknown> | undefined,
    loading: false,
    loadError: false,
    retry: vi.fn(),
    pending: {},
    saveStatus: "idle",
    onChange: vi.fn(),
  },
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  useRouterState: ({
    select,
  }: {
    select: (state: { location: { pathname: string } }) => unknown;
  }) => select({ location: { pathname: "/configuracoes/notificacoes" } }),
}));

vi.mock("@/components/notifications/use-notification-preferences", () => ({
  useNotificationPreferences: () => mocks.state,
}));

vi.mock("@rede-enois/design-system/domain", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/domain")>()),
  NotificationPreferences: (props: Record<string, unknown>) => (
    <div data-testid="notification-preferences">
      {`pushEnabled=${String(props.pushEnabled)} loading=${String(props.loading)} loadError=${String(props.loadError)} saveStatus=${String(props.saveStatus)}`}
    </div>
  ),
}));

const { SettingsNotificationsPage } = await import("./settings-notifications-page");

describe("Notificações", () => {
  beforeEach(() => {
    mocks.toggle.mockReset();
    mocks.state = {
      push: { active: true, available: true, denied: false, busy: false, toggle: mocks.toggle },
      data: { weeklyDigest: true },
      loading: false,
      loadError: false,
      retry: vi.fn(),
      pending: {},
      saveStatus: "idle",
      onChange: vi.fn(),
    };
  });

  it("separa os avisos do aparelho das preferências da conta", () => {
    const html = renderToStaticMarkup(<SettingsNotificationsPage />);
    expect(html).toContain(texts.settings.notifications.title);
    expect(html).toContain(texts.notificationPreferences.deviceTitle);
    expect(html).toContain(texts.settings.notifications.preferencesTitle);
    expect(html).toContain(texts.settings.notifications.deviceHint);
    expect(html).toContain("pushEnabled=true");
    expect(html).toContain(texts.notificationPreferences.deviceOn);
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="true"');
  });

  it("com a permissão negada não mostra interruptor ativo", () => {
    mocks.state = {
      ...mocks.state,
      push: { active: false, available: false, denied: true, busy: false, toggle: mocks.toggle },
    };
    const html = renderToStaticMarkup(<SettingsNotificationsPage />);
    expect(html).toContain(texts.account.menu.pushDenied);
    expect(html).not.toContain('role="switch"');
    expect(html).not.toContain(texts.notificationPreferences.deviceOn);
  });

  it("sem suporte no navegador explica em vez de esconder a seção", () => {
    mocks.state = {
      ...mocks.state,
      push: { active: false, available: false, denied: false, busy: false, toggle: mocks.toggle },
    };
    const html = renderToStaticMarkup(<SettingsNotificationsPage />);
    expect(html).toContain(texts.settings.notifications.deviceUnavailable);
    expect(html).not.toContain('role="switch"');
  });

  it("repassa carregamento, erro e status de salvamento para as preferências", () => {
    mocks.state = { ...mocks.state, loading: true, loadError: true, saveStatus: "saving" };
    const html = renderToStaticMarkup(<SettingsNotificationsPage />);
    expect(html).toContain("loading=true");
    expect(html).toContain("loadError=true");
    expect(html).toContain("saveStatus=saving");
  });
});
