import type { SandboxedHtmlFrameViewProps } from "@/types/components/post/sandboxed-html-frame-view-props";
import { KofHtmlFrame, ORIGEM_KOF_PADRAO } from "@rede-enois/design-system/patterns";

/**
 * HTML do autor com KofScript: o quadro dedicado que roda `<script type="text/kof">` com o
 * interpretador oficial (servido pela própria app em `/kof/*`). Origem opaca, sem cookie, storage
 * ou DOM do app — o mesmo contrato em toda superfície, sem tema nem modo lite: o quadro do Kof é
 * do autor, não do app. A origem é a da própria app (o quadro e o interpretador saem de
 * `public/kof/`); a padrão da DS vem vazia, e o quadro não rende nada sem origem.
 */
export function KofFrame({ html, title }: Pick<SandboxedHtmlFrameViewProps, "html" | "title">) {
  const origem = { ...ORIGEM_KOF_PADRAO, origem: window.location.origin };
  return <KofHtmlFrame html={html} title={title} origem={origem} />;
}
