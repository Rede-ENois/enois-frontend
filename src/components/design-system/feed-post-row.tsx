import { memo } from "react";

import type { PostView } from "@/types/application/feed/post-view";
import type { HomeTab } from "@/types/routes/feed/home-tab";

import { PostCard } from "@/components/post-card";

/**
 * A fileira de um post no feed. O wrapper existe sempre, no mesmo índice da árvore, porque o
 * `ref` (observer de "visto") só é condicional ao índice 0 — se o wrapper some quando o post sai
 * do topo, o React vê um tipo de elemento diferente ali e remonta o `PostCard`, perdendo estado
 * local (comentários abertos) sempre que uma publicação nova chega (issue #743).
 *
 * Mora fora da rota `/feed` de propósito: exportado de `src/routes/feed.tsx`, ele ficava no chunk
 * de entrada (o TanStack só divide o `component` da rota) e arrastava o `PostCard` inteiro para
 * todo visitante.
 */
export const FeedPostRow = memo(function FeedPostRow({
  post,
  index,
  feedTab,
  firstPostRef,
}: {
  post: PostView;
  index: number;
  feedTab: HomeTab;
  firstPostRef: (element: HTMLElement | null) => void;
}) {
  return (
    <div ref={index === 0 ? firstPostRef : undefined}>
      <PostCard post={post} feedTab={feedTab} />
    </div>
  );
});
