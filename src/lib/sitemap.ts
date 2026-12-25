import type { SitemapCacheEntry } from "@/types/lib/sitemap/sitemap-cache-entry";
import type { SitemapSources } from "@/types/lib/sitemap/sitemap-sources";
import type { SitemapEntry } from "@/types/routes/seo/sitemap-entry";

import { publicPostPath } from "@/lib/seo";

/**
 * O sitemap do site: páginas estáticas + o que a plataforma publica e abre sem sessão.
 *
 * A lista estática é o esqueleto (home, vagas, termos). O conteúdo que vive de busca é o
 * dinâmico: posts (pelo índice público `/feed/public`, que só devolve o que abre sem login),
 * blogs e posts de blog, e as vagas. O Google descobre um post pelo sitemap e o indexa como
 * discussão — é o caminho que faz o Énóis aparecer na busca por um termo, como o Reddit.
 *
 * Cada fonte é independente: se uma falhar (API fora do ar, deploy no meio), o sitemap sai com as
 * outras e o esqueleto, nunca com 500 (um 500 faz o Google desistir do arquivo inteiro).
 *
 * O resultado fica em cache no processo por `ttlMs` (default 10 min): o rastreador bate no
 * sitemap várias vezes por minuto, e cada geração consulta a API várias vezes.
 */

/** Limite de URLs por sitemap (o protocolo aceita 50.000; 5.000 é o que o Google aconselha). */
const MAX_URLS = 5000;

/** Quantas páginas de posts sem sessão o sitemap lê por geração (500 × 6 = 3.000 posts). */
const MAX_PUBLIC_POST_PAGES = 6;

/** Quantas páginas de vagas por geração (100 × 5 = 500 vagas mais recentes). */
const MAX_JOB_PAGES = 5;

/** Blogs lidos por geração (o diretório devolve até 100). */
const MAX_BLOGS = 100;

export const STATIC_ENTRIES: SitemapEntry[] = [
  { path: "/", changefreq: "weekly", priority: 1 },
  { path: "/vagas", changefreq: "daily", priority: 0.8 },
  { path: "/blogs", changefreq: "daily", priority: 0.7 },
  { path: "/entrar", changefreq: "yearly", priority: 0.5 },
  { path: "/developers", changefreq: "monthly", priority: 0.5 },
  { path: "/sobre", changefreq: "monthly", priority: 0.4 },
  { path: "/contato", changefreq: "yearly", priority: 0.4 },
  { path: "/diretrizes", changefreq: "monthly", priority: 0.4 },
  { path: "/termos", changefreq: "yearly", priority: 0.3 },
  { path: "/privacidade", changefreq: "yearly", priority: 0.3 },
];

/** Data no formato W3C (o que o sitemap aceita em `lastmod`): `AAAA-MM-DD`. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Data no formato W3C (o que o sitemap aceita em `lastmod`): `AAAA-MM-DD`. */
function isoDate(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString().slice(0, 10);
}

/**
 * Lê todas as páginas de um cursor até `maxPages` ou até a API dizer que acabou.
 * Qualquer falha encerra a leitura com o que já veio: meia lista é melhor que nenhuma.
 */
async function collectPages<T>(
  fetchPage: (cursor: string | null) => Promise<{ items: T[]; nextCursor: string | null }>,
  maxPages: number,
): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < maxPages; page += 1) {
    const result = await fetchPage(cursor);
    items.push(...result.items);
    if (!result.nextCursor) break;
    cursor = result.nextCursor;
  }
  return items;
}

async function inBatches<T, R>(
  items: T[],
  size: number,
  run: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += size) {
    const batch = items.slice(i, i + size);
    results.push(...(await Promise.all(batch.map(run))));
  }
  return results;
}

/** Monta as entradas dinâmicas. Cada fonte que falha vira lista vazia — nunca derruba o sitemap. */
export async function buildDynamicEntries(sources: SitemapSources): Promise<SitemapEntry[]> {
  const [posts, blogs, jobs] = await Promise.all([
    collectPages(sources.publicPosts, MAX_PUBLIC_POST_PAGES).catch(() => []),
    buildBlogEntries(sources).catch(() => []),
    collectPages(sources.jobs, MAX_JOB_PAGES).catch(() => []),
  ]);

  const postEntries: SitemapEntry[] = posts.map((post) => ({
    path: publicPostPath(post.id),
    changefreq: "weekly",
    priority: 0.6,
    lastmod: isoDate(post.updatedAt),
  }));

  const jobEntries: SitemapEntry[] = jobs
    .filter((job) => job.status !== "CLOSED")
    .map((job) => ({
      path: `/vagas/${encodeURIComponent(job.id)}`,
      changefreq: "daily",
      priority: 0.7,
      lastmod: isoDate(job.postedAt),
    }));

  return [...postEntries, ...blogs, ...jobEntries];
}

async function buildBlogEntries(sources: SitemapSources): Promise<SitemapEntry[]> {
  const summaries = (await sources.blogs()).slice(0, MAX_BLOGS);
  const blogs = await inBatches(summaries, 8, (summary) =>
    sources.blog(summary.slug).catch(() => null),
  );
  const entries: SitemapEntry[] = [];
  for (const blog of blogs) {
    if (!blog) continue;
    const blogPath = `/blog/${encodeURIComponent(blog.slug)}`;
    const latest = blog.items.reduce<string | undefined>((latestDate, post) => {
      const date = post.updatedAt || post.publishedAt;
      return !latestDate || (date && date > latestDate) ? date : latestDate;
    }, undefined);
    entries.push({
      path: blogPath,
      changefreq: "weekly",
      priority: 0.6,
      lastmod: isoDate(latest),
    });
    for (const post of blog.items) {
      entries.push({
        path: `${blogPath}/${encodeURIComponent(post.id)}`,
        changefreq: "monthly",
        priority: 0.6,
        lastmod: isoDate(post.updatedAt || post.publishedAt),
      });
    }
  }
  return entries;
}

export function buildSitemapEntries(dynamic: SitemapEntry[]): SitemapEntry[] {
  const seen = new Set<string>();
  const merged: SitemapEntry[] = [];
  for (const entry of [...STATIC_ENTRIES, ...dynamic]) {
    if (seen.has(entry.path)) continue;
    seen.add(entry.path);
    merged.push(entry);
    if (merged.length >= MAX_URLS) break;
  }
  return merged;
}

/** Escapa o que o XML não aceita cru (`&`, `<`, `>`, aspas). */
export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function buildSitemapXml(entries: SitemapEntry[], siteUrl: string): string {
  const origin = siteUrl.replace(/\/+$/, "");
  const urls = entries
    .map(({ path, changefreq, priority, lastmod }) => {
      const lines = [
        "  <url>",
        `    <loc>${escapeXml(`${origin}${path}`)}</loc>`,
        ...(lastmod && ISO_DATE.test(lastmod)
          ? [`    <lastmod>${escapeXml(lastmod)}</lastmod>`]
          : []),
        `    <changefreq>${changefreq}</changefreq>`,
        `    <priority>${priority.toFixed(1)}</priority>`,
        "  </url>",
      ];
      return lines.join("\n");
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

let sitemapCache: SitemapCacheEntry | null = null;

/** Cache no processo do sitemap gerado (o rastreador bate várias vezes por minuto). */
export async function cachedSitemapXml(
  generate: () => Promise<string>,
  options: { ttlMs?: number; now?: () => number } = {},
): Promise<string> {
  const now = options.now ?? Date.now;
  const ttlMs = options.ttlMs ?? 10 * 60_000;
  if (sitemapCache && sitemapCache.expiresAt > now()) return sitemapCache.value;
  const value = await generate();
  sitemapCache = { value, expiresAt: now() + ttlMs };
  return value;
}

/** Fora de produção (testes) limpa o cache entre casos. */
export function clearSitemapCache(): void {
  sitemapCache = null;
}
