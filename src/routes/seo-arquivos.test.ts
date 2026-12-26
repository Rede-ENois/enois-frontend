import { texts } from "@/texts";
import type { RouteGetHandler } from "@/types/routes/seo/route-get-handler";
import { afterEach, describe, expect, it, vi } from "vitest";

import { clearSitemapCache } from "@/lib/sitemap";

import { Route as RobotsRoute } from "./robots[.]txt";
import { Route as SitemapRoute } from "./sitemap[.]xml";

const publicIndex = vi.fn(async (_cursor?: string | null) => ({
  items: [{ id: "post_1", createdAt: "2026-12-01T10:00:00Z", updatedAt: "2026-12-02T10:00:00Z" }],
  nextCursor: null as string | null,
}));
const directory = vi.fn(async () => []);
const blogGet = vi.fn(async (slug: string) => ({
  slug,
  items: [],
}));
const jobsList = vi.fn(async () => ({
  items: [
    {
      id: "job_1",
      title: "Vaga",
      company: "Empresa",
      status: "OPEN",
      postedAt: "2026-12-01T10:00:00Z",
      skills: [],
    },
  ],
  nextCursor: null,
}));

vi.mock("@/lib/api/feed", () => ({
  feedApi: { publicIndex: (c: string | null) => publicIndex(c) },
}));
vi.mock("@/lib/api/blogs", () => ({
  blogsApi: { directory: () => directory(), get: (slug: string) => blogGet(slug) },
}));
vi.mock("@/lib/api/jobs", () => ({ jobsApi: { list: () => jobsList() } }));

function getHandler(route: { options: unknown }): RouteGetHandler {
  return (route.options as { server: { handlers: { GET: RouteGetHandler } } }).server.handlers.GET;
}

afterEach(() => {
  clearSitemapCache();
  publicIndex.mockClear();
});

describe("GET /robots.txt", () => {
  it("responde texto com o sitemap configurado e cache de uma hora", async () => {
    const response = await getHandler(RobotsRoute)();
    const body = await response.text();

    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("public, max-age=3600");
    expect(body).toContain(`Sitemap: ${texts.siteUrl}/sitemap.xml`);
    expect(body).toContain("Disallow: /feed");
  });
});

describe("GET /sitemap.xml", () => {
  it("monta o XML com o esqueleto e o post público, com cache de 10 minutos", async () => {
    const response = await getHandler(SitemapRoute)();
    const body = await response.text();

    expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("public, max-age=600");
    expect(body).toContain(`<loc>${texts.siteUrl}/</loc>`);
    expect(body).toContain(`<loc>${texts.siteUrl}/post/post_1</loc>`);
    expect(body).toContain("<lastmod>2026-12-02</lastmod>");
    expect(body).toContain(`<loc>${texts.siteUrl}/vagas/job_1</loc>`);
  });

  it("a segunda chamada usa o cache em vez de consultar a API de novo", async () => {
    const handler = getHandler(SitemapRoute);
    await handler();
    await handler();

    expect(publicIndex).toHaveBeenCalledTimes(1);
  });
});
