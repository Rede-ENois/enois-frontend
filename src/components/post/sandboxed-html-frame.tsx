import { useMemo } from "react";

import { usePreferencesStore } from "@/stores/preferences.store";
import type { SandboxedHtmlFrameViewProps } from "@/types/components/post/sandboxed-html-frame-view-props";
import { SandboxedHtmlFrame as SandboxedHtmlFrameView } from "@rede-enois/design-system/patterns";

import { temKofScript } from "@/lib/kof-script";
import { THEME_STYLE_ELEMENT_ID } from "@/lib/theme/apply-theme";
import { useLiteMode } from "@/lib/use-lite-mode";

import { KofFrame } from "@/components/post/kof-html-frame";

/**
 * Renderiza o HTML de uma pagina dentro de um iframe isolado, com o tema do app e o modo lite
 * (sem autoplay delegado).
 *
 * Com `<script type="text/kof">` no HTML, o quadro de leitura não serve: ele não roda script. Aí
 * entra o `KofFrame` (interpretador oficial, origem opaca) — e todas as superfícies HTML do app
 * (bio, capa, banner, blog, projeto, portfólio, aviso, prévia do editor) ficam cobertas sem cada
 * chamador precisar saber disso.
 */
export function SandboxedHtmlFrame(props: SandboxedHtmlFrameViewProps) {
  const theme = usePreferencesStore((state) => state.theme);
  const lite = useLiteMode();
  // O HTML do autor pode ter dezenas de milhares de caracteres: a leitura roda uma vez por HTML,
  // não a cada render (tema, lite, pai).
  const temKof = useMemo(() => temKofScript(props.html), [props.html]);

  if (temKof) return <KofFrame html={props.html} title={props.title} />;

  return (
    <SandboxedHtmlFrameView
      {...props}
      theme={theme}
      themeStyleElementId={THEME_STYLE_ELEMENT_ID}
      lite={lite}
    />
  );
}
