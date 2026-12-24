import { texts } from "@/texts";
import type { EnvioPermitido } from "@/types/application/figurinhas/envio-permitido";
import type { FigurinhaComunidadePagina } from "@/types/application/figurinhas/figurinha-comunidade-pagina";
import type { FigurinhaEnvio } from "@/types/application/figurinhas/figurinha-envio";
import type { FigurinhaImagemEnviada } from "@/types/application/figurinhas/figurinha-imagem-enviada";
import type { FigurinhaPublicada } from "@/types/application/figurinhas/figurinha-publicada";

import { ApiError, api, apiUrl, buildQuery, sessionHeaders } from "@/lib/api-client";
import { emoteImageUrl } from "@/lib/emotes/api";

import { FIGURINHA_MAX_BYTES, FIGURINHA_MAX_LADO } from "./limites";

/**
 * O backend grava a imagem como caminho relativo ao dele (`/storage/uploads/media_x/file.png`).
 * Solto, esse caminho é desenhado contra o host do site e dá 404: quem serve o arquivo é a API.
 * Absolutiza-se uma vez, aqui na borda — nenhum consumidor precisa conhecer o host.
 */
function figurinhaAbsoluta<T extends { imagem: string }>(figurinha: T): T {
  return { ...figurinha, imagem: emoteImageUrl(figurinha.imagem) };
}

// Os limites moram num módulo sem dependências: quem os importa não herda o cliente da API.
export { FIGURINHA_MAX_BYTES, FIGURINHA_MAX_LADO } from "./limites";
/** Formatos que o servidor confere pelo conteúdo do arquivo, não pela extensão. */
export const FIGURINHA_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/svg+xml",
] as const;

/** Reputação mínima para enviar figurinha (o mesmo piso do backend). */
export const FIGURINHA_REPUTACAO_MINIMA = 100;

/**
 * Figurinhas da comunidade: catálogo, envio e publicação.
 *
 * O envio tem três passos porque o backend NÃO confia no que chega: declarar o tamanho, mandar os
 * bytes (conferidos antes de qualquer gravação) e só então publicar com o código. A imagem lida
 * volta com as medidas que o servidor leu do arquivo.
 */
export const figurinhasApi = {
  pagina: async (page: number, limit: number, query?: string) => {
    const pagina = await api.get<FigurinhaComunidadePagina>(
      `/figurinhas${buildQuery({ page, limit, q: query || undefined })}`,
    );
    return { ...pagina, items: pagina.items.map(figurinhaAbsoluta) };
  },

  /** `codigos` sem os dois-pontos: `["nomedacomunidade"]` → `{ ":nomedacomunidade:": "https://..." }`. */
  index: (codigos: readonly string[]) => {
    const limpos = codigos.map((codigo) => codigo.replace(/^:|:$/g, "")).filter(Boolean);
    if (limpos.length === 0) return Promise.resolve({} as Record<string, string>);
    return api.get<Record<string, string>>(
      `/figurinhas/index${buildQuery({ codigos: limpos.slice(0, 100).join(",") })}`,
    );
  },

  /**
   * Se esta conta pode enviar (identidade verificada + reputação mínima), com os números: a tela
   * mostra o que falta antes de a pessoa escolher o arquivo.
   */
  envioPermitido: () => api.get<EnvioPermitido>("/figurinhas/envios/pode"),

  criarEnvio: (mimeType: string, size: number) =>
    api.post<FigurinhaEnvio>("/figurinhas/envios", { mimeType, size }),

  enviarImagem: async (envio: FigurinhaEnvio, bytes: Blob) => {
    const caminho = `/figurinhas/envios/${envio.mediaId}`;
    let resposta: Response;
    try {
      // Os bytes vão numa requisição própria, fora do `api.post` — por isso ela repete o cabeçalho
      // de escrita que o `sessionHeaders` leva em toda chamada. Sem ele o servidor responde
      // `CSRF_REQUIRED` e a tela mostraria "não deu para enviar".
      resposta = await fetch(apiUrl(caminho), {
        method: "POST",
        credentials: "include",
        headers: { ...sessionHeaders(), "Content-Type": bytes.type || "application/octet-stream" },
        body: bytes,
      });
    } catch {
      // Rede caindo no meio do envio: o mesmo código do cliente da API, para a tela dizer a verdade.
      throw new ApiError(0, "NETWORK_ERROR", texts.figurinhas.envio.rede, caminho);
    }
    if (!resposta.ok) {
      const corpo = (await resposta.json().catch(() => null)) as { code?: string } | null;
      throw new ApiError(
        resposta.status,
        corpo?.code,
        corpo?.code ?? `FIGURINHA_ENVIO_FALHOU_${resposta.status}`,
        caminho,
      );
    }
    return (await resposta.json()) as FigurinhaImagemEnviada;
  },

  publicar: async (mediaId: string, codigo: string, nome: string) => {
    const publicada = await api.post<FigurinhaPublicada>("/figurinhas", {
      mediaId,
      codigo,
      nome,
    });
    return {
      ...publicada,
      figurinha: figurinhaAbsoluta({ ...publicada.figurinha, origem: "COMUNIDADE" }),
    } satisfies FigurinhaPublicada;
  },

  remover: (id: string) => api.delete<void>(`/figurinhas/${id}`),
};
