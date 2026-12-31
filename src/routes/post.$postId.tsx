import { useEffect } from "react";

import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";

import { usePostCardStore } from "@/stores/post-card.store";
import { texts } from "@/texts";
import type { HomeTab } from "@/types/routes/feed/home-tab";
import { PostCardSkeletons } from "@rede-enois/design-system/domain";
import { ArrowLeft, FileQuestion, TriangleAlert } from "lucide-react";

import { feedApi, mediaApi } from "@/lib/api";
import { ApiError } from "@/lib/api-client";
import { buildPostShareMeta } from "@/lib/open-graph";
import { backTargetOf } from "@/lib/post-back-target";
import { throwNotFoundOn404UnlessSessionHint } from "@/lib/route-not-found";
import { canonicalLink, canonicalUrl, jsonLd, postJsonLd, publicPostPath } from "@/lib/seo";

import { AppContainer } from "@/components/app-container";
import { RouteFallbackView } from "@/components/design-system/route-fallback-view";
import { ListLoadError } from "@/components/list-load-error";
import { PostCard } from "@/components/post-card";
import { RichText } from "@/components/post/rich-text";

export const Route = createFileRoute("/post/$postId")({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    feedTab?: HomeTab;
    reacoes?: true;
    comentario?: string;
  } => ({
    // A grouped reaction notification ("Ana e mais 14 pessoas reagiram") opens the list of who
    // reacted, one by one.
    reacoes:
      search.reacoes === 1 || search.reacoes === "1" || search.reacoes === true ? true : undefined,
    // A comment notification opens THE COMMENT: the id scrolls the thread to the row and
    // highlights it (issue #1022 — "não perde tempo procurando entre vários comentários").
    comentario:
      typeof search.comentario === "string" && search.comentario ? search.comentario : undefined,
    feedTab:
      search.feedTab === "FOR_YOU" ||
      search.feedTab === "ALL" ||
      search.feedTab === "FOLLOWING" ||
      search.feedTab === "RECENT" ||
      search.feedTab === "PROJECTS" ||
      search.feedTab === "CORPORATE"
        ? search.feedTab
        : undefined,
  }),
  // Sem `beforeLoad: requireAuth`: o post e o destino do link compartilhado e precisa abrir para
  // quem recebeu. As acoes (reagir, comentar, salvar, compartilhar) e que pedem login.

  /**
   * O rastreador do WhatsApp/Telegram/X só vê o HTML que sai do servidor: para a miniatura ter o
   * texto do post e a imagem, esses dados precisam estar prontos no `<head>` — por isso a busca
   * acontece no loader (servidor), não no `useQuery` do componente.
   *
   * Link de post apagado ou inexistente cai no título genérico em vez de quebrar a página.
   */
  loader: async ({ params }) => {
    try {
      const post = await feedApi.get(params.postId);
      const firstMediaId = post.mediaIds?.[0];
      // Só a primeira mídia, e só o que a miniatura precisa (tipo + endereço).
      const media = firstMediaId
        ? await mediaApi
            .get(firstMediaId)
            .then((asset) => ({ mimeType: asset.mimeType, cdnUrl: asset.cdnUrl }))
            .catch(() => null)
        : null;
      return { post, media };
    } catch (error) {
      // Post de comunidade privada pode existir só para quem tem sessão: no SSR o 404 com a
      // pista de sessão fica para o cliente buscar de novo; sem sessão, ou no cliente, é 404 real.
      throwNotFoundOn404UnlessSessionHint(error);
      return { post: null, media: null };
    }
  },
  head: ({ loaderData, params }) => {
    const post = loaderData?.post;
    // O caminho limpo é o canônico: o post aberto pelo feed carrega `?feedTab=…` e
    // `?comentario=…`, e cada variação de query aponta para a mesma página.
    const path = publicPostPath(params.postId);
    if (!post) {
      return {
        meta: [
          { title: texts.post.seoTitle },
          { name: "description", content: texts.post.seoDescription },
        ],
      };
    }

    const postUrl = canonicalUrl(path, texts.siteUrl);
    const share = buildPostShareMeta({
      post,
      postUrl,
      fallbackImageUrl: `${texts.siteUrl}/icons/icon-512.png`,
      media: loaderData?.media ?? null,
      // O cartão é gerado pelo backend a partir do texto da página (ver PagePreviewCardService).
      pagePreviewUrl:
        post.type === "PAGE" ? `${texts.siteUrl}/api/pages/${params.postId}/og.png` : null,
    });

    return {
      meta: [
        { title: share.title },
        { name: "description", content: share.description },
        { property: "og:type", content: share.type },
        { property: "og:site_name", content: texts.brand.name },
        { property: "og:title", content: share.title },
        { property: "og:description", content: share.description },
        { property: "og:url", content: share.url },
        { property: "og:image", content: share.imageUrl },
        { property: "og:image:alt", content: share.imageAlt },
        ...(share.videoUrl
          ? [
              { property: "og:video", content: share.videoUrl },
              { property: "og:video:secure_url", content: share.videoUrl },
              { property: "og:video:type", content: "video/mp4" },
            ]
          : []),
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: share.title },
        { name: "twitter:description", content: share.description },
        { name: "twitter:image", content: share.imageUrl },
        { name: "robots", content: "index, follow, max-image-preview:large" },
        jsonLd(postJsonLd({ post, url: postUrl, siteUrl: texts.siteUrl })),
      ],
      links: [canonicalLink(path, texts.siteUrl)],
    };
  },
  notFoundComponent: () => (
    <AppContainer>
      <RouteFallbackView
        icon={FileQuestion}
        title={texts.post.notFound}
        backHref="/feed"
        backLabel={texts.post.back}
      />
    </AppContainer>
  ),
  errorComponent: () => (
    <AppContainer>
      <RouteFallbackView
        icon={TriangleAlert}
        title={texts.root.error.title}
        description={texts.root.error.description}
        retryLabel={texts.root.error.retry}
        backHref="/feed"
        backLabel={texts.post.back}
      />
    </AppContainer>
  ),
  component: PostDetail,
});

function PostDetail() {
  const { postId } = Route.useParams();
  const { feedTab, reacoes, comentario } = Route.useSearch();
  const navigate = useNavigate();
  const router = useRouter();
  const loaderData = Route.useLoaderData();
  const setShowReactions = usePostCardStore((state) => state.setShowReactions);

  const {
    data: post,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["post", postId],
    queryFn: () => feedApi.get(postId),
    // O post que o loader já trouxe no SSR é o conteúdo do primeiro HTML: sem isto o rastreador
    // (e quem abre o link) recebia só o esqueleto de carregamento até o JS hidratar. `null` (post
    // inexistente) fica de fora: aí a tela de "não existe" é o resultado certo.
    ...(loaderData?.post ? { initialData: loaderData.post } : {}),
  });
  // 404 é "não existe"; o resto (rede, 5xx) é carga que falhou — merecem telas diferentes (§7).
  const naoExiste = error instanceof ApiError && error.status === 404;

  const backTarget = backTargetOf(post, feedTab);

  // Opens once: the parameter leaves the address, so closing the list (or reloading) stays closed.
  const loaded = Boolean(post);
  useEffect(() => {
    if (!reacoes || !loaded) return;
    setShowReactions(postId, true);
    void navigate({
      to: "/post/$postId",
      params: { postId },
      search: (previous) => ({ ...previous, reacoes: undefined }),
      replace: true,
    });
  }, [reacoes, loaded, postId, setShowReactions, navigate]);

  return (
    <AppContainer>
      <h1 className="sr-only">{texts.post.pageHeading}</h1>

      <div className="space-y-6">
        {/* O voltar do post único: post de comunidade volta para a própria comunidade (destino
            fixo); sem comunidade, mantém o voltar de sempre para o feed de origem. */}
        <Link
          to={backTarget.to}
          params={
            backTarget.to === "/comunidades/$communityId"
              ? { communityId: backTarget.communityId }
              : {}
          }
          search={"feedTab" in backTarget && backTarget.feedTab ? { aba: backTarget.feedTab } : {}}
          onClick={(e: React.MouseEvent) => {
            // A montagem do perfil liga e desliga o diálogo de aparência em efeito: com a
            // "Aparência do perfil" na página a navegação ainda está pendente, e o voltar do
            // histórico desfaria essa navegação em vez de parar no diálogo.
            if (backTarget.to === "/feed" && router.state.status !== "pending") {
              e.preventDefault();
              router.history.back();
            }
          }}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />

          <>
            {backTarget.to === "/comunidades/$communityId"
              ? texts.post.backToCommunity
              : texts.post.back}
          </>
        </Link>

        {isLoading ? (
          <PostCardSkeletons count={1} />
        ) : naoExiste || (!isError && !post) ? (
          <div className="surface-card p-8 text-center">
            <p className="text-sm text-muted-foreground">{texts.post.notFound}</p>
          </div>
        ) : isError || !post ? (
          <ListLoadError
            message={texts.post.loadError}
            retryLabel={texts.post.retry}
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
        ) : (
          <>
            {/* Keyed by post: going from one post to another (a notification while reading) gets a
                fresh card, not the previous one's comments and edit drafts. */}
            <PostCard key={post.id} post={post} fullPost highlightCommentId={comentario} />

            {/* Artigo: o corpo vem so na leitura do post unico (a listagem traz o resumo), entao e
                aqui que ele aparece — na mesma largura de leitura do resto. */}
            {post.articleBody && (
              <article className="surface-card p-5 sm:p-8">
                <h2 className="mb-4 text-lg font-normal text-text-strong">
                  {texts.feed.composer.article.bodyLabel}
                </h2>

                <RichText
                  content={post.articleBody}
                  writtenAt={post.createdAt}
                  className="whitespace-pre-line break-words text-base font-normal leading-relaxed text-text-strong"
                />
              </article>
            )}
          </>
        )}
      </div>
    </AppContainer>
  );
}
