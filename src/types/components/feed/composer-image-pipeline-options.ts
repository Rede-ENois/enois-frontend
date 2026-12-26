import type { Dispatch, SetStateAction } from "react";

import type { UploadPhase } from "@/types/media-upload/upload-phase";
import type { UploadResult } from "@/types/media-upload/upload-result";
import type { MediaItem } from "@/types/routes/feed/media-item";

export type ComposerImagePipelineOptions = {
  media: MediaItem[];
  setMedia: Dispatch<SetStateAction<MediaItem[]>>;
  uploadFile: (
    file: File,
    purpose: string,
    attachment: string,
    onPhase?: (phase: UploadPhase) => void,
  ) => Promise<UploadResult>;
  onProhibited?: (error: unknown) => void;
  onFailure?: (error: unknown) => void;
};
