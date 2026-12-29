// @vitest-environment jsdom
import { type ComponentType, act, useState } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { PostView } from "@/types/application/feed/post-view";
import type { PostCardProps } from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Route } from "./feed";

const Home = (Route as unknown as { options: { component: ComponentType } }).options.component;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Regressão: uma publicação nova chegando ao feed enquanto a pessoa escreve um comentário não
 * pode remontar o card (o que fecha os comentários e apaga o rascunho local da interação). O
 * primeiro card de "Para você" trocava de chave ao virar índice 1; além disso, a chegada de posts
 * novos precisa ser segurada antes do paint enquanto a pessoa lê, com o aviso de novos posts.
 */
const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  aba: { value: undefined as string | undefined },
}));

vi.mock("@/lib/api", () => ({
  authApi: { oauthProviders: vi.fn().mockResolvedValue([]) },
  communitiesApi: { follow: vi.fn(), unfollow: vi.fn() },
  corporateApi: { status: vi.fn().mockResolvedValue({ state: "ACTIVE" }) },
  eventsApi: { list: vi.fn().mockResolvedValue({ items: [] }) },
  feedApi: {
    list: mocks.list,
    corporate: vi.fn().mockResolvedValue({ items: [], nextCursor: null, lastSeenAt: null }),
    scheduled: vi.fn().mockResolvedValue([]),
    draft: vi.fn().mockResolvedValue({ draft: null }),
    saveDraft: vi.fn(),
    discardDraft: vi.fn(),
    create: vi.fn(),
  },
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
vi.mock("@/lib/use-personalization", () => ({
  usePersonalization: () => ({ data: { disabledModules: [] }, isSuccess: true }),
}));
vi.mock("@/components/projects/featured-project-card", () => ({ FeaturedProjectCard: () => null }));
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
vi.mock("@/lib/pull-to-refresh", () => ({
  usePullToRefresh: () => ({ pull: 0, pulling: false, trigger: false }),
}));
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
vi.mock("@/components/games/today-games-card", () => ({ TodayGamesCard: () => null }));
vi.mock("@/components/html-editor", () => ({ HtmlEditor: () => <textarea data-testid="html" /> }));
vi.mock("@/components/linkedin-sync-prompt", () => ({ LinkedInSyncPrompt: () => null }));
vi.mock("@/components/moderation/conduct-lesson-dialog", () => ({
  ConductLessonDialog: () => null,
}));
vi.mock("@/components/night-rest-reminder", () => ({ NightRestReminder: () => null }));
vi.mock("@/components/post-card", () => ({
  PostCard: ({ post }: PostCardProps) => {
    // Estado local como o dos comentários abertos: se o card remontar, o texto some.
    const [text, setText] = useState("");
    return (
      <div data-testid={`post-${post.id}`}>
        <textarea
          data-testid={`draft-${post.id}`}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
    );
  },
}));
vi.mock("@/components/post/poll-composer", () => ({ PollComposer: () => null }));
vi.mock("@/components/profile/profile-peek", () => ({ ProfilePeek: () => null }));
vi.mock("@/components/mention-textarea", () => ({ MentionTextarea: () => <textarea /> }));
vi.mock("@/components/post/media-grid", () => ({ MediaGrid: () => null }));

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
      useSearch: () => ({ aba: mocks.aba.value, compor: undefined }),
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
vi.mock("@rede-enois/design-system/domain", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/domain")>();
  return {
    ...actual,
    PortfolioFeedEntry: () => <div data-testid="portfolio-entry" />,
  };
});

const makePost = (id: string): PostView => ({
  id,
  authorId: "u1",
  authorUsername: "ana",
  authorName: "Ana",
  authorAvatar: null,
  type: "INSIGHT",
  content: `post ${id}`,
  tags: [],
  mediaIds: [],
  createdAt: "2026-11-03T12:00:00Z",
  visibility: "PUBLIC",
  counters: { reactions: 0, comments: 0, saves: 0, shares: 0, reposts: 0 },
  status: "ACTIVE",
});

const page = (ids: string[]) => ({
  items: ids.map(makePost),
  nextCursor: null,
  lastSeenAt: null,
});

describe("publicação nova no feed durante um comentário", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.list.mockReset().mockResolvedValue(page(["p1", "p2"]));
    Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
    vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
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
  });

  async function openFeed(tab: string) {
    mocks.aba.value = tab;
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Home />
        </QueryClientProvider>,
      ),
    );
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
  }

  function writeDraft(postId: string) {
    act(() => {
      const draft = host.querySelector<HTMLTextAreaElement>(`[data-testid="draft-${postId}"]`)!;
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
      setter.call(draft, "meu comentário");
      draft.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  async function arrive(tab: string, ids: string[]) {
    await act(async () => {
      client.setQueryData(["feed", tab, "", ""], {
        pages: [page(ids)],
        pageParams: [null],
      });
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }

  it.each(["ALL", "FOR_YOU"])(
    "preserva o texto digitado quando uma ou mais publicações novas chegam (%s)",
    async (tab) => {
      await openFeed(tab);
      writeDraft("p1");
      expect(host.querySelector<HTMLTextAreaElement>('[data-testid="draft-p1"]')?.value).toBe(
        "meu comentário",
      );

      await arrive(tab, ["novo-2", "novo-1", "p1", "p2"]);

      expect(host.querySelector<HTMLTextAreaElement>('[data-testid="draft-p1"]')?.value).toBe(
        "meu comentário",
      );
      expect(host.querySelector('[data-testid="post-novo-2"]')).not.toBeNull();
      expect(host.querySelector('[data-testid="post-p1"]')).not.toBeNull();
    },
  );

  it.each(["ALL", "FOR_YOU"])(
    "segura a publicação nova com o aviso quando a pessoa está lendo mais abaixo (%s)",
    async (tab) => {
      Object.defineProperty(window, "scrollY", { configurable: true, value: 600 });
      await openFeed(tab);
      writeDraft("p1");

      await arrive(tab, ["novo", "p1", "p2"]);

      expect(host.querySelector('[data-testid="post-novo"]')).toBeNull();
      expect(host.querySelector<HTMLTextAreaElement>('[data-testid="draft-p1"]')?.value).toBe(
        "meu comentário",
      );
      const notice = [...host.querySelectorAll("button")].find((button) =>
        button.textContent?.includes(texts.feed.newPostsCount(1)),
      );
      expect(notice).toBeDefined();

      await act(async () => notice!.click());

      expect(host.querySelector('[data-testid="post-novo"]')).not.toBeNull();
      expect(host.querySelector<HTMLTextAreaElement>('[data-testid="draft-p1"]')?.value).toBe(
        "meu comentário",
      );
    },
  );
});
