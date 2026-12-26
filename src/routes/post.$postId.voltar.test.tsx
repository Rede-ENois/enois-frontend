// @vitest-environment jsdom
import { type ReactNode, act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Route as PostRoute } from "./post.$postId";

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  // A rota real só empresta o componente: é ele que tem o voltar do post.
  createFileRoute: () => (options: { component: () => ReactNode }) => ({
    options,
    useParams: () => ({ postId: "post-1" }),
    useLoaderData: () => undefined,
    useSearch: () => ({}),
  }),
  useParams: () => ({ postId: "post-1" }),
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: () => undefined }));
vi.mock("@/lib/interface-context", () => ({ useInterfaceContext: () => "SOCIAL" }));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/post/post-comments", () => ({ PostComments: () => null }));
vi.mock("@/components/post/post-card", () => ({ PostCard: () => <p>post</p> }));
vi.mock("@/components/post/post-reactions", () => ({ PostReactions: () => null }));
vi.mock("@/components/report/report-button", () => ({ ReportButton: () => null }));
vi.mock("@/components/social/share-sheet", () => ({ ShareSheet: () => null }));
vi.mock("@/lib/qualify-profile-url", () => ({ qualifyProfileUrl: (url: string) => url }));
vi.mock("@/lib/post-comments-count", () => ({ POST_COMMENTS_COUNT_QUERY_KEY: ["post-comments"] }));
vi.mock("@/lib/api", () => ({ postsApi: { get: () => new Promise(() => {}) } }));

/**
 * O voltar do post usa o histórico quando o feed veio de lá (`window.history.length > 1`).
 * O caminho de "navegação pendente" não é coberto aqui: no jsdom o link do post não descarta o
 * clique a tempo da montagem do diálogo (a captura no navegador viu `back()` terminar a
 * navegação em andamento), então um teste nesse caminho passaria dos dois lados.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mount = async () => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);

  const rootRoute = createRootRoute({
    component: () => <Outlet />,
  });
  const feed = createRoute({
    getParentRoute: () => rootRoute,
    path: "/feed",
    component: () => null,
  });
  const post = createRoute({
    getParentRoute: () => rootRoute,
    path: "/post/$postId",
    component: PostRoute.options.component,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([feed, post]),
    history: createMemoryHistory({ initialEntries: ["/feed", "/post/post-1"] }),
  });

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () =>
    root.render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  );
  return { host, root, router };
};

describe("voltar do post", () => {
  let mounted: Awaited<ReturnType<typeof mount>> | undefined;

  afterEach(() => {
    if (mounted) act(() => mounted!.root.unmount());
    document.body.innerHTML = "";
    mounted = undefined;
  });

  const voltar = (host: HTMLElement) => {
    const link = [...host.querySelectorAll("a")].find(
      (item) => item.getAttribute("href") === "/feed",
    );
    if (!link) throw new Error("voltar do post não encontrado");
    return link;
  };

  it("com a navegação concluída, o voltar do post volta no histórico", async () => {
    mounted = await mount();
    const back = vi.spyOn(mounted.router.history, "back");

    await act(async () => {
      voltar(mounted!.host).click();
      await Promise.resolve();
    });

    expect(back).toHaveBeenCalled();
  });
});
