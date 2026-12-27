// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  match: true,
  requireAuth: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  redirect: (options: Record<string, unknown>) => ({ __redirect: options }),
  useMatchRoute: () => () => state.match,
  Outlet: () => <p>filho</p>,
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: state.requireAuth }));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/design-system/settings-overview-page", () => ({
  SettingsOverviewPage: () => <p>visão geral</p>,
}));
vi.mock("@/components/design-system/settings-shell", () => ({
  SettingsLayout: ({ children }: { children: React.ReactNode }) => <nav>{children}</nav>,
}));

const { Route } = await import("./configuracoes");
const layout = (Route as unknown as { options: Record<string, unknown> }).options;
const LayoutComponent = layout.component as () => React.JSX.Element;

describe("rota /configuracoes", () => {
  beforeEach(() => {
    state.match = true;
    state.requireAuth.mockClear();
  });

  it("exige sessão e define o título da aba", () => {
    (layout.beforeLoad as () => void)();
    expect(state.requireAuth).toHaveBeenCalled();
    const head = (layout.head as () => { meta: { title: string }[] })();
    expect(head.meta[0].title).toBe("Configurações · Énóis");
  });

  it("no endereço exato mostra a visão geral dentro da casca", () => {
    const html = renderToStaticMarkup(<LayoutComponent />);
    expect(html).toContain("<nav>");
    expect(html).toContain("visão geral");
    expect(html).not.toContain("filho");
  });

  it("em uma categoria renderiza a filha pelo Outlet dentro da casca", () => {
    state.match = false;
    const html = renderToStaticMarkup(<LayoutComponent />);
    expect(html).toContain("<nav>");
    expect(html).toContain("filho");
    expect(html).not.toContain("visão geral");
  });
});

describe("endereços antigos das configurações", () => {
  it.each([
    ["./conta", "/configuracoes/conta"],
    ["./conta_.aparencia", "/configuracoes/aparencia"],
    ["./notificacoes.preferencias", "/configuracoes/notificacoes"],
  ] as const)("%s redireciona para %s", async (path, target) => {
    const mod = (await import(path)) as {
      Route: { options: Record<string, unknown> };
    };
    const beforeLoad = mod.Route.options.beforeLoad as () => void;
    state.requireAuth.mockClear();
    let thrown: unknown;
    try {
      beforeLoad();
    } catch (error) {
      thrown = error;
    }
    expect(state.requireAuth).toHaveBeenCalled();
    expect(thrown).toEqual({ __redirect: { to: target, replace: true } });
  });
});
