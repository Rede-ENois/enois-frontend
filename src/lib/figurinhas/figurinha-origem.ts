import type { FigurinhaOrigem } from "@/types/application/figurinhas/figurinha-origem";

import { emoteImageUrl } from "@/lib/emotes/api";

/** O catálogo do próprio site: `:enois_like:`, `:bttv_x:` e `:ffz_x:` (o backend reserva os nomes). */
export const ORIGENS_RESERVADAS = ["enois_", "bttv_", "ffz_"] as const;

export function origemReservada(codigo: string): (typeof ORIGENS_RESERVADAS)[number] | null {
  for (const prefixo of ORIGENS_RESERVADAS) {
    if (codigo.startsWith(prefixo)) return prefixo;
  }
  return null;
}

function origemDoPrefixo(prefixo: string | undefined): FigurinhaOrigem {
  switch (prefixo) {
    case "enois_":
      return "ENOIS";
    case "bttv_":
      return "BTTV";
    case "ffz_":
      return "FFZ";
    default:
      return "COMUNIDADE";
  }
}

/**
 * De onde vem um código do texto. O catálogo oficial usa a reserva de prefixo; o da comunidade é
 * qualquer outro código (`:nomedacomunidade:`) — as duas origens nunca se cruzam.
 */
export function origemDoCodigo(codigo: string): FigurinhaOrigem {
  return origemDoPrefixo(origemReservada(codigo) ?? undefined);
}

/**
 * O endereço que o texto desenha para a figurinha do índice.
 *
 * Endereço completo e pacote do app (`/emojis/...`) vão como vieram. O caminho de armazenamento
 * (`/storage/qa/media_.../file.png`) é servido pela API: deixá-lo relativo apontava para o site,
 * que não tem essa rota — o índice respondia, mas a imagem dava 404 e o post mostrou o código
 * escrito em vez da figurinha.
 */
export function imagemDoIndice(caminho: string): string {
  return emoteImageUrl(caminho);
}
