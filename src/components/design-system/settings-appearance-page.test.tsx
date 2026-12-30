// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { Personalization } from "@/types/application/preferences/personalization";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  clearPreview: vi.fn(),
  reset: vi.fn(),
  setPersonalization: vi.fn(),
  toast: vi.fn(),
  writeLiteMode: vi.fn(),
  writeForceMotion: vi.fn(),
  writeCardTilt: vi.fn(),
  writeBatataMode: vi.fn(),
  readForceMotion: vi.fn(() => false),
  readCardTilt: vi.fn(() => false),
  prefersReducedMotion: vi.fn(() => false),
  personalization: {
    data: undefined as Personalization | undefined,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  },
}));

const BASE_PERSONALIZATION: Personalization = {
  likedTopics: [],
  blockedTopics: [],
  disabledModules: [],
  nightRestReminder: true,
  nightRestDismissedOn: null,
  liteMode: false,
  batataMode: false,
  whatsNewEnabled: false,
  whatsNewLastSeen: null,
};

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
  useRouterState: ({
    select,
  }: {
    select: (state: { location: { pathname: string } }) => unknown;
  }) => select({ location: { pathname: "/configuracoes/aparencia" } }),
}));

vi.mock("@/components/appearance/use-appearance-panel-state", () => ({
  useAppearancePanelState: () => ({
    panel: { marker: "painel-do-tema" },
    clearPreview: mocks.clearPreview,
    reset: mocks.reset,
  }),
}));

vi.mock("@/lib/use-personalization", () => ({
  usePersonalization: () => mocks.personalization,
}));

vi.mock("@/lib/api", () => ({
  preferencesApi: { setPersonalization: mocks.setPersonalization },
}));

vi.mock("@/lib/lite-mode", () => ({
  prefersReducedMotion: mocks.prefersReducedMotion,
  readCardTilt: mocks.readCardTilt,
  readForceMotion: mocks.readForceMotion,
  writeCardTilt: mocks.writeCardTilt,
  writeForceMotion: mocks.writeForceMotion,
  writeLiteMode: mocks.writeLiteMode,
}));

vi.mock("@/lib/batata-mode", () => ({
  writeBatataMode: mocks.writeBatataMode,
}));

vi.mock("@rede-enois/design-system/domain", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/domain")>()),
  AppearancePanel: (props: Record<string, unknown>) => (
    <div data-testid="appearance-panel">{String(props.marker)}</div>
  ),
  AppearanceResetButton: ({ onReset }: { onReset: () => void }) => (
    <button type="button" onClick={onReset}>
      Restaurar
    </button>
  ),
}));

vi.mock("@rede-enois/design-system/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

const { SettingsAppearancePage } = await import("./settings-appearance-page");

const flush = () =>
  act(async () => {
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setTimeout(resolve, 0));
  });

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Aparência do aplicativo", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    mocks.clearPreview.mockReset();
    mocks.reset.mockReset();
    mocks.setPersonalization.mockReset().mockResolvedValue(BASE_PERSONALIZATION);
    mocks.toast.mockReset();
    mocks.writeLiteMode.mockReset();
    mocks.writeForceMotion.mockReset();
    mocks.writeCardTilt.mockReset();
    mocks.writeBatataMode.mockReset();
    mocks.readForceMotion.mockReturnValue(false);
    mocks.readCardTilt.mockReturnValue(false);
    mocks.prefersReducedMotion.mockReturnValue(false);
    mocks.personalization = {
      data: { ...BASE_PERSONALIZATION },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    };
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    document.body.innerHTML = "";
  });

  async function render() {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    await act(async () =>
      root.render(
        <QueryClientProvider client={queryClient}>
          <SettingsAppearancePage />
        </QueryClientProvider>,
      ),
    );
    await flush();
  }

  const switchFor = (label: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>('button[role="switch"]')].find((button) =>
      button.parentElement?.textContent?.includes(label),
    );

  const button = (label: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>("button")].find(
      (element) => element.textContent?.trim() === label,
    );

  it("separa o tema do app e aponta a personalização pública para outra página", async () => {
    await render();

    expect(host.textContent).toContain(texts.settings.appearance.title);
    expect(host.textContent).toContain(texts.settings.appearance.themeTitle);
    expect(host.textContent).toContain(texts.settings.appearance.visualTitle);
    expect(host.querySelector("[data-testid=appearance-panel]")?.textContent).toBe(
      "painel-do-tema",
    );
    const link = [...host.querySelectorAll("a")].find(
      (anchor) => anchor.getAttribute("href") === "/configuracoes/perfil",
    );
    expect(link?.textContent).toContain(texts.settings.appearance.profileLink);

    await act(async () => button("Restaurar")!.click());
    expect(mocks.reset).toHaveBeenCalled();
  });

  it("mostra as preferências visuais do aparelho e salva só o lite", async () => {
    await render();

    expect(host.textContent).toContain(texts.settings.appearance.performanceTitle);
    expect(host.textContent).toContain(texts.settings.appearance.motionTitle);
    expect(host.textContent).toContain("Modo lite");
    expect(host.textContent).toContain("Modo BATATA");
    expect(host.textContent).toContain("Efeito 3D no cartão de perfil");
    // O sistema não pediu menos movimento: a chave de forçar animações não aparece.
    expect(switchFor("Manter as animações")).toBeUndefined();

    await act(async () => switchFor("Modo lite")!.click());
    expect(mocks.setPersonalization).not.toHaveBeenCalled();

    await act(async () => button("Salvar")!.click());
    await flush();

    expect(mocks.setPersonalization).toHaveBeenCalledWith({ liteMode: true });
    expect(mocks.writeLiteMode).toHaveBeenCalledWith(true);
    expect(mocks.writeForceMotion).toHaveBeenCalledWith(false);
    expect(mocks.writeCardTilt).toHaveBeenCalledWith(false);
    expect(mocks.toast).toHaveBeenCalledWith(texts.settings.appearance.saved, "success");
  });

  it("BATATA aplica e grava no clique; se o servidor recusar, volta e avisa", async () => {
    await render();
    await act(async () => switchFor("Modo BATATA")!.click());
    await flush();

    expect(mocks.setPersonalization).toHaveBeenCalledWith({ batataMode: true });
    expect(mocks.writeBatataMode).toHaveBeenCalledWith(true);

    mocks.setPersonalization.mockRejectedValueOnce(new Error("recusado"));
    mocks.writeBatataMode.mockClear();
    await act(async () => switchFor("Modo BATATA")!.click());
    await flush();

    expect(mocks.writeBatataMode).toHaveBeenCalledWith(false);
    expect(mocks.toast).toHaveBeenCalledWith("recusado", "error");
  });

  it("só oferece forçar animações quando o sistema pede menos movimento, e desliga com lite", async () => {
    mocks.prefersReducedMotion.mockReturnValue(true);
    await render();

    const forceMotion = switchFor("Manter as animações")!;
    expect(forceMotion).toBeDefined();
    expect(forceMotion.disabled).toBe(false);

    await act(async () => switchFor("Modo lite")!.click());
    expect(switchFor("Manter as animações")!.disabled).toBe(true);
  });

  it("mostra carregando e erro com nova tentativa", async () => {
    mocks.personalization = {
      data: undefined,
      isPending: true,
      isError: false,
      refetch: vi.fn(),
    };
    await render();
    expect(host.querySelector('[role="status"]')).not.toBeNull();
    expect(host.textContent).not.toContain("Modo lite");

    await act(async () => root.unmount());
    root = createRoot(host);
    const refetch = vi.fn();
    mocks.personalization = {
      data: undefined,
      isPending: false,
      isError: true,
      refetch,
    };
    await render();
    expect(host.textContent).toContain(texts.settings.appearance.loadError);
    await act(async () => button("Tentar de novo")!.click());
    expect(refetch).toHaveBeenCalled();
  });

  it("sair da página encerra qualquer tema em prévia", async () => {
    await render();
    await act(async () => root.unmount());
    expect(mocks.clearPreview).toHaveBeenCalled();
  });
});
