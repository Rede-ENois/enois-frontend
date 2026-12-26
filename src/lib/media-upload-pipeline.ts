import type { MediaPipelineEvent } from "@/types/media-upload/media-pipeline-event";
import type { MediaItem } from "@/types/routes/feed/media-item";
import type { UploadPipelineState } from "@rede-enois/design-system-editor/patterns";

/**
 * Máquina de estados única do anexo de imagem no cliente. O backend é a autoridade final: o
 * front só passa para APPROVED/REJECTED depois da resposta do upload (que roda a moderação sobre
 * o arquivo final editado), nunca por um resultado local.
 */
export function nextMediaPipelineState(
  current: UploadPipelineState | undefined,
  event: MediaPipelineEvent,
): UploadPipelineState {
  if (!current) return event === "START_EDITING" ? "EDITING" : "SELECTED";
  switch (current) {
    case "SELECTED":
      return event === "START_EDITING" || event === "CONFIRM_EDIT"
        ? event === "START_EDITING"
          ? "EDITING"
          : "PROCESSING"
        : "SELECTED";
    case "EDITING":
      if (event === "CONFIRM_EDIT") return "PROCESSING";
      if (event === "FAILED") return "FAILED";
      return "EDITING";
    case "PROCESSING":
      if (event === "UPLOAD_START") return "UPLOADING";
      if (event === "BYTES_SENT") return "NSFW_REVIEW";
      if (event === "FAILED") return "FAILED";
      return "PROCESSING";
    case "UPLOADING":
      if (event === "BYTES_SENT") return "NSFW_REVIEW";
      if (event === "APPROVED") return "APPROVED";
      if (event === "REJECTED") return "REJECTED";
      if (event === "FAILED") return "FAILED";
      return "UPLOADING";
    case "NSFW_REVIEW":
      if (event === "APPROVED") return "APPROVED";
      if (event === "REJECTED") return "REJECTED";
      if (event === "FAILED") return "FAILED";
      return "NSFW_REVIEW";
    case "FAILED":
      return event === "RETRY" ? "UPLOADING" : "FAILED";
    case "APPROVED":
    case "REJECTED":
      return current;
  }
}

/** Traduz o estado da pipeline para o contrato legado da prévia do compositor. */
export function pipelineToModerationStatus(
  state: UploadPipelineState | undefined,
): MediaItem["moderationStatus"] {
  switch (state) {
    case "APPROVED":
      return "allowed";
    case "REJECTED":
      return "prohibited";
    case "FAILED":
      return "blocked";
    case "SELECTED":
    case "EDITING":
    case "PROCESSING":
    case "UPLOADING":
    case "NSFW_REVIEW":
      return "checking";
    default:
      return undefined;
  }
}

export function isPipelineTerminal(state: UploadPipelineState | undefined): boolean {
  return state === "APPROVED" || state === "REJECTED";
}
