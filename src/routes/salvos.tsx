import { useInfiniteQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";
import { InfiniteScroll } from "@rede-enois/design-system/patterns";
import { EmptyState, LoadingState, PageHeader } from "@rede-enois/design-system/ui";
import { ArrowLeft, Bookmark } from "lucide-react";

import { savedPostsQueryOptions } from "@/lib/feed/saved-posts";
import { requireAuth } from "@/lib/require-auth";

import { AppContainer } from "@/components/app-container";
import { ListLoadError } from "@/components/list-load-error";
import { PostCard } from "@/components/post-card";

export const Route = createFileRoute("/salvos")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: texts.saved.seoTitle }] }),
  component: SavedPosts,
});

function SavedPosts() {
  const {
    data: savedData,
    isPending,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery(savedPostsQueryOptions());

  // Cursor paginado: todas as páginas carregadas formam a lista; sem isso /salvos parava em 20 (§7).
  const savedPosts = savedData?.pages.flatMap((page) => page.items) ?? [];

  return (
    <AppContainer>
      <div className="space-y-6">
        <Link
          to="/feed"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />

          <>{texts.saved.back}</>
        </Link>

        <PageHeader
          icon={Bookmark}
          title={texts.saved.title}
          description={texts.saved.count(savedPosts.length)}
        />

        {isPending ? (
          <LoadingState />
        ) : savedPosts.length === 0 ? (
          <div className="surface-card">
            {isError ? (
              // Lista que falhou não é lista vazia: "nenhum salvo" mentiria (§7).
              <ListLoadError
                message={texts.saved.loadError}
                retryLabel={texts.saved.retry}
                onRetry={() => void refetch()}
              />
            ) : (
              <EmptyState icon={Bookmark} title={texts.saved.empty} />
            )}
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {savedPosts.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </div>

            <InfiniteScroll
              hasMore={Boolean(hasNextPage)}
              loading={isFetchingNextPage}
              onLoadMore={() => void fetchNextPage()}
              loadingLabel={texts.saved.loadingMore}
            />
          </>
        )}
      </div>
    </AppContainer>
  );
}
