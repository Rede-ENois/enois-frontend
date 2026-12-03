// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Home } from "./feed";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * #1194: o agendado não é só um "X". O detalhe diz o que o servidor guardou, o que impediria a
 * publicação na hora marcada e como trazer o post de volta ao compositor; e o "Agendar" mostra
 * a prévia antes de enviar.
 */

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  schedule: vi.fn(),
  cancel: vi.fn(),
  scheduled: vi.fn(),
  draft: { value: "" },
  pageHtml: { value: "" },
  compor: { value: "POST" },
}));

vi.mock("@/lib/api", () => ({
  authApi: { oauthProviders: vi.fn().mockResolvedValue([]) },
  communitiesApi: { follow: vi.fn(), unfollow: vi.fn() },
  companiesApi: { mine: vi.fn().mockResolvedValue([]) },
  corporateApi: { status: vi.fn().mockResolvedValue({ state: "ACTIVE" }) },
  eventsApi: { list: vi.fn().mockResolvedValue({ items: [] }) },
  feedApi: {
    list: vi.fn().mockResolvedValue({ items: [], nextCursor: null, lastSeenAt: null }),
    corporate: vi.fn().mockResolvedValue({ items: [], nextCursor: null, lastSeenAt: null }),
    scheduled: mocks.scheduled,
    cancelScheduled: mocks.cancel,
    schedule: mocks.schedule,
    create: mocks.create,
  },
  gamesApi: { trendingToday: vi.fn().mockResolvedValue([]) },
  mediaApi: { get: vi.fn() },
  networkApi: { suggestions: vi.fn().mockResolvedValue([]) },
  profileApi: { me: vi.fn().mockResolvedValue({ id: "u1" }) },
}));
vi.mock("@/lib/api/seals", () => ({
  sealsApi: { forPost: vi.fn().mockResolvedValue({ seals: [], mySeals: [] }) },
}));
vi.mock("@/lib/use-auth", () => ({
  useAuth: () => ({ requireAuth: () => true, user: { id: "u1" } }),
  useIsAuthenticated: () => true,
}));
vi.mock("@/lib/use-lite-mode", () => ({ useLiteMode: () => false }));
vi.mock("@/lib/feed/video-autoplay", () => ({ autoplayVideoRef: vi.fn() }));
vi.mock("@/lib/feed-scroll-restoration", () => ({
  saveFeedScroll: vi.fn(),
  readFeedScroll: vi.fn(() => null),
  clearFeedScroll: vi.fn(),
  canReachScroll: vi.fn(() => false),
}));
vi.mock("@/lib/feed/saved-posts", () => ({
  savedPostsQueryOptions: () => ({ queryKey: [], queryFn: vi.fn() }),
}));
vi.mock("@/lib/feed/feed-live", () => ({ useFeedLiveRefresh: vi.fn() }));
vi.mock("@/lib/use-media-upload", () => ({
  useMediaUpload: () => ({ upload: vi.fn(), uploadAll: vi.fn(), status: "idle" }),
  VideoLimitError: class VideoLimitError extends Error {},
}));
vi.mock("@/lib/pull-to-refresh", () => ({
  usePullToRefresh: () => ({ pull: 0, pulling: false, trigger: false }),
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: vi.fn() }));
vi.mock("@/lib/composer-handoff", () => ({ takeComposerFiles: vi.fn(() => []) }));
vi.mock("@/lib/interface-context", () => ({
  useInterfaceContext: () => "SOCIAL",
  effectiveIdentity: () => "SOCIAL",
  professionalProfileState: () => "ACTIVE",
}));

vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/events/saci-spot", () => ({ SaciSpot: () => null }));
vi.mock("@/components/events/saci-duel-banner", () => ({ SaciDuelBanner: () => null }));
vi.mock("@/components/feed/post-type-picker", () => ({ PostTypePicker: () => null }));
vi.mock("@/components/feed/professional-composer-notice", () => ({
  ProfessionalComposerNotice: () => null,
}));
// Página: o editor vira um campo onde o HTML entra direto.
vi.mock("@/components/html-editor", () => ({
  HtmlEditor: ({ value, onChange }: { value: string; onChange: (html: string) => void }) => (
    <textarea
      data-testid="composer-page"
      value={value}
      onChange={(event) => {
        mocks.pageHtml.value = event.target.value;
        onChange(event.target.value);
      }}
    />
  ),
}));
vi.mock("@/components/linkedin-sync-prompt", () => ({ LinkedInSyncPrompt: () => null }));
vi.mock("@/components/moderation/conduct-lesson-dialog", () => ({
  ConductLessonDialog: () => null,
}));
vi.mock("@/components/night-rest-reminder", () => ({ NightRestReminder: () => null }));
vi.mock("@/components/post-card", () => ({ PostCard: () => null }));
vi.mock("@/components/post/poll-composer", () => ({ PollComposer: () => null }));
vi.mock("@/components/profile/profile-peek", () => ({ ProfilePeek: () => null }));
vi.mock("@/components/mention-textarea", () => ({
  MentionTextarea: ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (value: string, ids: string[]) => void;
  }) => (
    <textarea
      data-testid="composer-draft"
      value={value}
      onChange={(event) => {
        mocks.draft.value = event.target.value;
        onChange(event.target.value, []);
      }}
    />
  ),
}));

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    Link: ({ children }: { children?: React.ReactNode }) => <a>{children}</a>,
    useLocation: () => ({ pathname: "/feed" }),
    useRouterState: () => ({ location: { pathname: "/feed" } }),
    useMatch: () => ({}),
    createFileRoute: () => (options: Record<string, unknown>) => ({
      ...options,
      useSearch: () => ({ aba: undefined, compor: mocks.compor.value }),
      useNavigate: () => vi.fn(),
    }),
  };
});

vi.mock("@rede-enois/design-system/domain", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/domain")>();
  return { ...actual, TodayGamesCard: () => null };
});
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/ui")>();
  return { ...actual, useToast: () => ({ toast: vi.fn() }) };
});
vi.mock("@rede-enois/design-system/patterns", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/patterns")>();
  return { ...actual, InfiniteScroll: () => null };
});

const agendado = {
  id: "s1",
  type: "INSIGHT",
  content: "Conteúdo guardado do agendado",
  topic: "TECNOLOGIA",
  scheduledAt: "2026-12-01T15:00:00Z",
  createdAt: "2026-11-29T15:00:00Z",
  attempts: 0,
  lastError: null,
};

const botao = (host: HTMLElement, texto: string) =>
  [...host.querySelectorAll("button")].find((item) => item.textContent?.includes(texto));

describe("detalhe do agendado (#1194)", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  const mount = async () => {
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Home />
        </QueryClientProvider>,
      ),
    );
    await act(async () => {});
  };

  // Abre o detalhe do agendado e espera o re-render: a lista pode chegar num tique depois do
  // mount, então o clique é repetido até o detalhe aparecer. A espera é relógio de verdade (o
  // runner do CI é mais lento que o tique falso), com um teto curto por tentativa.
  const aberto = async () => {
    const conferido = () => Boolean(host.querySelector('[data-testid="scheduled-recheck"]'));
    const detalhes = () => botao(host, texts.feed.composer.scheduledDetails);
    for (let tentativa = 0; tentativa < 20 && !conferido(); tentativa += 1) {
      detalhes()?.click();
      for (let espera = 0; espera < 25 && !conferido(); espera += 1) {
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 20));
        });
      }
    }
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.scheduled.mockResolvedValue([agendado]);
    mocks.cancel.mockResolvedValue({ id: "s1", status: "CANCELLED" });
    mocks.compor.value = "POST";
    localStorage.setItem("connect-grow-last-topic", "TECNOLOGIA");
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    client.clear();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("o detalhe confere o agendado e diz que ele está pronto", async () => {
    await mount();
    expect(host.textContent).toContain("Conteúdo guardado do agendado");
    await act(async () => {});
    await aberto();

    const conferencia = host.querySelector('[data-testid="scheduled-recheck"]');
    expect(conferencia?.textContent).toContain(texts.feed.composer.scheduledRecheck);
    expect(conferencia?.textContent).toContain(texts.feed.composer.scheduledReady);
  });

  it("a conferência aponta o que impediria a publicação, como o motivo do servidor", async () => {
    mocks.scheduled.mockResolvedValue([{ ...agendado, lastError: "CONTA_RESTRITA" }]);
    await mount();
    await aberto();

    const conferencia = host.querySelector('[data-testid="scheduled-recheck"]');
    expect(conferencia?.textContent).toContain("CONTA_RESTRITA");
    expect(conferencia?.textContent).not.toContain(texts.feed.composer.scheduledReady);
  });

  it("a prévia mostra o texto que vai ao ar", async () => {
    await mount();
    await act(async () => {});
    await aberto();
    act(() => botao(host, texts.feed.composer.scheduledPreview)?.click());
    await act(async () => {});

    const dialogo = [...document.querySelectorAll('[role="dialog"]')].find((item) =>
      item.textContent?.includes("Conteúdo guardado do agendado"),
    );
    expect(dialogo).not.toBeUndefined();
    expect(dialogo?.textContent).toContain(texts.feed.composer.scheduledPreviewNote);
  });

  it("trazer para o compositor devolve o texto e tira o agendado da fila", async () => {
    await mount();
    await act(async () => {});
    await aberto();
    act(() => botao(host, texts.feed.composer.scheduledEdit)?.click());
    await act(async () => {});

    expect(mocks.cancel).toHaveBeenCalledWith("s1");
    const area = host.querySelector<HTMLTextAreaElement>('[data-testid="composer-draft"]');
    expect(area?.value).toBe("Conteúdo guardado do agendado");
  });
});

describe("prévia antes de agendar (#1194)", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  const mount = async () => {
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Home />
        </QueryClientProvider>,
      ),
    );
    await act(async () => {});
  };

  const escrever = async (testId: string, valor: string) => {
    // O compositor monta no efeito do mount: sob carga no runner ele chega depois do primeiro tique.
    for (
      let espera = 0;
      espera < 50 && !host.querySelector(`[data-testid="${testId}"]`);
      espera += 1
    ) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
      });
    }
    const campo = host.querySelector<HTMLTextAreaElement>(`[data-testid="${testId}"]`);
    expect(campo).not.toBeNull();
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(campo!, valor);
      campo!.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.scheduled.mockResolvedValue([]);
    mocks.schedule.mockResolvedValue({
      ...agendado,
      scheduledAt: "2026-12-02T15:00:00Z",
    });
    mocks.compor.value = "POST";
    localStorage.setItem("connect-grow-last-topic", "TECNOLOGIA");
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    client.clear();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("o Agendar mostra a prévia e só manda no segundo clique, com a conferência à vista", async () => {
    mocks.compor.value = "POST";
    await mount();
    await escrever("composer-draft", "Texto que vai ao ar");

    act(() => botao(host, texts.feed.composer.schedule)?.click());
    await act(async () => {});
    const data = host.querySelector<HTMLInputElement>('input[type="datetime-local"]');
    expect(data).not.toBeNull();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(data!, "2026-12-02T12:00");
      data!.dispatchEvent(new Event("input", { bubbles: true }));
    });

    act(() => botao(host, texts.feed.composer.scheduleConfirm)?.click());
    await act(async () => {});

    // Primeiro clique: nada saiu; a prévia está aberta com o texto e "Voltar ao compositor".
    expect(mocks.schedule).not.toHaveBeenCalled();
    const previa = document.querySelector('[data-testid="publish-preview"]');
    expect(previa?.textContent).toContain("Texto que vai ao ar");
    const voltar = [...document.querySelectorAll("button")].find((item) =>
      item.textContent?.includes(texts.feed.composer.scheduledBack),
    );
    expect(voltar).toBeDefined();

    act(() => voltar!.click());
    await act(async () => {});
    expect(document.querySelector('[data-testid="publish-preview"]')).toBeNull();

    // De volta ao compositor, o Agendar abre a prévia outra vez — e o segundo clique envia.
    act(() => botao(host, texts.feed.composer.scheduleConfirm)?.click());
    await act(async () => {});
    expect(mocks.schedule).not.toHaveBeenCalled();
    expect(document.querySelector('[data-testid="publish-preview"]')).not.toBeNull();
    const confirmar = [...document.querySelectorAll("button")].find(
      (item) =>
        item.textContent?.includes(texts.feed.composer.scheduleConfirm) &&
        item.closest('[role="dialog"]') !== null,
    );
    await act(async () => {
      confirmar!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await act(async () => {});
    expect(mocks.schedule).toHaveBeenCalledTimes(1);
    expect(mocks.schedule.mock.calls[0]![0]).toMatchObject({
      type: "INSIGHT",
      content: "Texto que vai ao ar",
      topic: "TECNOLOGIA",
    });
  });
});
