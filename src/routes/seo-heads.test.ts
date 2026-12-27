import { texts } from "@/texts";
import type { Blog } from "@/types/application/blog/blog";
import type { PostView } from "@/types/application/feed/post-view";
import type { Job } from "@/types/application/job/job";
import type { Profile } from "@/types/application/profile/profile";
import type { SeoHead } from "@/types/routes/seo/seo-head";
import { describe, expect, it } from "vitest";

import { Route as RootRoute } from "./__root";
import { Route as BlogRoute } from "./blog.$username";
import { Route as BlogPostRoute } from "./blog.$username_.$postId";
import { Route as LandingRoute } from "./index";
import { Route as ProfileRoute } from "./perfil.$username";
import { Route as PostRoute } from "./post.$postId";
import { Route as JobRoute } from "./vagas.$jobId";

function headOf(route: { options: unknown }): SeoHead {
  return (route.options as { head: SeoHead }).head;
}

/** O JSON-LD que a rota devolveu (a chave que o router serializa como `<script type="application/ld+json">`). */
function ldJson(
  meta: { name?: string; property?: string }[] | undefined,
): Record<string, unknown>[] {
  return (meta ?? [])
    .filter((item) => "script:ld+json" in item)
    .map((item) => (item as Record<string, unknown>)["script:ld+json"] as Record<string, unknown>);
}

describe("head do blog, do perfil e da vaga", () => {
  it("o blog tem canônico, robots indexável e Blog em JSON-LD", () => {
    const blog = {
      slug: "ada",
      title: "Notas da Ada",
      description: "Anotações.",
      authorName: "Ada Lovelace",
      authorUsername: "ada",
      authorAvatar: null,
      items: [],
    } as unknown as Blog;
    const head = headOf(BlogRoute)({ loaderData: blog, params: { username: "ada" } });
    const htmlUrl = `${texts.siteUrl}/blog/ada`;
    expect(head.links).toEqual([{ rel: "canonical", href: htmlUrl }]);
    expect(ldJson(head.meta)[0]).toMatchObject({ "@type": "Blog", url: htmlUrl });
  });

  it("o post do blog tem BlogPosting", () => {
    const blog = {
      slug: "ada",
      title: "Notas da Ada",
      description: "Anotações.",
      authorName: "Ada Lovelace",
      authorUsername: "ada",
      authorAvatar: null,
      items: [],
    } as unknown as Blog;
    const postBlog = {
      id: "bp_1",
      title: "Sobre records",
      body: "Texto de abertura.",
      bodyFormat: "MARKDOWN",
      mediaIds: [],
      publishedAt: "2026-12-01T10:00:00Z",
      updatedAt: "2026-12-01T10:00:00Z",
    };
    const head = headOf(BlogPostRoute)({
      loaderData: { blog, post: postBlog, pointer: null },
      params: { username: "ada", postId: "bp_1" },
    });
    expect(ldJson(head.meta)[0]).toMatchObject({
      "@type": "BlogPosting",
      headline: "Sobre records",
    });
  });

  it("o perfil tem canônico e ProfilePage", () => {
    const user = {
      username: "ada",
      name: "Ada Lovelace",
      headline: "Engenheira",
      avatar: null,
      banner: null,
      skills: ["java"],
    } as unknown as Profile;
    const head = headOf(ProfileRoute)({ loaderData: { user }, params: { username: "ada" } });
    const htmlUrl = `${texts.siteUrl}/perfil/ada`;
    expect(head.links).toEqual([{ rel: "canonical", href: htmlUrl }]);
    expect(ldJson(head.meta)[0]).toMatchObject({ "@type": "ProfilePage" });
  });

  it("a vaga tem canônico e JobPosting", () => {
    const job = {
      id: "job_1",
      title: "Pessoa desenvolvedora Java",
      company: "Empresa X",
      description: "Vaga para backend.",
      location: "Remoto",
      postedAt: "2026-12-01T10:00:00Z",
      status: "OPEN",
      skills: [],
    } as unknown as Job;
    const head = headOf(JobRoute)({ loaderData: job, params: { jobId: "job_1" } });
    const htmlUrl = `${texts.siteUrl}/vagas/job_1`;
    expect(head.links).toEqual([{ rel: "canonical", href: htmlUrl }]);
    expect(ldJson(head.meta)[0]).toMatchObject({ "@type": "JobPosting" });
  });
});

describe("head da landing", () => {
  it("declara o canônico, robots indexável e o WebSite em JSON-LD", () => {
    const head = headOf(LandingRoute)({ params: {} });
    const htmlUrl = `${texts.siteUrl}/`;
    expect(head.links).toEqual([{ rel: "canonical", href: htmlUrl }]);
    expect(head.meta?.find((m) => m.name === "robots")?.content).toContain("index, follow");
    expect(ldJson(head.meta)[0]).toMatchObject({ "@type": "WebSite" });
  });
});

describe("head raiz — noindex nas telas fechadas", () => {
  it("marca noindex nas rotas que pedem sessão e abre as páginas públicas", () => {
    const head = headOf(RootRoute);
    const robotsOf = (pathname: string) =>
      head({ match: { pathname } }).meta?.find((m) => m.name === "robots")?.content;

    expect(robotsOf("/feed")).toBe("noindex, nofollow");
    expect(robotsOf("/conta")).toBe("noindex, nofollow");
    expect(robotsOf("/configuracoes/aparencia")).toBe("noindex, nofollow");
    expect(robotsOf("/auth/callback")).toBe("noindex, nofollow");
    expect(robotsOf("/post/post_1")).toBeUndefined();
    expect(robotsOf("/perfil/ada")).toBeUndefined();
  });
});
