import { useCallback, useEffect, useState } from "react";

import { texts } from "@/texts";
import type { ComposerImagePipelineOptions } from "@/types/components/feed/composer-image-pipeline-options";
import type { EditingImage } from "@/types/components/feed/editing-image";
import type { MediaPipelineEvent } from "@/types/media-upload/media-pipeline-event";
import type { MediaItem } from "@/types/routes/feed/media-item";

import { isNetworkFailure, isProhibitedContent } from "@/lib/media-moderation";
import { nextMediaPipelineState, pipelineToModerationStatus } from "@/lib/media-upload-pipeline";
import { editedImageFile } from "@/lib/media/edited-image-file";

/**
 * Fluxo comum dos compositores para anexos de imagem: a imagem selecionada entra em SELECTED,
 * abre no editor (EDITING), só sobe depois de confirmada (PROCESSING -> UPLOADING ->
 * NSFW_REVIEW) e termina com a decisão do backend (APPROVED/REJECTED/FAILED). O upload nunca
 * recebe o arquivo original.
 */
export function useComposerImagePipeline({
  media,
  setMedia,
  uploadFile,
  onProhibited,
  onFailure,
}: ComposerImagePipelineOptions) {
  const [editingImage, setEditingImage] = useState<EditingImage | null>(null);

  const updatePipeline = useCallback(
    (attachment: string, event: MediaPipelineEvent, overrides: Partial<MediaItem> = {}) => {
      setMedia((current) =>
        current.map((item) => {
          if (item.attachment !== attachment || item.type !== "image") return item;
          const pipelineState = nextMediaPipelineState(item.pipelineState, event);
          return {
            ...item,
            pipelineState,
            moderationStatus: pipelineToModerationStatus(pipelineState),
            ...overrides,
          };
        }),
      );
    },
    [setMedia],
  );

  // Abre o editor para a próxima imagem recém-selecionada. Nenhum upload acontece antes disso.
  useEffect(() => {
    if (editingImage) return;
    const next = media.find(
      (item) =>
        item.type === "image" &&
        item.file.type !== "application/pdf" &&
        item.pipelineState === "SELECTED" &&
        item.attachment,
    );
    if (!next?.attachment) return;
    setEditingImage({ attachment: next.attachment, file: next.file, preview: next.preview });
    updatePipeline(next.attachment, "START_EDITING");
  }, [editingImage, media, updatePipeline]);

  const uploadEdited = (attachment: string, file: File) => {
    const onPhase = (phase: "preparing" | "uploading" | "reviewing") => {
      if (phase === "uploading") updatePipeline(attachment, "UPLOAD_START");
      else if (phase === "reviewing") updatePipeline(attachment, "BYTES_SENT");
    };
    void uploadFile(file, "POST_IMAGE", attachment, onPhase)
      .then((result) =>
        setMedia((current) =>
          current.map((entry) =>
            entry.attachment === attachment
              ? {
                  ...entry,
                  mediaId: result.mediaId,
                  pipelineState: "APPROVED",
                  moderationStatus: "allowed",
                  moderationError: undefined,
                }
              : entry,
          ),
        ),
      )
      .catch((error: unknown) => {
        const prohibited = isProhibitedContent(error);
        if (prohibited) onProhibited?.(error);
        else onFailure?.(error);
        setMedia((current) =>
          current.map((entry) =>
            entry.attachment === attachment
              ? {
                  ...entry,
                  pipelineState: prohibited ? "REJECTED" : "FAILED",
                  // Falha de rede no envio fica como erro de conexão em vez de bloquear a imagem.
                  moderationStatus: prohibited
                    ? "prohibited"
                    : isNetworkFailure(error)
                      ? "error"
                      : "blocked",
                  moderationError:
                    error instanceof Error ? error.message : texts.feed.composer.imageCheckError,
                }
              : entry,
          ),
        );
      });
  };

  const cancelEditing = () => {
    if (!editingImage) return;
    URL.revokeObjectURL(editingImage.preview);
    const attachment = editingImage.attachment;
    setMedia((items) => items.filter((item) => item.attachment !== attachment));
    setEditingImage(null);
  };

  const confirmEditing = (blob: Blob, image: EditingImage) => {
    const edited = editedImageFile(image.file, blob);
    const preview = URL.createObjectURL(edited);
    setMedia((current) =>
      current.map((item) => {
        if (item.attachment !== image.attachment) return item;
        URL.revokeObjectURL(item.preview);
        return {
          ...item,
          file: edited,
          preview,
          pipelineState: "PROCESSING",
          moderationStatus: "checking",
          moderationError: undefined,
        };
      }),
    );
    setEditingImage(null);
    uploadEdited(image.attachment, edited);
  };

  return { editingImage, cancelEditing, confirmEditing };
}
