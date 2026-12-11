import type { FigurinhaComunidade } from "@/types/application/figurinhas/figurinha-comunidade";
import type { PreparoDoArquivo } from "@/types/application/figurinhas/preparo-do-arquivo";
import type { EmotePickerItem } from "@/types/components/emotes/emote-picker-item";

import { resolveCdnUrl } from "@/lib/api/media";
import { emoteImageUrl } from "@/lib/emotes/api";
import { desenhavel } from "@/lib/figurinhas/preparo-do-arquivo";

/** O código do seletor sem os dois-pontos é o que o campo de escrita insere. */
export const codigoDoSeletor = (codigo: string) => codigo.replace(/^:|:$/g, "");

/**
 * Endereços que o navegador montou para um arquivo que ele já tem, com o tipo do arquivo: só eles
 * podem ir para `<img src>` sem passar por `resolveCdnUrl` (que manda caminho relativo ao CDN e
 * transformaria a figurinha recém-enviada num 404). A célula continua os conferindo antes de usar.
 */
const enderecosLocais = new Map<string, string>();

/**
 * O endereço de cada preparo, e não de cada código: a vida dele é a do `preparo` (o arquivo que a
 * pessoa enviou). Abrir e fechar o seletor não cria outro; só o preparo que ninguém mais desenha é
 * solto, em `soltarEnderecoDoEnvio`.
 */
const enderecoDoPreparo = new WeakMap<PreparoDoArquivo, string>();

/**
 * A figurinha recém-publicada já no formato da grade (o código cru, sem dois-pontos). O `src` é o
 * endereço local dos bytes que subiram; a célula sabe desenhá-lo sem passar pelo CDN.
 */
export const figurinhaDoSeletor = ({
  figurinha,
  preparo,
}: {
  figurinha: FigurinhaComunidade;
  preparo: PreparoDoArquivo;
}) => ({
  code: codigoDoSeletor(figurinha.codigo),
  src: enderecoDoEnvio(preparo),
});

/** O endereço dos bytes do preparo, criado na primeira vez e o mesmo enquanto ele viver. */
export const enderecoDoEnvio = (preparo: PreparoDoArquivo): string => {
  const existente = enderecoDoPreparo.get(preparo);
  if (existente) return existente;
  const url = URL.createObjectURL(desenhavel(preparo));
  enderecoDoPreparo.set(preparo, url);
  enderecosLocais.set(url, preparo.mimeType);
  return url;
};

/** Solta o endereço do preparo. Chamar de novo para o mesmo preparo não faz nada. */
export const soltarEnderecoDoEnvio = (preparo: PreparoDoArquivo) => {
  const url = enderecoDoPreparo.get(preparo);
  if (!url) return;
  enderecoDoPreparo.delete(preparo);
  enderecosLocais.delete(url);
  URL.revokeObjectURL(url);
};

/**
 * A imagem da célula, ou `undefined` quando ela não pode ir para o `src` como está. O `blob:` só
 * passa quando é deste seletor e do tipo de imagem que o envio aceita — um `blob:` de origem
 * desconhecida nos dados do catálogo não vira `src`.
 */
const desenhoDaCelula = (src?: string): string | undefined => {
  if (!src) return undefined;
  if (!src.startsWith("blob:")) return resolveCdnUrl(emoteImageUrl(src));
  const tipo = enderecosLocais.get(src);
  return tipo?.startsWith("image/") ? src : undefined;
};

/**
 * A imagem que a grade desenha. O catálogo de terceiros já vem com o caminho do proxy; a figurinha
 * da comunidade é uma mídia do site, que passa por `resolveCdnUrl` como em qualquer outro lugar
 * (com o CDN configurado, o arquivo é pedido no próprio CDN).
 */
export const comDesenho = (itens: { code: string; src?: string }[]): EmotePickerItem[] =>
  itens.map((item) => ({
    code: item.code,
    src: desenhoDaCelula(item.src),
  }));
