// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";

const mocks = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  mine: vi.fn(),
  get: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useParams: () => ({ postId: "post_1" }),
  }),
  useRouter: () => ({ invalidate: vi.fn() }),
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: mocks.requireAuth }));
vi.mock("@/lib/api/blogs", () => ({
  blogsApi: { mine: mocks.mine, get: mocks.get },
}));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/blog/blog-post-editor", () => ({
  BlogPostEditor: ({ post }: { post: { title: string } }) => <div>{`editor:${post.title}`}</div>,
}));

const { Route } = await import("./blog.post.$postId");
const options = (Route as unknown as { options: Record<string, unknown> }).options;
const EditBlogPost = options.component as () => React.JSX.Element;

describe("/blog/post/$postId", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  const render = async () => {
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <EditBlogPost />
        </QueryClientProvider>,
      ),
    );
    await act(async () => new Promise<void>((done) => setTimeout(done, 0)));
  };

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.requireAuth.mockReset();
    mocks.mine.mockReset();
    mocks.get.mockReset();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    client.clear();
    vi.unstubAllGlobals();
  });

  it("pede sessão antes de abrir o editor", () => {
    expect(options.beforeLoad).toBe(mocks.requireAuth);
  });

  it("abre o editor com o post do próprio blog", async () => {
    mocks.mine.mockResolvedValue({ slug: "meu-blog" });
    mocks.get.mockResolvedValue({ items: [{ id: "post_1", title: "Meu post" }] });

    await render();

    expect(host.textContent).toContain("editor:Meu post");
    expect(mocks.get).toHaveBeenCalledWith("meu-blog");
  });

  it("diz que o post não existe quando a pessoa ainda não tem blog", async () => {
    mocks.mine.mockResolvedValue(null);

    await render();

    expect(host.textContent).toContain(texts.blog.editor.postNotFound);
    expect(host.textContent).toContain(texts.blog.editor.postNotFoundDescription);
    expect(host.querySelector("a")?.getAttribute("href")).toBe("/blogs");
    expect(host.querySelector("a")?.textContent).toBe(texts.blog.backToBlogs);
    expect(host.querySelector("button")).toBeNull();
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("diz que o post não existe quando ele não está na lista do blog", async () => {
    mocks.mine.mockResolvedValue({ slug: "meu-blog" });
    mocks.get.mockResolvedValue({ items: [{ id: "outro", title: "Outro" }] });

    await render();

    expect(host.textContent).toContain(texts.blog.editor.postNotFound);
    expect(host.querySelector("button")).toBeNull();
  });

  it("trata 404 como post inexistente, não como falha de carregamento", async () => {
    mocks.mine.mockRejectedValue(new ApiError(404, "BLOG_NOT_FOUND", "sumiu"));

    await render();

    expect(host.textContent).toContain(texts.blog.editor.postNotFound);
    expect(host.textContent).not.toContain(texts.root.error.title);
    expect(host.querySelector("button")).toBeNull();
  });

  it("mostra erro recuperável e refaz a consulta em falha de rede ou servidor", async () => {
    mocks.mine
      .mockRejectedValueOnce(new ApiError(500, "INTERNAL", "estourou"))
      .mockResolvedValueOnce({ slug: "meu-blog" });
    mocks.get.mockResolvedValue({ items: [{ id: "post_1", title: "Meu post" }] });

    await render();

    expect(host.textContent).toContain(texts.root.error.title);
    const tentar = [...host.querySelectorAll("button")].find(
      (button) => button.textContent === texts.root.error.retry,
    );
    expect(tentar).toBeDefined();

    await act(async () => tentar!.click());
    await act(async () => new Promise<void>((done) => setTimeout(done, 0)));

    expect(mocks.mine).toHaveBeenCalledTimes(2);
    expect(host.textContent).toContain("editor:Meu post");
  });
});
