// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { PostView } from "@/types/application/feed/post-view";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Route as PostRoute } from "./post.$postId";

const fakePost = {
  id: "post_1",
  authorId: "user_1",
  authorUsername: "ada",
  authorName: "Ada Lovelace",
  authorAvatar: null,
  type: "INSIGHT",
  content: "Texto do post que precisa sair no HTML do servidor.",
  tags: [],
  createdAt: "2026-12-01T10:00:00Z",
  counters: { reactions: 0, comments: 0, saves: 0, shares: 0, reposts: 0 },
} as unknown as PostView;

// O API nunca responde: se o conteúdo aparece, veio do loader (SSR), não do fetch do cliente.
vi.mock("@/lib/api", () => ({
  feedApi: { get: () => new Promise(() => {}) },
  mediaApi: { get: () => new Promise(() => {}) },
}));

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  const Route = {
    useParams: () => ({ postId: "post_1" }),
    useSearch: () => ({}),
    useLoaderData: () => ({ post: fakePost, media: null }),
  };
  return {
    ...actual,
    createFileRoute: () => (options: unknown) => ({ options, ...Route }),
    useNavigate: () => vi.fn(),
    useRouter: () => ({ state: { status: "success" }, history: { back: vi.fn() } }),
    Link: ({ children }: { children?: React.ReactNode }) => <a href="/feed">{children}</a>,
  };
});

vi.mock("@/lib/require-auth", () => ({ requireAuth: () => undefined }));
vi.mock("@/lib/interface-context", () => ({ useInterfaceContext: () => "SOCIAL" }));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/post/post-comments", () => ({ PostComments: () => null }));
vi.mock("@/components/post-card", () => ({
  PostCard: ({ post }: { post: { content: string } }) => <article>{post.content}</article>,
}));
vi.mock("@/components/post/post-reactions", () => ({ PostReactions: () => null }));
vi.mock("@/components/post/rich-text", () => ({
  RichText: ({ content }: { content: string }) => <p>{content}</p>,
}));
vi.mock("@/components/list-load-error", () => ({ ListLoadError: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
let host: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root!.unmount());
  host?.remove();
  root = undefined;
  host = undefined;
});

describe("post no primeiro HTML (SSR)", () => {
  it("o conteúdo do post que o loader trouxe é renderizado sem esperar o fetch do cliente", async () => {
    const Component = PostRoute.options.component as unknown as () => React.ReactNode;
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(
        <QueryClientProvider client={queryClient}>
          <Component />
        </QueryClientProvider>,
      );
    });

    expect(host.textContent).toContain("Texto do post que precisa sair no HTML do servidor.");
  });
});
