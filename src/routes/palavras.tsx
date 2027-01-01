import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { requireAuth } from "@/lib/require-auth";

import { PalavrasPage } from "@/components/palavras-page";

export const Route = createFileRoute("/palavras")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: texts.palavras.seoTitle }] }),
  component: PalavrasPage,
});
