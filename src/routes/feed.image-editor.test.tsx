// @vitest-environment jsdom
import { type ComponentType, act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Route } from "./feed";

const Home = (Route as unknown as { options: { component: ComponentType } }).options.component;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** O compositor do feed só envia a imagem depois do editor e da confirmação. */
const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  uploadAll: vi.fn(),
  files: { value: [] as File[] },
  compor: { value: "MEDIA" },
  create: vi.fn(),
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
    scheduled: vi.fn().mockResolvedValue([]),
    cancelScheduled: vi.fn(),
    schedule: vi.fn(),
    create: mocks.create,
    discardDraft: vi.fn().mockResolvedValue(undefined),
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
  savedPostsQueryOptions: () => ({
    queryKey: [],
    queryFn: vi.fn(),
    initialPageParam: null as string | null,
  }),
}));
vi.mock("@/lib/feed/feed-live", () => ({ useFeedLiveRefresh: vi.fn() }));
vi.mock("@/lib/use-media-upload", () => ({
  useMediaUpload: () => ({
    upload: mocks.upload,
    uploadAll: mocks.uploadAll,
    status: "idle",
    progress: 0,
    cancel: vi.fn(),
  }),
  VideoLimitError: class VideoLimitError extends Error {},
}));
vi.mock("@/lib/pull-to-refresh", () => ({
  usePullToRefresh: () => ({ pull: 0, pulling: false, trigger: false }),
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: vi.fn() }));
vi.mock("@/lib/composer-handoff", () => ({
  takeComposerFiles: () => {
    const files = mocks.files.value;
    mocks.files.value = [];
    return files;
  },
}));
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
vi.mock("@/components/html-editor", () => ({ HtmlEditor: () => null }));
vi.mock("@/components/linkedin-sync-prompt", () => ({ LinkedInSyncPrompt: () => null }));
vi.mock("@/components/moderation/conduct-lesson-dialog", () => ({
  ConductLessonDialog: () => null,
}));
vi.mock("@/components/night-rest-reminder", () => ({ NightRestReminder: () => null }));
vi.mock("@/components/post-card", () => ({ PostCard: () => null }));
vi.mock("@/components/post/poll-composer", () => ({ PollComposer: () => null }));
vi.mock("@/components/profile/profile-peek", () => ({ ProfilePeek: () => null }));
vi.mock("@/components/mention-textarea", () => ({
  MentionTextarea: () => <textarea data-testid="composer-draft" />,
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
      options,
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

class StubImage {
  naturalWidth = 200;
  naturalHeight = 100;
  width = 200;
  height = 100;
  crossOrigin = "";
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(_value: string) {
    queueMicrotask(() => this.onload?.());
  }
}

function fakeContext() {
  return {
    filter: "none",
    strokeStyle: "",
    fillStyle: "",
    lineWidth: 0,
    lineCap: "",
    lineJoin: "",
    font: "",
    textBaseline: "",
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    drawImage: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    ellipse: vi.fn(),
    fillText: vi.fn(),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({
      data: new Uint8ClampedArray(Math.max(1, w * h * 4)).fill(255),
    }),
    putImageData: vi.fn(),
  };
}

const esperarAte = async (condicao: () => boolean) => {
  for (let volta = 0; volta < 150; volta += 1) {
    if (condicao()) return true;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
  return condicao();
};

const botao = (texto: string) =>
  [...document.body.querySelectorAll("button")].find((item) => item.textContent?.includes(texto));

describe("compositor do feed com editor de imagem", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem("connect-grow-last-topic", "TECNOLOGIA");
    mocks.compor.value = "MEDIA";
    mocks.files.value = [new File(["original"], "foto.png", { type: "image/png" })];
    mocks.upload.mockImplementation(
      async (
        _file: File,
        _purpose: string,
        _attachment: string,
        onPhase?: (phase: string) => void,
      ) => {
        onPhase?.("preparing");
        onPhase?.("uploading");
        onPhase?.("reviewing");
        return { mediaId: "media-1", cdnUrl: "https://cdn/media-1" };
      },
    );
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("Image", StubImage);
    const RealURL = globalThis.URL;
    class StubURL extends RealURL {
      static createObjectURL = vi.fn(() => `blob:preview-${Math.random()}`);
      static revokeObjectURL = vi.fn();
    }
    vi.stubGlobal("URL", StubURL);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      fakeContext() as unknown as CanvasRenderingContext2D,
    );
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback, type) => {
      callback(new Blob(["editada"], { type: type ?? "image/png" }));
    });
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    document.body.innerHTML = "";
    client.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  const mount = async () => {
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Home />
        </QueryClientProvider>,
      ),
    );
  };

  it("abre o editor antes de qualquer upload e envia o arquivo editado só após confirmar", async () => {
    await mount();
    expect(await esperarAte(() => Boolean(document.querySelector('[role="dialog"]')))).toBe(true);
    expect(document.body.textContent).toContain("Editar imagem");
    // A imagem original não é enviada enquanto a pessoa edita.
    expect(mocks.upload).not.toHaveBeenCalled();

    const confirmar = botao("Usar imagem")!;
    await act(async () => confirmar.click());
    expect(await esperarAte(() => mocks.upload.mock.calls.length > 0)).toBe(true);

    const [arquivo, purpose, attachment] = mocks.upload.mock.calls[0];
    expect(purpose).toBe("POST_IMAGE");
    expect(typeof attachment).toBe("string");
    expect((arquivo as File).name).toBe("foto-editada.png");
    expect((arquivo as File).type).toBe("image/png");
    expect((arquivo as File).size).toBeGreaterThan(0);
    // O arquivo enviado é o resultado do editor, não o original selecionado.
    expect(arquivo).not.toBe(mocks.files.value[0]);
  });

  it("cancelar a edição descarta a imagem sem chamar o upload", async () => {
    await mount();
    expect(await esperarAte(() => Boolean(document.querySelector('[role="dialog"]')))).toBe(true);

    await act(async () => botao("Cancelar")!.click());
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(mocks.upload).not.toHaveBeenCalled();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it("mostra o feedback de NSFW quando o backend recusa a imagem final", async () => {
    const { ApiError } = await import("@/lib/api-client");
    mocks.upload.mockRejectedValueOnce(
      new ApiError(422, "IMAGE_CONTENT_NOT_ALLOWED", "conteúdo não permitido"),
    );
    await mount();
    expect(await esperarAte(() => Boolean(document.querySelector('[role="dialog"]')))).toBe(true);
    await act(async () => botao("Usar imagem")!.click());
    expect(
      await esperarAte(() => document.body.textContent?.includes("Imagem não aprovada") ?? false),
    ).toBe(true);
    expect(mocks.upload).toHaveBeenCalledOnce();
  });
});
