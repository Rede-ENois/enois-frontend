import { languageName } from "@/i18n/locale";
import { useI18n } from "@/i18n/use-i18n";
import type { PostTranslationControlProps } from "@/types/components/post/post-translation-control-props";
import { Button } from "@rede-enois/design-system/ui";
import { Languages } from "lucide-react";

import { ApiError } from "@/lib/api-client";

/** Botão "Traduzir" / "Ver original" e estado da tradução de um post, logo abaixo do conteúdo. */
export function PostTranslationControl({ translation }: PostTranslationControlProps) {
  const { locale, t } = useI18n();
  if (!translation.eligible) return null;

  const unavailable =
    translation.error instanceof ApiError && translation.error.code === "TRANSLATION_UNAVAILABLE";

  if (translation.showingTranslation) {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-subtle">
        <span>
          {t("postTranslation.translatedFrom", {
            language: translation.sourceLanguage
              ? languageName(locale, translation.sourceLanguage)
              : "",
          })}
        </span>

        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 rounded-full px-2.5 text-xs"
          onClick={(event) => {
            event.stopPropagation();
            translation.showOriginal();
          }}
        >
          {t("postTranslation.showOriginal")}
        </Button>
      </div>
    );
  }

  if (translation.isPending) {
    return (
      <div className="mt-2 text-xs text-text-subtle" role="status">
        {t("postTranslation.translating")}
      </div>
    );
  }

  if (translation.isError) {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-subtle">
        <span role="alert">
          {unavailable ? t("postTranslation.unavailable") : t("postTranslation.error")}
        </span>

        {!unavailable ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 rounded-full px-2.5 text-xs"
            onClick={(event) => {
              event.stopPropagation();
              translation.retry();
            }}
          >
            {t("postTranslation.retry")}
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mt-2 flex items-center">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-7 gap-1.5 rounded-full px-2.5 text-xs"
        onClick={(event) => {
          event.stopPropagation();
          translation.showTranslation();
        }}
      >
        <Languages className="h-3.5 w-3.5" aria-hidden />

        <>{t("postTranslation.translate")}</>
      </Button>
    </div>
  );
}
