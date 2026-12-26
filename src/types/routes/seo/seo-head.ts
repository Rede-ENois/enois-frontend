import type { SeoHeadContext } from "@/types/routes/seo/head-context";

/** A função `head` de uma rota, como os testes a chamam. */
export type SeoHead = (ctx: SeoHeadContext) => {
  meta?: ({ title?: string; name?: string; property?: string; content?: string } & Record<
    string,
    unknown
  >)[];
  links?: { rel?: string; href?: string }[];
};
