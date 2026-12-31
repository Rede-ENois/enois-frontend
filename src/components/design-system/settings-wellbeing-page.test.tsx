// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { Personalization } from "@/types/application/preferences/personalization";
import { defaultMessages } from "@rede-enois/design-system";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  setPersonalization: vi.fn(),
  toast: vi.fn(),
  readHealthyUsage: vi.fn(),
  writeHealthyUsage: vi.fn(),
  personalization: {} as {
    data?: Personalization;
    isPending: boolean;
    isError: boolean;
    refetch: ReturnType<typeof vi.fn>;
  },
}));

const BASE_PERSONALIZATION: Personalization = {
  likedTopics: [],
  blockedTopics: [],
  disabledModules: [],
  nightRestReminder: false,
  nightRestDismissedOn: null,
  liteMode: false,
  batataMode: false,
  whatsNewEnabled: false,
  whatsNewLastSeen: null,
};

const messages = defaultMessages.healthyUsageDialog;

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
  }) => select({ location: { pathname: "/configuracoes/experiencia" } }),
}));

vi.mock("@/lib/use-personalization", () => ({
  usePersonalization: () => mocks.personalization,
}));

vi.mock("@/lib/api", () => ({
  preferencesApi: { setPersonalization: mocks.setPersonalization },
}));

vi.mock("@/lib/healthy-usage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/healthy-usage")>()),
  readHealthyUsage: mocks.readHealthyUsage,
  writeHealthyUsage: mocks.writeHealthyUsage,
}));

vi.mock("@rede-enois/design-system/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

const { SettingsWellbeingPage } = await import("./settings-wellbeing-page");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const flush = () =>
  act(async () => {
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setTimeout(resolve, 0));
  });

describe("Bem-estar", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    mocks.setPersonalization.mockReset().mockResolvedValue(BASE_PERSONALIZATION);
    mocks.toast.mockReset();
    mocks.readHealthyUsage.mockReset().mockReturnValue({ enabled: true, minutes: 45 });
    mocks.writeHealthyUsage.mockReset().mockImplementation((config: unknown) => config);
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
          <SettingsWellbeingPage />
        </QueryClientProvider>,
      ),
    );
    await flush();
  }

  const button = (label: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>("button")].find(
      (element) => element.textContent?.trim() === label,
    );

  const switchFor = (label: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>('button[role="switch"]')].find((element) =>
      element.parentElement?.textContent?.includes(label),
    );

  it("mostra o estado atual da pausa e do descanso com os controles correspondentes", async () => {
    await render();

    expect(host.textContent).toContain(texts.settings.wellbeing.title);
    expect(host.textContent).toContain(texts.settings.wellbeing.pauseTitle);
    expect(host.textContent).toContain(texts.settings.wellbeing.restTitle);
    expect(host.textContent).toContain(texts.settings.wellbeing.pauseOn(45));
    expect(host.textContent).toContain(texts.settings.wellbeing.restOff);
    expect(switchFor(messages.switchLabel)!.getAttribute("aria-checked")).toBe("true");
    expect(host.querySelector<HTMLInputElement>("#wellbeing-minutes")!.value).toBe("45");
    expect(switchFor(messages.nightRestTitle)!.getAttribute("aria-checked")).toBe("false");
  });

  it("salva só o lembrete de descanso e grava a pausa local depois do sucesso", async () => {
    await render();
    await act(async () => switchFor(messages.nightRestTitle)!.click());
    await act(async () => button(texts.common.save)!.click());
    await flush();

    expect(mocks.setPersonalization).toHaveBeenCalledWith({ nightRestReminder: true });
    expect(mocks.writeHealthyUsage).toHaveBeenCalledWith({ enabled: true, minutes: 45 });
    expect(mocks.toast).toHaveBeenCalledWith(texts.personalization.saved, "success");
    expect(host.textContent).toContain(texts.settings.wellbeing.restOn);
  });

  it("limita os minutos ao intervalo permitido e desliga a pausa sem perder o valor", async () => {
    await render();
    const input = host.querySelector<HTMLInputElement>("#wellbeing-minutes")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(input, "999");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const enabledSwitch = switchFor(messages.switchLabel)!;
    await act(async () => enabledSwitch.click());
    expect(host.textContent).toContain(texts.settings.wellbeing.pauseOff);
    expect(input.disabled).toBe(true);

    await act(async () => button(texts.common.save)!.click());
    await flush();
    expect(mocks.writeHealthyUsage).toHaveBeenCalledWith({ enabled: false, minutes: 240 });
  });

  it("não grava a pausa local se o servidor recusar o descanso", async () => {
    mocks.setPersonalization.mockRejectedValue(new Error("falhou"));
    await render();
    await act(async () => button(texts.common.save)!.click());
    await flush();

    expect(mocks.writeHealthyUsage).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith("falhou", "error");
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

    await act(async () => root.unmount());
    root = createRoot(host);
    const refetch = vi.fn();
    mocks.personalization = { data: undefined, isPending: false, isError: true, refetch };
    await render();
    expect(host.textContent).toContain(texts.settings.wellbeing.loadError);
    await act(async () => button(texts.settings.wellbeing.retry)!.click());
    expect(refetch).toHaveBeenCalled();
  });
});
