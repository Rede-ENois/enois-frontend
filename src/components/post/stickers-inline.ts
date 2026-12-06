import type { EditorSticker } from "@rede-enois/design-system/domain";

import { withImageKitOriginal } from "@/lib/api/media";

/**
 * A classe da figurinha no texto: a do design system, quadrada e no tamanho da fonte (`1.75em`,
 * `3em` quando o parágrafo é só ela). A figurinha do catálogo e a da comunidade têm o mesmo
 * tamanho; as do catálogo chegam pelo `src` e caem no desenho padrão, sem entrar nesta lista.
 */
export const CLASSE_DA_FIGURINHA = "enois-figurinha";

/**
 * Os endereços das figurinhas que o texto cita, já resolvidos como o leitor vai desenhá-los.
 *
 * É o que distingue a figurinha de uma mídia anexada: no texto as duas chegam como `/storage/...`
 * (o mesmo caminho, o mesmo CDN), então nenhum seletor por `src` separa uma da outra. O mapa do
 * texto, sim — ele só tem entrada para código que é figurinha.
 */
export function enderecosDasFigurinhas(
  mapa: Record<string, EditorSticker> | undefined,
): Set<string> {
  const enderecos = new Set<string>();
  for (const figurinha of Object.values(mapa ?? {})) {
    if (!figurinha?.url) continue;
    // Emote do proxy (já é figurinha pelo `src`) e ícone É Nóis (regra própria no `styles.css`)
    // não entram: esta lista é só para o que o `src` não distingue de uma foto.
    if (/\/(?:emotes|api\/emotes)\//.test(figurinha.url) || figurinha.url.startsWith("/emojis/")) {
      continue;
    }
    enderecos.add(figurinha.url);
    const resolvido = withImageKitOriginal(figurinha.url);
    if (resolvido) enderecos.add(resolvido);
  }
  return enderecos;
}

/** O desenho da figurinha que o leitor aceita: a classe, e o teste de endereço para ela. */
export function desenhoDaFigurinha(mapa: Record<string, EditorSticker> | undefined) {
  const enderecos = enderecosDasFigurinhas(mapa);
  return {
    classe: CLASSE_DA_FIGURINHA,
    ehFigurinha: (url: string) => enderecos.has(url),
  };
}
