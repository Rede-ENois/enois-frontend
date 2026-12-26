import type { Blog } from "@/types/application/blog/blog";
import type { BlogPost } from "@/types/application/blog/blog-post";
import type { PostView } from "@/types/application/feed/post-view";
import type { Job } from "@/types/application/job/job";
import type { Profile } from "@/types/application/profile/profile";
import type { JsonLdMeta } from "@/types/lib/seo/seo-head";

import { isProtectedPath } from "@/lib/require-auth";
import { plainPreview } from "@/lib/rich-text/preview";

/** Quantos caracteres do texto do post entram na descrição estruturada. */
const LD_DESCRIPTION_LIMIT = 300;

const BRAND = "Énóis";

/**
 * Os metas de rede social de uma página.
 *
 * <p>O `title` e a `description` que a rota já declara viram também o `og:title` e o
 * `og:description`: sem isso, quem abre o link no WhatsApp, no X ou no Telegram vê a cópia do
 * site inteiro ("Énóis · Rede humana" / "Construa relações de verdade, não apenas conexões") em
 * vez da página — e a página é justamente o que a pessoa está abrindo.
 *
 * <p>As rotas que têm imagem própria (post, blog, perfil) continuam definindo o `og:image`
 * dela; as demais herdam a imagem do root.
 */
export function ogMetas(
  title: string,
  description: string,
): { property: string; content: string }[] {
  return [
    { property: "og:title", content: title },
    { property: "og:description", content: description },
  ];
}

/**
 * O endereço canônico da página: o mesmo caminho sempre, sem query e sem barra final.
 *
 * O Google indexa `?utm_source=…`, `?feedTab=…` e `?comentario=…` como páginas distintas se cada
 * uma diz de si mesma "eu sou a canônica". Uma só página canônica por conteúdo junta os sinais
 * de volta na URL limpa; a página do post dentro do feed (`/post/{id}?feedTab=…`) aponta para
 * `/post/{id}`.
 */
export function canonicalUrl(path: string, siteUrl: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const withoutQuery = cleanPath.split(/[?#]/)[0] ?? cleanPath;
  const withoutTrailing = withoutQuery.length > 1 ? withoutQuery.replace(/\/+$/, "") : withoutQuery;
  return `${siteUrl.replace(/\/+$/, "")}${withoutTrailing}`;
}

/** O `<link rel="canonical">` da página. */
export function canonicalLink(path: string, siteUrl: string): { rel: "canonical"; href: string } {
  return { rel: "canonical", href: canonicalUrl(path, siteUrl) };
}

/**
 * Rotas que não devem aparecer na busca além das que pedem sessão (`PROTECTED_ROUTES` em
 * `require-auth`): a tela de entrar, os endereços com segredo (`/auth/*`) e o painel do dono das
 * vagas. `/vagas` e `/vagas/{id}` são públicos e indexáveis; `/vagas/{id}/candidaturas` pega pela
 * regra do prefixo.
 */
export const EXTRA_NOINDEX_PATHS = ["/entrar", "/auth/", "/vagas/minhas"] as const;

/**
 * Se a rota sai com `noindex`: as que pedem sessão (`isProtectedPath`) e as extras acima. O
 * robots.txt já barra o rastreamento; o `noindex` é a segunda porta — um robô que chegou por link
 * externo não indexa a tela de login mesmo assim.
 */
export function isNoindexPath(pathname: string): boolean {
  if (isProtectedPath(pathname)) return true;
  if (/^\/vagas\/[^/]+\/.+/.test(pathname)) return true;
  return EXTRA_NOINDEX_PATHS.some(
    (route) =>
      pathname === route ||
      pathname === route.replace(/\/$/, "") ||
      pathname.startsWith(route.endsWith("/") ? route : `${route}/`),
  );
}

/** O meta `robots` de uma página que não deve ser indexada. */
export function noindexMeta(): { name: "robots"; content: "noindex, nofollow" } {
  return { name: "robots", content: "noindex, nofollow" };
}

/**
 * Metas de uma página indexável: os de rede social, o `robots` explícito e o `<link>` canônico.
 * O `robots` não é obrigatório (o padrão é indexar), mas o `max-image-preview:large` deixa a
 * imagem do post aparecer grande no resultado da busca em vez de um selo pequeno.
 */
export function indexableHead(input: {
  title: string;
  description: string;
  path: string;
  siteUrl: string;
}): {
  meta: { property?: string; name?: string; content?: string }[];
  links: { rel: string; href: string }[];
} {
  return {
    meta: [
      ...ogMetas(input.title, input.description),
      { name: "robots", content: "index, follow, max-image-preview:large" },
    ],
    links: [canonicalLink(input.path, input.siteUrl)],
  };
}

/**
 * O nó `script:ld+json` do router para um objeto JSON-LD.
 *
 * O router serializa a chave `script:ld+json` como `<script type="application/ld+json">` (com
 * escape do HTML), mas o tipo de `meta` da rota é o do elemento `<meta>` do React e não a
 * reconhece — daí o cast num só lugar.
 */
export function jsonLd(data: Record<string, unknown>): JsonLdMeta {
  return { "script:ld+json": data } as unknown as JsonLdMeta;
}

/**
 * O post como página de discussão (`DiscussionForumPosting`), o mesmo tipo que o Reddit usa.
 *
 * É o que faz o resultado da busca sair com o texto, o autor e a data da publicação em vez de
 * uma linha de link — e é a base do que o Google usa para entender que a página é um post com
 * conversa (e não uma página institucional qualquer).
 */
export function postJsonLd(input: {
  post: PostView;
  url: string;
  siteUrl: string;
}): Record<string, unknown> {
  const { post, url, siteUrl } = input;
  const authorName = post.authorName || post.authorUsername;
  const description =
    post.type === "ARTICLE" && post.articleBody
      ? plainPreview(post.articleBody, LD_DESCRIPTION_LIMIT)
      : plainPreview(post.content, LD_DESCRIPTION_LIMIT);
  const node: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    "@id": url,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    headline: description || `Publicação de ${authorName}`,
    text: description,
    datePublished: post.createdAt,
    ...(post.editedAt ? { dateModified: post.editedAt } : {}),
    author: {
      "@type": "Person",
      name: authorName,
      ...(post.authorUsername
        ? { url: `${siteUrl}/perfil/${encodeURIComponent(post.authorUsername)}` }
        : {}),
    },
    publisher: {
      "@type": "Organization",
      name: BRAND,
      url: siteUrl,
    },
    inLanguage: "pt-BR",
    ...(post.tags.length > 0 ? { keywords: post.tags.join(", ") } : {}),
    ...(post.counters
      ? {
          commentCount: post.counters.comments,
          interactionStatistic: [
            {
              "@type": "InteractionCounter",
              interactionType: { "@type": "LikeAction" },
              userInteractionCount: post.counters.reactions,
            },
            {
              "@type": "InteractionCounter",
              interactionType: { "@type": "CommentAction" },
              userInteractionCount: post.counters.comments,
            },
          ],
        }
      : {}),
  };
  return node;
}

/** O post do blog como `BlogPosting`. */
export function blogPostJsonLd(input: {
  blog: Blog;
  post: BlogPost;
  url: string;
  siteUrl: string;
}): Record<string, unknown> {
  const { blog, post, url, siteUrl } = input;
  const description = plainPreview(post.body, LD_DESCRIPTION_LIMIT);
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": url,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    headline: post.title,
    description,
    text: description,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    author: {
      "@type": "Person",
      name: blog.authorName,
      url: `${siteUrl}/perfil/${encodeURIComponent(blog.authorUsername)}`,
    },
    publisher: {
      "@type": "Organization",
      name: BRAND,
      url: siteUrl,
    },
    inLanguage: "pt-BR",
    ...(blog.description ? { isPartOf: { "@type": "Blog", name: blog.title } } : {}),
  };
}

/** O blog como `Blog` (a página do cantinho). */
export function blogJsonLd(input: {
  blog: Blog;
  url: string;
  siteUrl: string;
}): Record<string, unknown> {
  const { blog, url, siteUrl } = input;
  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": url,
    url,
    name: blog.title,
    ...(blog.description ? { description: blog.description } : {}),
    author: {
      "@type": "Person",
      name: blog.authorName,
      url: `${siteUrl}/perfil/${encodeURIComponent(blog.authorUsername)}`,
    },
    publisher: {
      "@type": "Organization",
      name: BRAND,
      url: siteUrl,
    },
    inLanguage: "pt-BR",
  };
}

/** O perfil como `ProfilePage` com uma `Person` por dentro (o que o Google lê de um perfil). */
export function profileJsonLd(input: {
  profile: Profile;
  url: string;
  siteUrl: string;
}): Record<string, unknown> {
  const { profile, url, siteUrl } = input;
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": url,
    url,
    mainEntity: {
      "@type": "Person",
      name: profile.name,
      alternateName: `@${profile.username}`,
      url,
      ...(profile.headline ? { description: profile.headline } : {}),
      ...(profile.avatar ? { image: profile.avatar } : {}),
      ...(profile.location ? { homeLocation: { "@type": "Place", name: profile.location } } : {}),
      ...(profile.skills.length > 0 ? { knowsAbout: profile.skills } : {}),
    },
    isPartOf: {
      "@type": "WebSite",
      name: BRAND,
      url: siteUrl,
    },
  };
}

/** A vaga como `JobPosting` — o formato que faz a vaga aparecer no cliente de empregos do Google. */
export function jobJsonLd(input: {
  job: Job;
  url: string;
  siteUrl: string;
}): Record<string, unknown> {
  const { job, url, siteUrl } = input;
  const node: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    "@id": url,
    url,
    title: job.title,
    description: job.description || job.title,
    datePosted: job.postedAt,
    hiringOrganization: {
      "@type": "Organization",
      name: job.company || BRAND,
    },
    ...(job.location ? { jobLocation: { "@type": "Place", address: job.location } } : {}),
    ...(job.salaryLabel || job.salary
      ? {
          baseSalary: {
            "@type": "MonetaryAmount",
            currency: job.currency ?? "BRL",
            value: {
              "@type": "QuantitativeValue",
              value: job.salaryLabel || job.salary,
              unitText: job.salaryPeriod ?? "YEAR",
            },
          },
        }
      : {}),
    ...(job.status === "CLOSED" ? { validThrough: job.closedAt ?? undefined } : {}),
    ...(job.skills.length > 0 ? { skills: job.skills.join(", ") } : {}),
    directApply: job.sourceType !== "EXTERNAL",
  };
  return node;
}

/** O site como `WebSite` (a raiz): nome, endereço e o publisher que aparece em todo resultado. */
export function websiteJsonLd(input: { url: string; siteUrl: string }): Record<string, unknown> {
  const { url, siteUrl } = input;
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${url}#website`,
    url,
    name: BRAND,
    inLanguage: "pt-BR",
    publisher: {
      "@type": "Organization",
      "@id": `${siteUrl}#organization`,
      name: BRAND,
      url: siteUrl,
      logo: `${siteUrl}/icons/icon-512.png`,
    },
  };
}

/** O caminho público de um post (`/post/{id}`). */
export function publicPostPath(id: string): string {
  return `/post/${encodeURIComponent(id)}`;
}
