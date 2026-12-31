import type { usePostTranslation } from "@/lib/translations/use-post-translation";

export type PostTranslationControlProps = {
  translation: ReturnType<typeof usePostTranslation>;
};
