import type { EditingImage } from "./editing-image";

export type ComposerImageEditorHostProps = {
  editingImage: EditingImage | null;
  onCancel: () => void;
  onConfirm: (blob: Blob, image: EditingImage) => void;
};
