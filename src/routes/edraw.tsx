import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { EdrawPage } from "@/components/edraw-page";

export const Route = createFileRoute("/edraw")({
  head: () => ({ meta: [{ title: texts.edraw.seoTitle }] }),
  component: EdrawPage,
});
