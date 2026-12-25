import type { PageResponse } from "@/types/application/api/page-response";
import type { Blog } from "@/types/application/blog/blog";
import type { BlogSummary } from "@/types/application/blog/blog-summary";
import type { PublicPostsPage } from "@/types/application/feed/public-posts-page";
import type { Job } from "@/types/application/job/job";

/** As fontes dinâmicas do sitemap (injetadas para o teste trocar sem rede). */
export type SitemapSources = {
  publicPosts: (cursor: string | null) => Promise<PublicPostsPage>;
  blogs: () => Promise<BlogSummary[]>;
  blog: (slug: string) => Promise<Blog>;
  jobs: (cursor: string | null) => Promise<PageResponse<Job>>;
};
