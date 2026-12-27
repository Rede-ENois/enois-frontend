// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { TOPIC_LABELS } from "@/constants/community-topics";
import { texts } from "@/texts";
import type { Personalization } from "@/types/application/preferences/personalization";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  setPersonalization: vi.fn(),
  toast: vi.fn(),
  personalization: {} as {
    data?: Personalization;
    isPending: boolean;
    isError: boolean;
    refetch: ReturnType<typeof vi.fn>;
  },
}));

const BASE_PERSONALIZATION: Personalization = {
  likedTopics: ["TECNOLOGIA"],
  blockedTopics: ["POLITICA"],
  disabledModules: ["BLOGS"],
  nightRestReminder: true,
  nightRestDismissedOn: null,
  liteMode: false,
  batataMode: false,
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
  }) => select({ location: { pathname: "/configuracoes/experiencia" } }),
}));

vi.mock("@/lib/use-personalization", () => ({
  usePersonalization: () => mocks.personalization,
}));

vi.mock("@/lib/api", () => ({
  preferencesApi: { setPersonalization: mocks.setPersonalization },
}));

vi.mock("@rede-enois/design-system/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

const { SettingsExperiencePage } = await import("./settings-experience-page");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const flush = () =>
  act(async () => {
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setTimeout(resolve, 0));
  });

describe("Experiência", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    mocks.setPersonalization.mockReset().mockResolvedValue(BASE_PERSONALIZATION);
    mocks.toast.mockReset();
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
          <SettingsExperiencePage />
        </QueryClientProvider>,
      ),
    );
    await flush();
  }

  const button = (label: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>("button")].find(
      (element) => element.textContent?.trim() === label,
    );

  const group = (label: string): HTMLElement =>
    document.querySelector<HTMLElement>(`[role="group"][aria-label="${label}"]`)!;

  const switchFor = (label: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>('button[role="switch"]')].find((element) =>
      element.parentElement?.textContent?.includes(label),
    );

  it("mostra os três grupos com explicações distintas", async () => {
    await render();

    expect(host.textContent).toContain(texts.settings.experience.title);
    expect(host.textContent).toContain("O que quero ver");
    expect(host.textContent).toContain("Assuntos que não gosto");
    expect(host.textContent).toContain("O que não quero ver");
    // Cada grupo tem a própria explicação (recomendação x visibilidade de áreas).
    expect(host.textContent).toContain("prioridade nas recomendações");
    expect(host.textContent).toContain("evitar nos seus feeds personalizados");
    expect(host.textContent).toContain("Nada é apagado");
    expect(host.textContent).toContain(texts.settings.experience.summary(1, 1, 1));
  });

  it("salva só os três campos de experiência, sem tocar no resto", async () => {
    await render();
    await act(async () => button(texts.settings.experience.save)!.click());
    await flush();

    expect(mocks.setPersonalization).toHaveBeenCalledWith({
      likedTopics: ["TECNOLOGIA"],
      blockedTopics: ["POLITICA"],
      disabledModules: ["BLOGS"],
    });
    expect(mocks.toast).toHaveBeenCalledWith(texts.personalization.saved, "success");
  });

  it("marcar um assunto como preferido tira ele do lado que não gosto", async () => {
    await render();
    // "Política" começa bloqueada; marcar no grupo "O que quero ver" move para o outro lado.
    const liked = group("O que quero ver");
    const topic = [...liked.querySelectorAll<HTMLButtonElement>("button")].find(
      (element) => element.textContent === TOPIC_LABELS.POLITICA,
    )!;
    await act(async () => topic.click());
    await act(async () => button(texts.settings.experience.save)!.click());
    await flush();

    const sent = mocks.setPersonalization.mock.calls[0]![0] as Personalization;
    expect(sent.likedTopics).toContain("POLITICA");
    expect(sent.blockedTopics).not.toContain("POLITICA");
  });

  it("desliga uma área sem misturar com recomendação", async () => {
    await render();
    // Blogs começa desativado (switch desligado); religar tira o módulo da lista.
    const blogs = switchFor("Blogs")!;
    expect(blogs.getAttribute("aria-checked")).toBe("false");
    await act(async () => blogs.click());
    await act(async () => switchFor("Grupos")!.click());
    await act(async () => button(texts.settings.experience.save)!.click());
    await flush();

    expect(mocks.setPersonalization).toHaveBeenCalledWith(
      expect.objectContaining({ disabledModules: ["GROUPS"] }),
    );
  });

  it("avisa quando o salvamento falha", async () => {
    mocks.setPersonalization.mockRejectedValue(new Error("sem rede"));
    await render();
    await act(async () => button(texts.settings.experience.save)!.click());
    await flush();
    expect(mocks.toast).toHaveBeenCalledWith("sem rede", "error");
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
    expect(button(texts.settings.experience.save)).toBeUndefined();

    await act(async () => root.unmount());
    root = createRoot(host);
    const refetch = vi.fn();
    mocks.personalization = { data: undefined, isPending: false, isError: true, refetch };
    await render();
    expect(host.textContent).toContain(texts.settings.experience.loadError);
    await act(async () => button(texts.settings.experience.retry)!.click());
    expect(refetch).toHaveBeenCalled();
  });
});
