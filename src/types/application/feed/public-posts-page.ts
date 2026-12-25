import type { PublicPostLink } from "@/types/application/feed/public-post-link";

/** Página da listagem pública de posts (`GET /feed/public`). */
export type PublicPostsPage = {
  items: PublicPostLink[];
  nextCursor: string | null;
};
