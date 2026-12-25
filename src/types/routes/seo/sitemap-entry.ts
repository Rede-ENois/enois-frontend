export type SitemapEntry = {
  path: string;
  changefreq: "daily" | "weekly" | "monthly" | "yearly";
  priority: number;
  /** Data da última alteração (ISO 8601); ausente nas páginas estáticas. */
  lastmod?: string;
};
