// @vitest-environment jsdom
import { type ComponentType, act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Route } from "./feed";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const Home = (Route as unknown as { options: { component: ComponentType } }).options.component;

const mocks = vi.hoisted(() => ({
  desktop: true,
  lite: false,
  accountLite: false,
  prefsReady: true,
  disabledModules: [] as string[],
}));

vi.mock("@/lib/api", () => ({
  authApi: { oauthProviders: vi.fn().mockResolvedValue([]) },
  communitiesApi: { follow: vi.fn(), unfollow: vi.fn() },
  corporateApi: { status: vi.fn().mockResolvedValue({ state: "ACTIVE" }) },
  eventsApi: { list: vi.fn().mockResolvedValue({ items: [] }) },
  feedApi: {
    list: vi.fn().mockResolvedValue({ items: [], nextCursor: null, lastSeenAt: null }),
    corporate: vi.fn().mockResolvedValue({ items: [], nextCursor: null, lastSeenAt: null }),
    scheduled: vi.fn().mockResolvedValue([]),
  },
  mediaApi: { get: vi.fn() },
  networkApi: {
    suggestions: vi.fn().mockResolvedValue([
      {
        id: "u2",
        username: "bia",
        name: "Bia",
        headline: "Dev",
        avatar: null,
        avatarFrame: null,
        nameStyle: null,
      },
    ]),
  },
  profileApi: { me: vi.fn().mockResolvedValue({ id: "u1" }) },
}));
vi.mock("@/lib/api/seals", () => ({
  sealsApi: { forPost: vi.fn().mockResolvedValue({ seals: [], mySeals: [] }) },
}));
vi.mock("@/lib/use-auth", () => ({
  useAuth: () => ({ requireAuth: () => true, user: { id: "u1" } }),
  useIsAuthenticated: () => true,
}));
vi.mock("@/lib/use-lite-mode", () => ({ useLiteMode: () => mocks.lite }));
vi.mock("@/lib/use-personalization", () => ({
  usePersonalization: () => ({
    data: mocks.prefsReady
      ? {
          disabledModules: mocks.disabledModules,
          liteMode: mocks.accountLite,
          batataMode: false,
        }
      : undefined,
    isSuccess: mocks.prefsReady,
  }),
}));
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
  useMediaUpload: () => ({ upload: vi.fn(), uploadAll: vi.fn(), status: "idle" }),
  VideoLimitError: class VideoLimitError extends Error {},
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
vi.mock("@/components/feed/company-prompt-card", () => ({ CompanyPromptCard: () => null }));
vi.mock("@/components/feed/post-type-picker", () => ({ PostTypePicker: () => null }));
vi.mock("@/components/feed/professional-composer-notice", () => ({
  ProfessionalComposerNotice: () => null,
}));
vi.mock("@/components/games/today-games-card", () => ({
  TodayGamesCard: () => <div data-testid="today-games" />,
}));
vi.mock("@/components/projects/featured-project-card", () => ({
  FeaturedProjectCard: ({ enabled }: { enabled: boolean }) => (
    <div data-testid="featured-projects" data-enabled={String(enabled)} />
  ),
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
vi.mock("@/components/mention-textarea", () => ({ MentionTextarea: () => null }));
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
      useSearch: () => ({ aba: undefined, compor: undefined }),
      useNavigate: () => vi.fn(),
    }),
  };
});
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/ui")>();
  return { ...actual, useToast: () => ({ toast: vi.fn() }) };
});
vi.mock("@rede-enois/design-system/patterns", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/patterns")>();
  return { ...actual, InfiniteScroll: () => null };
});

let host: HTMLDivElement;
let root: Root;
let client: QueryClient;
let originalMatchMedia: typeof window.matchMedia;

const settle = () => act(async () => new Promise<void>((done) => setTimeout(done, 0)));

async function renderFeed() {
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <Home />
      </QueryClientProvider>,
    );
  });
  await settle();
  await settle();
}

beforeEach(() => {
  mocks.desktop = true;
  mocks.lite = false;
  mocks.accountLite = false;
  mocks.prefsReady = true;
  mocks.disabledModules = [];
  originalMatchMedia = window.matchMedia;
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: mocks.desktop,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  client.clear();
  window.matchMedia = originalMatchMedia;
});

describe("rail do feed: projeto em destaque", () => {
  it("fica entre Jogos hoje e sugestões no desktop com o módulo ligado", async () => {
    await renderFeed();

    const today = host.querySelector('[data-testid="today-games"]');
    const featured = host.querySelector('[data-testid="featured-projects"]');
    const suggestionsTitle = [...host.querySelectorAll("h2")].find((heading) =>
      heading.textContent?.includes("Sugestões para você"),
    );

    expect(today).not.toBeNull();
    expect(featured?.getAttribute("data-enabled")).toBe("true");
    expect(suggestionsTitle).toBeDefined();
    expect(
      today!.compareDocumentPosition(featured!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      featured!.compareDocumentPosition(suggestionsTitle!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it.each([
    ["no celular", { desktop: false }],
    ["no modo lite", { lite: true }],
    ["com o modo lite só na preferência da conta", { accountLite: true }],
    ["com o módulo desligado", { disabledModules: ["COMMUNITY_PROJECTS"] }],
    ["enquanto as preferências não carregam", { prefsReady: false }],
  ] as const)("não habilita o destaque %s", async (_nome, overrides) => {
    Object.assign(mocks, overrides);
    await renderFeed();

    const featured = host.querySelector('[data-testid="featured-projects"]');
    expect(featured?.getAttribute("data-enabled")).toBe("false");
  });
});
