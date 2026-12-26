import type { ComposerImageEditorHostProps } from "@/types/components/feed/composer-image-editor-host-props";
import { ImageEditorDialog } from "@rede-enois/design-system-editor/patterns";

/** Monta o modal do editor para o anexo de imagem que está sendo editado no compositor. */
export function ComposerImageEditorHost({
  editingImage,
  onCancel,
  onConfirm,
}: ComposerImageEditorHostProps) {
  if (!editingImage) return null;
  return (
    <ImageEditorDialog
      open
      imageSrc={editingImage.preview}
      sourceMimeType={editingImage.file.type}
      fileName={editingImage.file.name}
      onOpenChange={() => {}}
      onCancel={onCancel}
      onConfirm={(blob) => onConfirm(blob, editingImage)}
    />
  );
}
