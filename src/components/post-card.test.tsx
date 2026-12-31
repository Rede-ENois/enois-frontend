// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { useLocaleStore } from "@/stores/locale.store";
import type { Community } from "@/types/application/community/community";
import type { PostView } from "@/types/application/feed/post-view";
import type { PostCardProps } from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";

import { I18nProvider } from "@/components/i18n-provider";

import { PostCard } from "./post-card";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => ({
  card: null as PostCardProps | null,
  get: vi.fn(),
  translatePost: vi.fn(),
  personalization: undefined as
    { autoTranslatePosts?: boolean; preferredLocale?: string | null } | undefined,
  mediaItems: [] as { id: string; width?: number | null }[],
}));

vi.mock("@/lib/api", () => ({
  communitiesApi: { follow: vi.fn(), unfollow: vi.fn(), get: vi.fn() },
  feedApi: { get: mocks.get, translatePost: mocks.translatePost },
  mediaApi: { get: vi.fn() },
}));
vi.mock("@/lib/api/seals", () => ({
  sealsApi: { forPost: () => Promise.resolve({ seals: [] }) },
}));
vi.mock("@/lib/use-auth", () => ({
  useAuth: () => ({ requireAuth: () => true, user: { id: "u1" } }),
  useIsAuthenticated: () => true,
}));
vi.mock("@/lib/use-personalization", () => ({
  usePersonalization: () => ({ data: mocks.personalization }),
}));
vi.mock("./post/post-notes", () => ({ PostNotes: () => null }));
vi.mock("@/lib/use-lite-mode", () => ({ useLiteMode: () => false }));
vi.mock("@/lib/feed/video-autoplay", () => ({ autoplayVideoRef: vi.fn() }));
vi.mock("@/lib/feed-scroll-restoration", () => ({ saveFeedScroll: vi.fn() }));
vi.mock("@/lib/feed/saved-posts", () => ({
  savedPostsQueryOptions: () => ({
    queryKey: [],
    queryFn: vi.fn(),
    initialPageParam: null as string | null,
  }),
}));
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/ui")>();
  return { ...actual, useToast: () => ({ toast: vi.fn() }) };
});
// O card do DS vira sonda: o que se prova aqui é o que o contêiner entrega a ele. O resto do pacote
// fica real: o card arrasta junto stores e peças que leem outras exportações dele.
vi.mock("@rede-enois/design-system/domain", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/domain")>();
  return {
    ...actual,
    PostCard: (props: PostCardProps) => {
      mocks.card = props;
      return (
        <div>
          {/* Called as the DS card calls it, with the ids only: `known` is what the container adds. */}
          {props.renderMediaGrid?.({ mediaIds: props.post.mediaIds })}
          {props.notes}
        </div>
      );
    },
    PostEditDialog: () => null,
    PostPage: () => null,
    PostSealPicker: () => null,
  };
});
// A grade real só repassa o que recebe; a sonda registra os itens que chegam para desenhar.
vi.mock("./post/media-grid", () => ({
  MediaGrid: ({ mediaIds, known }: { mediaIds: string[]; known?: { id: string }[] }) => {
    mocks.mediaItems = mediaIds.map((id) => known?.find((media) => media.id === id) ?? { id });
    return null;
  },
}));

const communityFixture = (overrides: Partial<Community> = {}): Community => ({
  id: "c1",
  name: "Jardim",
  description: null,
  topic: null,
  members: 3,
  joined: false,
  cover: null,
  avatar: null,
  ...overrides,
});

const post: PostView = {
  id: "post_1",
  authorId: "u1",
  authorUsername: "ana",
  authorName: "Ana",
  authorAvatar: null,
  type: "INSIGHT",
  content: "Olha o vídeo https://www.youtube.com/watch?v=abc123",
  tags: [],
  mediaIds: [],
  createdAt: "2026-11-03T12:00:00Z",
  visibility: "PUBLIC",
  counters: { reactions: 0, comments: 0, saves: 0, shares: 0, reposts: 0 },
  status: "ACTIVE",
};

describe("PostCard container", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  beforeEach(() => {
    mocks.card = null;
    mocks.get.mockReset();
    mocks.translatePost.mockReset();
    mocks.personalization = undefined;
    useLocaleStore.setState({ preference: null });
    mocks.mediaItems = [];
    host = document.createElement("div");
    root = createRoot(host);
    client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  });

  afterEach(() => {
    act(() => root.unmount());
    client.clear();
  });

  const render = async (node: React.ReactNode) => {
    await act(async () =>
      root.render(<QueryClientProvider client={client}>{node}</QueryClientProvider>),
    );
  };

  it("hands the media that came with the post to the grid, in the post's order", async () => {
    await render(
      <PostCard
        post={{
          ...post,
          mediaIds: ["m1", "m2"],
          media: [
            {
              id: "m2",
              cdnUrl: "/uploads/m2.webp",
              mimeType: "image/webp",
              width: 800,
              height: 600,
            },
            {
              id: "m1",
              cdnUrl: "/uploads/m1.webp",
              mimeType: "image/webp",
              width: 1200,
              height: 900,
            },
          ],
        }}
      />,
    );

    expect(mocks.mediaItems.map((item) => item.id)).toEqual(["m1", "m2"]);
    expect(mocks.mediaItems[0]).toMatchObject({ width: 1200, height: 900 });
  });

  it("leaves link videos waiting for a tap, even outside lite mode", async () => {
    // O jeito da lista é não tocar sozinho: o player de terceiro montando e desmontando conforme
    // os posts passam pela tela fazia o feed piscar.
    await render(<PostCard post={post} />);

    expect(mocks.card).not.toBeNull();
    expect(mocks.card!.autoplayLinks ?? false).toBe(false);
  });

  const settle = () =>
    act(async () => {
      for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0));
    });

  it.each([false, true])(
    "consulta o artigo somente ao abrir a edição, com mediaSpoiler=%s",
    async (mediaSpoiler) => {
      const article = { ...post, type: "ARTICLE" as const, mediaSpoiler };
      mocks.get.mockResolvedValue({ ...article, articleBody: "Corpo completo" });

      await render(<PostCard post={article} />);
      expect(mocks.get).not.toHaveBeenCalled();

      expect(mocks.card?.onEdit).toBeTypeOf("function");
      await act(async () => {
        mocks.card?.onEdit?.();
      });
      await settle();

      expect(mocks.get).toHaveBeenCalledExactlyOnceWith(post.id);
      expect(client.getQueryData<PostView>(["post", post.id])?.articleBody).toBe("Corpo completo");
    },
  );

  it("não consulta o artigo de outro autor com a flag de spoiler presente", async () => {
    await render(
      <PostCard post={{ ...post, authorId: "outro", type: "ARTICLE", mediaSpoiler: false }} />,
    );

    expect(mocks.card?.isOwner).toBe(false);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("continua buscando o HTML de página com o editor fechado", async () => {
    mocks.get.mockResolvedValue({ ...post, type: "PAGE", pageHtml: "Página completa" });

    await render(<PostCard post={{ ...post, type: "PAGE" }} />);
    await settle();

    expect(mocks.get).toHaveBeenCalledExactlyOnceWith(post.id);
    expect(mocks.card?.pageHtml).toBe("Página completa");
  });

  it("recupera a flag de spoiler de artigo antigo que não a trouxe", async () => {
    mocks.get.mockResolvedValue({
      ...post,
      type: "ARTICLE",
      articleBody: "Corpo completo",
      mediaSpoiler: true,
    });

    await render(<PostCard post={{ ...post, type: "ARTICLE" }} />);
    await settle();

    expect(mocks.get).toHaveBeenCalledExactlyOnceWith(post.id);
    expect(mocks.card?.mediaSpoiler).toBe(true);
  });

  // #521: o feed manda só `communityId`; sem a consulta da comunidade o cartão não dizia de onde
  // o post é, e o post de comunidade aparecia no feed como post comum.
  it("diz a comunidade do post no feed a partir do communityId", async () => {
    const { communitiesApi } = await import("@/lib/api");
    vi.mocked(communitiesApi.get).mockResolvedValue(
      communityFixture({ id: "c1", name: "Jardim Secreto", joined: false }),
    );

    await render(<PostCard post={{ ...post, communityId: "c1" }} />);
    await settle();

    expect(communitiesApi.get).toHaveBeenCalledWith("c1");
    expect(mocks.card?.post.community).toEqual({
      id: "c1",
      name: "Jardim Secreto",
      joined: false,
    });
    expect(mocks.card?.hrefs?.community).toBe("/comunidades/c1");
  });

  it("não consulta comunidade em post de feed comum", async () => {
    const { communitiesApi } = await import("@/lib/api");

    await render(<PostCard post={post} />);
    await settle();

    expect(communitiesApi.get).not.toHaveBeenCalled();
    expect(mocks.card?.post.community).toBeUndefined();
  });

  it("mostra o selo de apoiador ao lado do nome quando o autor é apoiador", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");

    await render(<PostCard post={{ ...post, authorApoiador: true }} />);
    const trigger = mocks.card?.renderAuthorTrigger;
    expect(trigger).toBeTypeOf("function");
    const nome = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        {trigger!(<span>Ana</span>, "name")}
      </QueryClientProvider>,
    );
    const avatar = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        {trigger!(<span>Ana</span>, "avatar")}
      </QueryClientProvider>,
    );

    expect(nome).toContain("Apoiador");
    expect(avatar).not.toContain("Apoiador");
  });

  const translationButton = (label: string): HTMLButtonElement | undefined =>
    [...host.querySelectorAll<HTMLButtonElement>("button")].find(
      (element) => element.textContent?.trim() === label,
    );

  const renderTranslated = async (foreignPost: PostView) => {
    useLocaleStore.setState({ preference: "pt-BR" });
    await render(
      <I18nProvider>
        <PostCard post={foreignPost} />
      </I18nProvider>,
    );
    await settle();
  };

  it("oferece traduzir um post em outro idioma, mostra o traduzido e volta ao original", async () => {
    mocks.translatePost.mockResolvedValue({
      postId: post.id,
      sourceLanguage: "en",
      targetLanguage: "pt-BR",
      content: "Olá mundo",
      articleBody: null,
      cached: false,
    });

    await renderTranslated({ ...post, content: "Hello world", language: "en" });

    expect(mocks.translatePost).not.toHaveBeenCalled();
    expect(mocks.card?.post.content).toBe("Hello world");

    const translate = translationButton("Traduzir");
    expect(translate).toBeDefined();
    await act(async () => translate!.click());
    await settle();

    expect(mocks.translatePost).toHaveBeenCalledExactlyOnceWith(post.id, "pt-BR");
    expect(mocks.card?.post.content).toBe("Olá mundo");

    const original = translationButton("Ver original");
    expect(original).toBeDefined();
    await act(async () => original!.click());
    await settle();

    expect(mocks.card?.post.content).toBe("Hello world");
    expect(translationButton("Traduzir")).toBeDefined();
  });

  it("refaz a tradução quando o post editado chega com outra versão", async () => {
    mocks.translatePost
      .mockResolvedValueOnce({
        postId: post.id,
        sourceLanguage: "en",
        targetLanguage: "pt-BR",
        content: "Olá mundo",
        articleBody: null,
        cached: false,
      })
      .mockResolvedValueOnce({
        postId: post.id,
        sourceLanguage: "en",
        targetLanguage: "pt-BR",
        content: "Olá mundo editado",
        articleBody: null,
        cached: false,
      });

    const foreignPost = { ...post, content: "Hello world", language: "en" };
    await renderTranslated(foreignPost);
    await act(async () => translationButton("Traduzir")!.click());
    await settle();
    expect(mocks.card?.post.content).toBe("Olá mundo");

    await renderTranslated({
      ...foreignPost,
      content: "Hello edited world",
      editedAt: "2026-12-31T15:00:00Z",
    });
    await settle();

    expect(mocks.translatePost).toHaveBeenCalledTimes(2);
    expect(mocks.card?.post.content).toBe("Olá mundo editado");
  });

  it("traduz sozinho quando a conta ligou a tradução automática", async () => {
    mocks.personalization = { autoTranslatePosts: true };
    mocks.translatePost.mockResolvedValue({
      postId: post.id,
      sourceLanguage: "en",
      targetLanguage: "pt-BR",
      content: "Olá mundo",
      articleBody: null,
      cached: true,
    });

    await renderTranslated({ ...post, content: "Hello world", language: "en" });
    await settle();

    expect(mocks.translatePost).toHaveBeenCalledWith(post.id, "pt-BR");
    expect(mocks.card?.post.content).toBe("Olá mundo");
    expect(translationButton("Ver original")).toBeDefined();
  });

  it("não oferece tradução para post no mesmo idioma ou sem idioma reconhecido", async () => {
    await renderTranslated({ ...post, content: "Olá mundo", language: "pt-BR" });
    expect(translationButton("Traduzir")).toBeUndefined();

    await act(async () => root.unmount());
    root = createRoot(host);
    await renderTranslated({ ...post, content: "Texto", language: "und" });
    expect(translationButton("Traduzir")).toBeUndefined();
    expect(mocks.translatePost).not.toHaveBeenCalled();
  });

  it("avisa quando a tradução não está disponível no ambiente", async () => {
    mocks.translatePost.mockRejectedValue(
      new ApiError(503, "TRANSLATION_UNAVAILABLE", "indisponível"),
    );

    await renderTranslated({ ...post, content: "Hello world", language: "en" });
    await act(async () => translationButton("Traduzir")!.click());
    await settle();

    expect(host.textContent).toContain(
      "A tradução de postagens não está disponível neste ambiente.",
    );
    expect(translationButton("Tentar de novo")).toBeUndefined();
    expect(mocks.card?.post.content).toBe("Hello world");
  });
});
