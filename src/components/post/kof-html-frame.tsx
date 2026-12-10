import type { SandboxedHtmlFrameViewProps } from "@/types/components/post/sandboxed-html-frame-view-props";
import { KofHtmlFrame } from "@rede-enois/design-system/patterns";

/**
 * HTML do autor com KofScript: o quadro dedicado que roda `<script type="text/kof">` com o
 * interpretador oficial (servido pela própria app em `/kof/*`). Origem opaca, sem cookie, storage
 * ou DOM do app — o mesmo contrato em toda superfície, sem tema nem modo lite: o quadro do Kof é
 * do autor, não do app.
 */
export function KofFrame({ html, title }: Pick<SandboxedHtmlFrameViewProps, "html" | "title">) {
  return <KofHtmlFrame html={html} title={title} variante="campo" />;
}
