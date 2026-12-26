import type { Blog } from "@/types/application/blog/blog";
import type { BlogSummary } from "@/types/application/blog/blog-summary";
import type { PublicPostLink } from "@/types/application/feed/public-post-link";
import type { PublicPostsPage } from "@/types/application/feed/public-posts-page";
import type { Job } from "@/types/application/job/job";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildDynamicEntries,
  buildSitemapEntries,
  buildSitemapXml,
  cachedSitemapXml,
  clearSitemapCache,
  escapeXml,
} from "./sitemap";

const SITE = "https://enois.ia.br";

function postLink(id: string, updatedAt = "2026-12-01T10:00:00Z"): PublicPostLink {
  return { id, createdAt: "2026-11-30T10:00:00Z", updatedAt };
}

function blog(slug: string, items: Blog["items"] = []): Blog {
  return {
    id: `blog_${slug}`,
    slug,
    title: `Blog de ${slug}`,
    description: null,
    themeHtml: null,
    authorName: slug,
    authorUsername: slug,
    authorAvatar: null,
    authorBadge: null,
    posts: items.length,
    subscribed: false,
    owner: false,
    items,
  };
}

function job(id: string, status: Job["status"] = "OPEN"): Job {
  return {
    id,
    title: `Vaga ${id}`,
    description: "Uma vaga.",
    company: "Empresa",
    location: "Remoto",
    status,
    postedAt: "2026-12-02T12:00:00Z",
    closedAt: null,
    skills: [],
  } as unknown as Job;
}

function page<T>(items: T[], nextCursor: string | null = null) {
  return { items, nextCursor };
}

function sources(overrides: Partial<Parameters<typeof buildDynamicEntries>[0]> = {}) {
  return {
    publicPosts: vi.fn(async () => page<PublicPostLink>([])),
    blogs: vi.fn(async () => [] as BlogSummary[]),
    blog: vi.fn(async (slug: string) => blog(slug)),
    jobs: vi.fn(async () => page<Job>([])),
    ...overrides,
  };
}

afterEach(() => {
  clearSitemapCache();
});

describe("sitemap dinâmico", () => {
  it("lista posts públicos, blogs com seus posts e vagas abertas", async () => {
    const s = sources({
      publicPosts: vi.fn(async () => page([postLink("post_a"), postLink("post_b")])),
      blogs: vi.fn(async () => [
        {
          slug: "ada",
          title: "Blog da Ada",
          description: null,
          authorName: "Ada",
          authorUsername: "ada",
          authorAvatar: null,
          posts: 2,
        },
      ]),
      blog: vi.fn(async () =>
        blog("ada", [
          {
            id: "bp_1",
            title: "Primeiro",
            body: "oi",
            bodyFormat: "MARKDOWN",
            mediaIds: [],
            publishedAt: "2026-12-01T00:00:00Z",
            updatedAt: "2026-12-01T00:00:00Z",
          },
          {
            id: "bp_2",
            title: "Segundo",
            body: "oi",
            bodyFormat: "MARKDOWN",
            mediaIds: [],
            publishedAt: "2026-12-03T00:00:00Z",
            updatedAt: "2026-12-03T00:00:00Z",
          },
        ]),
      ),
      jobs: vi.fn(async () => page([job("job_1"), job("job_closed", "CLOSED")])),
    });

    const entries = buildSitemapEntries(await buildDynamicEntries(s));
    const paths = entries.map((entry) => entry.path);

    expect(paths).toContain("/post/post_a");
    expect(paths).toContain("/post/post_b");
    expect(paths).toContain("/blog/ada");
    expect(paths).toContain("/blog/ada/bp_1");
    expect(paths).toContain("/blog/ada/bp_2");
    expect(paths).toContain("/vagas/job_1");
    // Vaga encerrada sai do sitemap.
    expect(paths).not.toContain("/vagas/job_closed");
    // O esqueleto estático vem junto.
    expect(paths).toContain("/");
    expect(paths).toContain("/vagas");
  });

  it("carrega o lastmod do post e da vaga", async () => {
    const s = sources({
      publicPosts: vi.fn(async () => page([postLink("post_a", "2026-12-05T15:00:00Z")])),
      jobs: vi.fn(async () => page([job("job_1")])),
    });

    const entries = await buildDynamicEntries(s);

    expect(entries.find((entry) => entry.path === "/post/post_a")?.lastmod).toBe("2026-12-05");
    expect(entries.find((entry) => entry.path === "/vagas/job_1")?.lastmod).toBe("2026-12-02");
  });

  it("pagina pelos cursores até o fim", async () => {
    const publicPosts = vi
      .fn()
      .mockResolvedValueOnce(page([postLink("p1")], "cursor-1"))
      .mockResolvedValueOnce(page([postLink("p2")], null));
    const entries = await buildDynamicEntries(sources({ publicPosts }));

    expect(publicPosts).toHaveBeenCalledTimes(2);
    expect(publicPosts).toHaveBeenNthCalledWith(1, null);
    expect(publicPosts).toHaveBeenNthCalledWith(2, "cursor-1");
    expect(entries.map((entry) => entry.path)).toEqual(
      expect.arrayContaining(["/post/p1", "/post/p2"]),
    );
  });

  it("uma fonte que falha não derruba as outras nem o esqueleto", async () => {
    const s = sources({
      publicPosts: vi.fn(async () => {
        throw new Error("API fora");
      }),
      jobs: vi.fn(async () => page([job("job_1")])),
    });

    const entries = buildSitemapEntries(await buildDynamicEntries(s));
    const paths = entries.map((entry) => entry.path);

    expect(paths).toContain("/vagas/job_1");
    expect(paths).toContain("/");
  });

  it("um blog que falha não tira os posts nem os outros blogs", async () => {
    const s = sources({
      blogs: vi.fn(async () => [
        {
          slug: "ada",
          title: "Blog da Ada",
          description: null,
          authorName: "Ada",
          authorUsername: "ada",
          authorAvatar: null,
          posts: 1,
        },
        {
          slug: "sumiu",
          title: "Blog que sumiu",
          description: null,
          authorName: "Sumiu",
          authorUsername: "sumiu",
          authorAvatar: null,
          posts: 1,
        },
      ]),
      blog: vi.fn(async (slug: string) => {
        if (slug === "sumiu") throw new Error("404");
        return blog(slug);
      }),
      publicPosts: vi.fn(async () => page([postLink("p1")])),
    });

    const paths = (await buildDynamicEntries(s)).map((entry) => entry.path);

    expect(paths).toContain("/blog/ada");
    expect(paths).not.toContain("/blog/sumiu");
    expect(paths).toContain("/post/p1");
  });

  it("não repete caminho e corta no teto do protocolo", async () => {
    const many = Array.from({ length: 6000 }, (_, i) => ({
      path: `/post/${i}`,
      changefreq: "weekly" as const,
      priority: 0.6,
    }));
    const entries = buildSitemapEntries([
      { path: "/", changefreq: "weekly", priority: 1 },
      { path: "/post/0", changefreq: "weekly", priority: 0.6 },
      ...many,
    ]);

    expect(entries).toHaveLength(5000);
    expect(entries.filter((entry) => entry.path === "/post/0")).toHaveLength(1);
    expect(entries[0]?.path).toBe("/");
  });

  it("o XML escapa o endereço e traz lastmod só quando existe", () => {
    expect(escapeXml(`a&b<c>d"e'f`)).toBe("a&amp;b&lt;c&gt;d&quot;e&apos;f");

    const xml = buildSitemapXml(
      [
        { path: "/post/a&b", changefreq: "weekly", priority: 0.6, lastmod: "2026-12-05" },
        { path: "/termos", changefreq: "yearly", priority: 0.3, lastmod: "nao-e-data" },
      ],
      `${SITE}/`,
    );

    expect(xml).toContain(`<loc>${SITE}/post/a&amp;b</loc>`);
    expect(xml).toContain("<lastmod>2026-12-05</lastmod>");
    expect(xml).toContain("<changefreq>weekly</changefreq>");
    expect(xml).toContain("<priority>0.6</priority>");
    // A data inválida some em vez de sair crua no XML.
    expect(xml).not.toContain("nao-e-data");
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
  });
});

describe("cache do sitemap", () => {
  it("reaproveita o XML dentro do TTL e gera de novo depois", async () => {
    let clock = 1_000;
    const generate = vi.fn(async () => `<urlset>${clock}</urlset>`);

    const first = await cachedSitemapXml(generate, { ttlMs: 10, now: () => clock });
    clock += 5;
    const second = await cachedSitemapXml(generate, { ttlMs: 10, now: () => clock });
    clock += 10;
    const third = await cachedSitemapXml(generate, { ttlMs: 10, now: () => clock });

    expect(generate).toHaveBeenCalledTimes(2);
    expect(second).toBe(first);
    expect(third).not.toBe(first);
  });
});
