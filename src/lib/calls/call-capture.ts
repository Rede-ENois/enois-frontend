import type { CallParticipantData } from "@rede-enois/design-system/domain";

function liveVideoTrack(participant: CallParticipantData): MediaStreamTrack | null {
  if (participant.videoOff) return null;
  try {
    return (
      participant.mediaStream?.getVideoTracks().find((track) => track.readyState !== "ended") ??
      null
    );
  } catch {
    return null;
  }
}

function loadVideoFrame(
  track: MediaStreamTrack,
  timeoutMs: number,
): Promise<HTMLVideoElement | null> {
  if (typeof document === "undefined" || typeof MediaStream === "undefined") {
    return Promise.resolve(null);
  }
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = new MediaStream([track]);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ready: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeEventListener("loadeddata", onReady);
      video.removeEventListener("loadedmetadata", onReady);
      video.removeEventListener("error", onError);
      if (!ready) video.srcObject = null;
      resolve(ready ? video : null);
    };
    const onReady = () => finish(true);
    const onError = () => finish(false);
    video.addEventListener("loadeddata", onReady);
    video.addEventListener("loadedmetadata", onReady);
    video.addEventListener("error", onError);
    const timer = setTimeout(() => {
      finish(video.readyState >= 1 && (video.videoWidth > 0 || video.readyState >= 2));
    }, timeoutMs);
    try {
      const promise = video.play();
      if (promise) {
        void promise
          .then(() => {
            if (video.readyState >= 2 || video.videoWidth > 0) finish(true);
          })
          .catch(() => finish(false));
      } else if (video.readyState >= 2) {
        finish(true);
      }
    } catch {
      finish(false);
    }
  });
}

/**
 * Tira a foto do momento da denúncia direto das faixas de vídeo que o motor P2P já recebe.
 *
 * Antes a sala era um iframe de outro domínio e a captura só existia por mensagem; agora a mídia
 * vive no próprio navegador, então um canvas local monta as telas com vídeo lado a lado sem pedir
 * nada a ninguém. Sem nenhuma câmera ligada, devolve `null` e a denúncia segue só com o relato.
 */
export async function captureCallFrame(
  participants: CallParticipantData[],
  timeoutMs = 1_500,
): Promise<string | null> {
  if (typeof document === "undefined") return null;
  const entries = participants
    .map((participant) => ({ participant, track: liveVideoTrack(participant) }))
    .filter(
      (entry): entry is { participant: CallParticipantData; track: MediaStreamTrack } =>
        entry.track !== null,
    );
  if (entries.length === 0) return null;
  const canvas = document.createElement("canvas");
  const width = 640;
  const height = 360;
  canvas.width = width;
  canvas.height = height;
  let context: CanvasRenderingContext2D | null = null;
  try {
    context = canvas.getContext("2d");
  } catch {
    return null;
  }
  if (!context) return null;

  const cells = entries.map(({ track }) => loadVideoFrame(track, timeoutMs));
  const videos = await Promise.all(cells);
  context.fillStyle = "black";
  context.fillRect(0, 0, width, height);

  const count = entries.length;
  const cols = count <= 1 ? 1 : count <= 4 ? 2 : 3;
  const rows = Math.ceil(count / cols);
  const cellWidth = width / cols;
  const cellHeight = height / rows;
  let drawn = 0;

  videos.forEach((video, index) => {
    if (!video || !context) return;
    const col = index % cols;
    const row = Math.floor(index / cols);
    const cellX = col * cellWidth;
    const cellY = row * cellHeight;
    const sourceWidth = video.videoWidth || 320;
    const sourceHeight = video.videoHeight || 180;
    const scale = Math.max(cellWidth / sourceWidth, cellHeight / sourceHeight);
    const drawWidth = sourceWidth * scale;
    const drawHeight = sourceHeight * scale;
    try {
      context.drawImage(
        video,
        cellX + (cellWidth - drawWidth) / 2,
        cellY + (cellHeight - drawHeight) / 2,
        drawWidth,
        drawHeight,
      );
      drawn += 1;
    } catch {
      // quadro ainda não decodificado: ignora esta célula
    }
    video.srcObject = null;
  });

  if (drawn === 0) return null;
  try {
    return canvas.toDataURL("image/jpeg", 0.85);
  } catch {
    return null;
  }
}

/** A data URL vira arquivo para subir pelo mesmo caminho de mídia do resto do app. */
export function captureToFile(dataUrl: string, name = "captura-da-chamada.jpg"): File | null {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return null;
  const header = dataUrl.slice(0, comma);
  const mime = /data:([^;]+)/.exec(header)?.[1] ?? "image/jpeg";
  try {
    const binary = atob(dataUrl.slice(comma + 1));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new File([bytes], name, { type: mime });
  } catch {
    return null;
  }
}
