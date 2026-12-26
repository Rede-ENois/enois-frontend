import { useCallback, useRef, useState } from "react";

import { texts } from "@/texts";
import type { UploadInput } from "@/types/media-upload/upload-input";
import type { UploadOccurrence } from "@/types/media-upload/upload-occurrence";
import type { UploadPhase } from "@/types/media-upload/upload-phase";
import type { UploadResult } from "@/types/media-upload/upload-result";
import type { UploadState } from "@/types/media-upload/upload-state";
import type { ComposerMediaTransport } from "@rede-enois/design-system/domain";

import { ApiError, randomUUID } from "@/lib/api-client";
import { mediaApi } from "@/lib/api/media";
import { compressImage } from "@/lib/compress-image";
import { VideoCompressionError, compressVideo } from "@/lib/compress-video";
import { normalizeImageType } from "@/lib/media-file-type";
import { MAX_VIDEO_BYTES, checkVideoLimit, isVideoFile } from "@/lib/video-limit";

/**
 * Teto por arquivo: 500MB, o mesmo do servico (MediaService.MAX_MEDIA_BYTES). A checagem
 * aqui evita que a pessoa waited o upload inteiro para receber o erro do servidor; o servidor
 * continua sendo quem recusa de verdade.
 */
export const MAX_MEDIA_BYTES = 500 * 1024 * 1024;

/**
 * Códigos de erro do upload que têm texto próprio no app. O servidor manda a mensagem dele, mas
 * ela é técnica ("Arquivo grande demais para a limpeza de metadados") ou fala de infraestrutura;
 * aqui a pessoa lê o que aconteceu e o que fazer.
 */
const UPLOAD_ERROR_MESSAGES: Record<string, string> = {
  MEDIA_TYPE_NOT_ALLOWED: texts.errors.knownCodes.MEDIA_TYPE_NOT_ALLOWED,
  IMAGE_CONTENT_NOT_ALLOWED: texts.errors.knownCodes.IMAGE_CONTENT_NOT_ALLOWED,
  IMAGE_CANNOT_BE_VERIFIED: texts.errors.knownCodes.IMAGE_CANNOT_BE_VERIFIED,
  IMAGE_MODERATION_UNAVAILABLE: texts.errors.knownCodes.IMAGE_MODERATION_UNAVAILABLE,
  IMAGE_TOO_LARGE_TO_VERIFY: texts.errors.knownCodes.IMAGE_TOO_LARGE_TO_VERIFY,
  MEDIA_PROCESSING_FAILED: texts.errors.knownCodes.MEDIA_PROCESSING_FAILED,
  MEDIA_PROCESSING_UNAVAILABLE: texts.errors.knownCodes.MEDIA_PROCESSING_UNAVAILABLE,
  MEDIA_TOO_LARGE: texts.errors.knownCodes.MEDIA_TOO_LARGE,
  MEDIA_SIZE_MISMATCH: texts.errors.knownCodes.MEDIA_SIZE_MISMATCH,
  MEDIA_UPLOAD_FAILED: texts.errors.knownCodes.MEDIA_UPLOAD_FAILED,
  MEDIA_UPLOAD_UNAVAILABLE: texts.errors.knownCodes.MEDIA_UPLOAD_UNAVAILABLE,
  MEDIA_STORAGE_WRITE_FAILED: texts.errors.knownCodes.MEDIA_STORAGE_WRITE_FAILED,
  MEDIA_STORAGE_DISABLED: texts.errors.knownCodes.MEDIA_STORAGE_DISABLED,
  // O restante do mapa de mídia fica de fora de propósito: MEDIA_LENGTH_REQUIRED é 411 por falta de
  // Content-Length, que depende do navegador e não do arquivo; os outros (MEDIA_FORBIDDEN,
  // MEDIA_NOT_FOUND, MEDIA_KEY_MISMATCH, MEDIA_OWNER_MISMATCH, MEDIA_INVALID_KEY) descrevem o
  // asset ou a chave, não o envio, e o app não os recebe no caminho de upload.
};

/** Troca a mensagem técnica do servidor pela explicação do app, mantendo código e status. */
export function uploadError(err: unknown): unknown {
  if (err instanceof ApiError && err.code) {
    const message = UPLOAD_ERROR_MESSAGES[err.code];
    if (message) {
      return new ApiError(err.status, err.code, message, err.path);
    }
  }
  return err;
}

function sanitizeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9.-]/g, "_");
}

function genFileName(file: File): string {
  const key = randomUUID();
  return `media/${key}/${sanitizeName(file.name)}`;
}

/**
 * Imagem grande é reencodada no cliente antes de sair daqui (#546): o servidor valida o
 * tamanho declarado contra a assinatura do PUT (MEDIA_SIZE_MISMATCH), então o arquivo que
 * entra no requestUpload é obrigatoriamente o mesmo que sobe — compressão antes dos dois.
 *
 * Vídeo acima do teto é reduzido aqui antes do upload (#656): resolução e bitrate descem até o
 * arquivo caber nos 10 MB da API. Se nem a menor combinação couber, a recusa acontece antes do
 * envio, com o texto do app, em vez de depois de o servidor barrar. A duração é checada antes
 * porque encurtar vídeo não é compressão: recodificar não reduz os minutos.
 *
 * O servidor continua sendo quem recusa de verdade (tipo, tamanho e duração por ffprobe).
 */
export async function prepare(rawFile: File): Promise<File> {
  // O tipo vindo do clipboard vem errado ou vazio e o servidor recusa sem olhar os bytes:
  // conserta pela assinatura antes de qualquer decisão de compressão ou envio.
  const file = await normalizeImageType(rawFile);
  if (isVideoFile(file)) {
    const limit = await checkVideoLimit(file);
    // A duração vem antes da compressão porque recodificar não encurta o vídeo; o tamanho, não:
    // um vídeo grande demais é exatamente o caso que a compressão resolve, então ela roda primeiro
    // e só quem não couber depois dela é recusado.
    if (!limit.ok && limit.reason === "duration") {
      throw new VideoLimitError("duration");
    }
    try {
      const compressed = await compressVideo(file);
      if (compressed.size > MAX_VIDEO_BYTES) {
        throw new VideoLimitError("size");
      }
      return compressed;
    } catch (caught) {
      if (caught instanceof VideoCompressionError) {
        throw new VideoLimitError("size");
      }
      if (caught instanceof VideoLimitError) {
        throw caught;
      }
      // Navegador sem recodificação: o arquivo segue como está e o servidor decide.
      return file;
    }
  }
  const compressed = await compressImage(file);
  return compressed.size < file.size ? compressed : file;
}

/**
 * Recusa local por tamanho, antes de qualquer requisição: a mensagem é do app e diz o teto e o
 * arquivo. Foto/PDF e vídeo têm tetos diferentes, e a pílula de cada anexo mostra o nome dele.
 */
export function mediaTooLargeMessage(file: File): string {
  const teto = isVideoFile(file) ? MAX_VIDEO_BYTES : MAX_MEDIA_BYTES;
  return `O arquivo "${file.name}" tem mais de ${teto / (1024 * 1024)}MB. O limite por arquivo é ${
    teto / (1024 * 1024)
  }MB.`;
}

/**
 * Recusa local por tamanho, depois da preparação: o arquivo já comprimido não cabe no teto. É
 * tipada porque a comparação seria entre arquivos diferentes — o preparado renomeia (compressão).
 */
export class MediaTooLargeError extends Error {
  constructor(file: File) {
    super(mediaTooLargeMessage(file));
    this.name = "MediaTooLargeError";
  }
}

/** Recusa local de vídeo: a mensagem é o texto do app, não o erro técnico do servidor. */
export class VideoLimitError extends Error {
  constructor(public reason: "size" | "duration") {
    super(
      reason === "size"
        ? texts.errors.knownCodes.MEDIA_TOO_LARGE
        : texts.feed.composer.videoLimitDuration(3),
    );
    this.name = "VideoLimitError";
  }
}

export function useMediaUpload() {
  const [state, setState] = useState<UploadState>({ status: "idle", progress: 0 });

  // Chamadas simultâneas disputam um único estado: o status global só muda quando TODOS os
  // envios em curso terminam, e uma falha não é apagada pelo sucesso de um irmão — terminado
  // o conjunto, qualquer falha vence (issue #880).
  const pending = useRef(0);
  // Estado por anexo (#1144): cada ocorrência tem o próprio sinal, o próprio cancelamento e a própria
  // tentativa, e o que a pílula do compositor lê sai daqui. O estado global continua o do conjunto.
  const ocorrencias = useRef(new Map<string, UploadOccurrence>());
  const [transports, setTransports] = useState<Record<string, ComposerMediaTransport>>({});

  const firstError = useRef<string | null>(null);
  const settle = useCallback((error: string | null | undefined = undefined) => {
    pending.current = Math.max(0, pending.current - 1);
    if (error && firstError.current === null) {
      firstError.current = error;
    }
    if (pending.current > 0) return;
    const failed = firstError.current;
    firstError.current = null;
    if (failed) setState({ status: "error", progress: 0, error: failed });
    else setState({ status: "done", progress: 100 });
  }, []);

  const begin = useCallback(() => {
    pending.current += 1;
    firstError.current = null;
    setState({ status: "uploading", progress: 0 });
  }, []);

  // Cancelar na barra do conjunto aborta todo envio em curso; a pílula de um anexo cancela só ele.
  const cancel = useCallback(() => {
    for (const ocorrencia of ocorrencias.current.values()) ocorrencia.abort();
  }, []);

  const publicar = useCallback((id: string, transporte: ComposerMediaTransport | null) => {
    setTransports((atual) => {
      if (atual[id] === transporte) return atual;
      const proximo = { ...atual };
      if (transporte) proximo[id] = transporte;
      else delete proximo[id];
      return proximo;
    });
  }, []);

  /**
   * Um anexo do começo ao fim: `sending` com o cancelar, `awaiting-response` enquanto o servidor não
   * responde, `failed` com o tentar quando a falha é técnica. A tentativa chama o próprio `enviar`
   * de novo: cada uma tem o seu `AbortController`, e o cancelar da pílula age na atual.
   */
  const enviar = useCallback(
    (input: UploadInput, id: string, onProgress?: (fracao: number) => void) => {
      const { file: rawInput, purpose = "POST_IMAGE" } = input;
      // O controlador nasce antes da preparação: o cancelar da barra do conjunto chega enquanto o
      // arquivo ainda é comprimido, e o envio que começa depois tem de sair já abortado.
      let controller = new AbortController();
      ocorrencias.current.set(id, controller);
      const onPhase = input.onPhase;
      let reviewingNotified = false;
      const notifyReviewing = () => {
        if (reviewingNotified) return;
        reviewingNotified = true;
        onPhase?.("reviewing");
      };
      const executar = async (): Promise<UploadResult> => {
        // Tentar de novo começa com o anexo inteiro de novo: o sinal anterior ficou abortado.
        controller = new AbortController();
        ocorrencias.current.set(id, controller);
        reviewingNotified = false;
        onPhase?.("preparing");
        try {
          const prepared = await prepare(rawInput);
          const recusadoLocalmente = isVideoFile(prepared) && prepared.size > MAX_VIDEO_BYTES;
          if (recusadoLocalmente || (!isVideoFile(prepared) && prepared.size > MAX_MEDIA_BYTES)) {
            throw new MediaTooLargeError(prepared);
          }
          publicar(id, { phase: "sending", onCancel: () => controller.abort() });
          const fileName = genFileName(prepared);
          const {
            id: mediaId,
            cdnUrl,
            uploadUrl,
            provider,
            uploadHeaders,
          } = await mediaApi.requestUpload({
            fileName,
            mimeType: prepared.type,
            size: prepared.size,
            purpose,
          });
          // Quem manda no caminho é o provedor que o servidor respondeu, não o formato da URL.
          if (provider !== "S3") {
            throw new Error(
              "O envio de mídia está temporariamente desativado enquanto o armazenamento é migrado.",
            );
          }
          onPhase?.("uploading");
          await mediaApi.uploadToSignedUrl(
            uploadUrl,
            prepared,
            uploadHeaders ?? {},
            (fracao) => {
              if (fracao >= 1) notifyReviewing();
              onProgress?.(fracao);
            },
            controller.signal,
          );
          // Uploads pequenos podem não disparar progresso: ao terminar os bytes, o servidor ainda
          // está respondendo (é onde a moderação acontece).
          notifyReviewing();
          ocorrencias.current.delete(id);
          publicar(id, { phase: "awaiting-response" });
          return { mediaId, cdnUrl };
        } catch (caught) {
          const cancelado =
            (caught instanceof DOMException && caught.name === "AbortError") ||
            controller.signal.aborted;
          if (cancelado) {
            ocorrencias.current.delete(id);
            publicar(id, null);
            throw caught instanceof DOMException
              ? caught
              : new DOMException("Envio cancelado.", "AbortError");
          }
          // Recusa de conteúdo e limite local não têm o que tentar de novo; falha técnica tem.
          const tecnica =
            !(caught instanceof ApiError && isContentRefusal(caught.code)) &&
            !(caught instanceof VideoLimitError) &&
            !(caught instanceof MediaTooLargeError);
          publicar(id, tecnica ? { phase: "failed", onRetry: () => void executar() } : null);
          throw caught;
        }
      };
      return controller.signal.aborted
        ? Promise.reject(new DOMException("Envio cancelado.", "AbortError"))
        : executar();
    },
    [publicar],
  );

  const upload = useCallback(
    /**
     * O anexo cancelado termina em erro na barra do conjunto (#925), e quem chamou recebe um
     * `AbortError`.
     */
    async (
      rawFile: File,
      purpose = "POST_IMAGE",
      attachment: string,
      onPhase?: (phase: UploadPhase) => void,
    ): Promise<UploadResult> => {
      begin();
      let resultado: UploadResult;
      try {
        resultado = await enviar({ file: rawFile, purpose, onPhase }, attachment, (fracao) => {
          // Os bytes saíram e o servidor ainda não respondeu: a barra do conjunto conta o arquivo
          // inteiro, e é depois dessa resposta que o conjunto termina.
          if (fracao >= 1) setState((atual) => ({ ...atual, progress: 100 }));
          else
            setState({
              status: "uploading",
              progress: Math.round(Math.min(1, Math.max(0, fracao)) * 100),
            });
        });
      } catch (caught) {
        const err = uploadError(caught);
        settle(err instanceof Error ? err.message : "Upload falhou");
        throw err;
      }
      settle();
      return resultado;
    },
    [begin, enviar, settle],
  );

  const uploadAll = useCallback(
    async (files: UploadInput[]): Promise<UploadResult[]> => {
      if (files.length === 0) return [];
      begin();

      const results: UploadResult[] = [];
      try {
        for (const input of files) {
          const indice = results.length;
          results.push(
            await enviar(input, input.attachment ?? randomUUID(), (fracao) =>
              // Progresso do conjunto: bytes do arquivo i + arquivos já completos.
              setState({
                status: "uploading",
                progress: Math.round(
                  ((indice + Math.min(1, Math.max(0, fracao))) / files.length) * 100,
                ),
              }),
            ),
          );
        }
      } catch (caught) {
        const err = uploadError(caught);
        settle(err instanceof Error ? err.message : "Upload falhou");
        throw err;
      }
      settle();
      return results;
    },
    [begin, enviar, settle],
  );

  return { ...state, upload, uploadAll, cancel, transports };
}

/**
 * Recusa de conteúdo: o arquivo não é aceito por conteúdo, e tentar de novo não resolve. Falha
 * técnica (rede, servidor, armazenamento) é o outro lado, e é ela que a pílula deixa repetir.
 */
function isContentRefusal(code: unknown): boolean {
  return typeof code === "string" && code.startsWith("IMAGE_");
}
