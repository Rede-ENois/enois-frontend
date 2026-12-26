import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { blogsApi } from "@/lib/api/blogs";
import { feedApi } from "@/lib/api/feed";
import { jobsApi } from "@/lib/api/jobs";
import {
  buildDynamicEntries,
  buildSitemapEntries,
  buildSitemapXml,
  cachedSitemapXml,
} from "@/lib/sitemap";

/**
 * O sitemap do site: o esqueleto estático mais o que a plataforma publica e abre sem sessão
 * (posts pelo índice público, blogs e seus posts, vagas). É o que o Google lê para descobrir um
 * post e indexá-lo como discussão — o caminho que faz o Énóis aparecer na busca por um termo.
 *
 * A geração fica em cache no processo por 10 minutos (o rastreador bate várias vezes por minuto)
 * e o `siteUrl` vem da configuração do ambiente (https, sem chutar o `Host` da requisição, que
 * atrás do proxy saía `http://`).
 */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const xml = await cachedSitemapXml(async () => {
          const dynamic = await buildDynamicEntries({
            publicPosts: (cursor) => feedApi.publicIndex(cursor),
            blogs: () => blogsApi.directory(100),
            blog: (slug) => blogsApi.get(slug),
            jobs: (cursor) => jobsApi.list({ limit: 100, cursor }),
          });
          return buildSitemapXml(buildSitemapEntries(dynamic), texts.siteUrl);
        });

        return new Response(xml, {
          headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": "public, max-age=600",
          },
        });
      },
    },
  },
});
