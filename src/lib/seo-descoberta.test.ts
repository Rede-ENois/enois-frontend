import type { Blog } from "@/types/application/blog/blog";
import type { BlogPost } from "@/types/application/blog/blog-post";
import type { PostView } from "@/types/application/feed/post-view";
import type { Job } from "@/types/application/job/job";
import type { Profile } from "@/types/application/profile/profile";
import { describe, expect, it } from "vitest";

import {
  blogJsonLd,
  blogPostJsonLd,
  canonicalLink,
  canonicalUrl,
  isNoindexPath,
  jobJsonLd,
  jsonLd,
  noindexMeta,
  postJsonLd,
  profileJsonLd,
  publicPostPath,
  websiteJsonLd,
} from "./seo";

const SITE = "https://enois.ia.br";

function postView(overrides: Partial<PostView> = {}): PostView {
  return {
    id: "post_1",
    authorId: "user_1",
    authorUsername: "ada",
    authorName: "Ada Lovelace",
    authorAvatar: null,
    type: "INSIGHT",
    content: "Dica de Java: **use records** para valores imutáveis.",
    tags: ["java", "records"],
    createdAt: "2026-12-01T10:00:00Z",
    editedAt: "2026-12-02T11:00:00Z",
    counters: { reactions: 7, comments: 3 },
    ...overrides,
  } as unknown as PostView;
}

function blog(overrides: Partial<Blog> = {}): Blog {
  return {
    id: "blog_1",
    slug: "ada",
    title: "Notas da Ada",
    description: "Anotações técnicas.",
    themeHtml: null,
    authorName: "Ada Lovelace",
    authorUsername: "ada",
    authorAvatar: null,
    authorBadge: null,
    posts: 1,
    subscribed: false,
    owner: false,
    items: [],
    ...overrides,
  };
}

function blogPost(overrides: Partial<BlogPost> = {}): BlogPost {
  return {
    id: "bp_1",
    title: "Sobre records",
    body: "Texto de abertura primeiro. Mais detalhes depois.",
    bodyFormat: "MARKDOWN",
    mediaIds: [],
    publishedAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-03T10:00:00Z",
    ...overrides,
  };
}

describe("canônico", () => {
  it("limpa query, barra final e acerto o domínio", () => {
    expect(canonicalUrl("/post/post_1?feedTab=ALL&comentario=c1", SITE)).toBe(
      `${SITE}/post/post_1`,
    );
    expect(canonicalUrl("/perfil/ada/", SITE)).toBe(`${SITE}/perfil/ada`);
    expect(canonicalUrl("/", `${SITE}/`)).toBe(`${SITE}/`);
    expect(canonicalLink("/post/post_1?utm_source=x", SITE)).toEqual({
      rel: "canonical",
      href: `${SITE}/post/post_1`,
    });
  });
});

describe("noindex", () => {
  it("marca as telas que pedem sessão e os endereços com segredo", () => {
    for (const path of [
      "/feed",
      "/entrar",
      "/auth/callback",
      "/conta",
      "/configuracoes",
      "/admin/documentos",
      "/mensagens/123",
      "/vagas/minhas",
      "/vagas/job_1/candidaturas",
    ]) {
      expect(isNoindexPath(path), path).toBe(true);
    }
  });

  it("deixa o conteúdo público indexar, inclusive a vaga e o perfil", () => {
    for (const path of [
      "/",
      "/post/post_1",
      "/perfil/ada",
      "/vagas",
      "/vagas/job_1",
      "/blog/ada",
      "/blogs",
    ]) {
      expect(isNoindexPath(path), path).toBe(false);
    }
    expect(noindexMeta()).toEqual({ name: "robots", content: "noindex, nofollow" });
  });
});

describe("dados estruturados", () => {
  it("o post é uma discussão (DiscussionForumPosting), como o Reddit publica", () => {
    const url = `${SITE}/post/post_1`;
    const node = postJsonLd({ post: postView(), url, siteUrl: SITE });

    expect(node["@type"]).toBe("DiscussionForumPosting");
    expect(node.url).toBe(url);
    expect(node.headline).toContain("Dica de Java");
    // O markdown não vai cru no dado estruturado.
    expect(node.text).not.toContain("**");
    expect(node.datePublished).toBe("2026-12-01T10:00:00Z");
    expect(node.dateModified).toBe("2026-12-02T11:00:00Z");
    expect(node.author).toMatchObject({
      "@type": "Person",
      name: "Ada Lovelace",
      url: `${SITE}/perfil/ada`,
    });
    expect(node.keywords).toBe("java, records");
    expect(node.commentCount).toBe(3);
    expect(node.inLanguage).toBe("pt-BR");
  });

  it("o post de artigo usa o corpo do artigo no texto", () => {
    const node = postJsonLd({
      post: postView({
        type: "ARTICLE",
        content: "Cabeçalho",
        articleBody: "Corpo do artigo completo.",
      }),
      url: `${SITE}/post/post_1`,
      siteUrl: SITE,
    });

    expect(node.text).toContain("Corpo do artigo completo");
  });

  it("o blog e o post do blog têm Blog e BlogPosting", () => {
    const blogNode = blogJsonLd({ blog: blog(), url: `${SITE}/blog/ada`, siteUrl: SITE });
    const postNode = blogPostJsonLd({
      blog: blog(),
      post: blogPost(),
      url: `${SITE}/blog/ada/bp_1`,
      siteUrl: SITE,
    });

    expect(blogNode["@type"]).toBe("Blog");
    expect(blogNode.name).toBe("Notas da Ada");
    expect(postNode["@type"]).toBe("BlogPosting");
    expect(postNode.headline).toBe("Sobre records");
    expect(postNode.datePublished).toBe("2026-12-01T10:00:00Z");
    expect(postNode.dateModified).toBe("2026-12-03T10:00:00Z");
  });

  it("o perfil é ProfilePage com uma Person dentro", () => {
    const node = profileJsonLd({
      profile: {
        username: "ada",
        name: "Ada Lovelace",
        headline: "Engenheira de software",
        avatar: "https://ik.imagekit.io/x/ada.png",
        location: "Rio de Janeiro",
        skills: ["java", "matemática"],
      } as unknown as Profile,
      url: `${SITE}/perfil/ada`,
      siteUrl: SITE,
    });

    expect(node["@type"]).toBe("ProfilePage");
    expect(node.mainEntity).toMatchObject({
      "@type": "Person",
      name: "Ada Lovelace",
      alternateName: "@ada",
    });
  });

  it("a vaga é JobPosting com a faixa salarial", () => {
    const job = {
      id: "job_1",
      title: "Pessoa desenvolvedora Java",
      description: "Vaga para backend.",
      company: "Empresa X",
      location: "Remoto",
      postedAt: "2026-12-01T10:00:00Z",
      status: "OPEN",
      salaryLabel: "R$ 8.000 / mês",
      currency: "BRL",
      salaryPeriod: "MONTH",
      skills: ["java"],
      sourceType: "INTERNAL",
    } as unknown as Job;
    const node = jobJsonLd({ job, url: `${SITE}/vagas/job_1`, siteUrl: SITE });

    expect(node["@type"]).toBe("JobPosting");
    expect(node.title).toBe("Pessoa desenvolvedora Java");
    expect(node.hiringOrganization).toEqual({ "@type": "Organization", name: "Empresa X" });
    expect(node.baseSalary).toMatchObject({ currency: "BRL" });
    expect(node.directApply).toBe(true);
  });

  it("o site é WebSite com o Organization publisher", () => {
    const node = websiteJsonLd({ url: SITE, siteUrl: SITE });

    expect(node["@type"]).toBe("WebSite");
    expect(node.publisher).toMatchObject({ "@type": "Organization", name: "Énóis" });
  });

  it("jsonLd emite a chave script:ld+json que o router serializa como <script>", () => {
    const node = jsonLd({ "@type": "Thing" }) as unknown as Record<string, unknown>;

    expect(node).toEqual({ "script:ld+json": { "@type": "Thing" } });
  });

  it("o caminho público do post escapa o id", () => {
    expect(publicPostPath("a/b")).toBe("/post/a%2Fb");
  });
});
