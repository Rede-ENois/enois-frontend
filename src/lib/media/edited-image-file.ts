const PNG_TYPE = "image/png";

/** Nome e MIME coerentes com o blob final exportado pelo editor (PNG preserva transparência). */
export function editedImageFile(original: File, blob: Blob): File {
  const type = blob.type || "image/jpeg";
  const extension = type === PNG_TYPE ? "png" : "jpg";
  const base = original.name.replace(/\.[^.]+$/, "").trim() || "imagem";
  return new File([blob], `${base}-editada.${extension}`, {
    type,
    lastModified: Date.now(),
  });
}

export function editedPreviewName(file: File): string {
  return file.name;
}
