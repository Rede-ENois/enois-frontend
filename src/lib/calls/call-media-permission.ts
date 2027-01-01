import type { CallKind } from "@/types/application/call/call-kind";
import type { CallMediaResult } from "@/types/application/call/call-media-result";

const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

function isDenied(error: unknown): boolean {
  const name = error instanceof DOMException ? error.name : "";
  return name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError";
}

/**
 * Obtém microfone (e câmera, quando a chamada pede vídeo) e devolve o stream vivo para o motor
 * P2P enviar aos outros navegadores.
 *
 * O pedido parte do clique da pessoa, na página do app: no celular, um pedido que só nascesse
 * depois de um await longo perderia o gesto e abriria a chamada muda. A recusa não derruba a
 * chamada — o motor segue só ouvindo e a tela explica o que houve.
 *
 * Se a câmera não existir/estiver ocupada numa chamada de vídeo, tenta de novo só com o
 * microfone: é melhor entrar falando do que não entrar.
 */
export async function acquireCallMedia(kind: CallKind): Promise<CallMediaResult> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return { outcome: "unsupported", stream: null };
  }
  const wantsVideo = kind === "VIDEO";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: AUDIO_CONSTRAINTS,
      video: wantsVideo ? { facingMode: "user" } : false,
    });
    return { outcome: "granted", stream };
  } catch (error) {
    const denied = isDenied(error);
    if (wantsVideo && !denied) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: AUDIO_CONSTRAINTS,
          video: false,
        });
        return { outcome: "granted", stream };
      } catch (fallbackError) {
        return {
          outcome: isDenied(fallbackError) ? "denied" : "unavailable",
          stream: null,
        };
      }
    }
    return { outcome: denied ? "denied" : "unavailable", stream: null };
  }
}
