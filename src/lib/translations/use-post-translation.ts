import { useState } from "react";

import { useQuery } from "@tanstack/react-query";

import { normalizeAppLocale } from "@/i18n/locale";
import { useI18n } from "@/i18n/use-i18n";
import type { PostView } from "@/types/application/feed/post-view";

import { feedApi } from "@/lib/api";
import { usePersonalization } from "@/lib/use-personalization";

/**
 * Tradução sob demanda de um post.
 *
 * O cliente decide QUANDO traduzir (botão "Traduzir" ou a preferência de tradução automática da
 * conta) e o backend fala com o LibreTranslate interno; o navegador nunca chama um motor externo.
 * Só posts com idioma detectado e diferente do idioma da interface oferecem tradução. O texto
 * traduzido substitui apenas `content`/`articleBody` no cartão — o original fica guardado para o
 * "Ver original" e nada é gravado por cima do post.
 */
export function usePostTranslation(post: PostView) {
  const { locale } = useI18n();
  const { data: personalization } = usePersonalization();
  const [choice, setChoice] = useState<"auto" | "translated" | "original">("auto");

  const sourceLanguage = normalizeAppLocale(post.language);
  const eligible = sourceLanguage !== null && sourceLanguage !== locale;
  const auto = personalization?.autoTranslatePosts === true;
  const wantsTranslation = eligible && (choice === "translated" || (choice === "auto" && auto));

  const query = useQuery({
    // A edição muda `editedAt` e invalida a tradução presa no cache; o hash do conteúdo segue
    // sendo a fonte de verdade no backend.
    queryKey: ["post-translation", post.id, locale, post.editedAt ?? ""],
    queryFn: () => feedApi.translatePost(post.id, locale),
    enabled: wantsTranslation,
    retry: false,
    staleTime: 5 * 60_000,
  });

  const translation = query.data && query.data.targetLanguage === locale ? query.data : null;
  const showingTranslation = wantsTranslation && translation !== null;

  return {
    eligible,
    sourceLanguage,
    auto,
    translation,
    showingTranslation,
    isPending: wantsTranslation && query.isPending,
    isError: wantsTranslation && query.isError,
    error: query.error,
    showTranslation: () => setChoice("translated"),
    showOriginal: () => setChoice("original"),
    retry: () => {
      setChoice("translated");
      void query.refetch();
    },
  };
}
