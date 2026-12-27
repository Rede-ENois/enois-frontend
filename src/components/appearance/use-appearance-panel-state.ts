import { useCallback, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { usePreferencesStore } from "@/stores/preferences.store";
import { texts } from "@/texts";
import type { AppearanceFileStatus } from "@rede-enois/design-system/domain";
import type { AppearancePanelProps } from "@rede-enois/design-system/domain";
import { useToast } from "@rede-enois/design-system/ui";

import { marketplaceApi, themesApi } from "@/lib/api";
import { registerGalleryCollection } from "@/lib/theme/gallery-collections";
import { resolveThemeCollection } from "@/lib/theme/resolve-theme-collection";
import { syncThemeCollection } from "@/lib/theme/sync-theme-collection";
import { THEME_FILE_EXTENSION, buildThemeFile, parseThemeFile } from "@/lib/theme/theme-file";
import { useIsAuthenticated } from "@/lib/use-auth";

/**
 * Estado do tema do app, usado pela página única de "Aparência e personalização": liga a store
 * persistida, as compras da loja, a prévia e o arquivo `.enois-theme`.
 *
 * As mudanças valem na hora — a tela é o próprio preview, com uma amostra do app ao lado e um
 * aviso de contraste que avisa quando a combinação fica difícil de ler. Não há "salvar" porque
 * não há o que desfazer depois: é preferência.
 *
 * Só o que vale NESTE aparelho (ou como preferência da conta). O que acompanha o perfil —
 * estilo do nome, tag de contribuinte e itens — mora em "Aparência do perfil" (#1356).
 */
export function useAppearancePanelState({
  onLeave,
}: {
  /** Chamado quando a pessoa sai daqui para a loja (o diálogo fecha; a página navega). */
  onLeave?: () => void;
} = {}) {
  const theme = usePreferencesStore((state) => state.theme);
  const setTheme = usePreferencesStore((state) => state.setTheme);
  const settings = usePreferencesStore((state) => state.themeSettings);
  const setThemeSettings = usePreferencesStore((state) => state.setThemeSettings);
  const resetThemeSettings = usePreferencesStore((state) => state.resetThemeSettings);
  const themeCollection = usePreferencesStore((state) => state.themeCollection);
  const setThemeCollection = usePreferencesStore((state) => state.setThemeCollection);
  const previewThemeCollection = usePreferencesStore((state) => state.previewThemeCollection);
  const setPreviewThemeCollection = usePreferencesStore((state) => state.setPreviewThemeCollection);
  const widgetBackground = usePreferencesStore((state) => state.widgetBackground);
  const setWidgetBackground = usePreferencesStore((state) => state.setWidgetBackground);
  const pageBackground = usePreferencesStore((state) => state.pageBackground);
  const setPageBackground = usePreferencesStore((state) => state.setPageBackground);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [fileStatus, setFileStatus] = useState<AppearanceFileStatus | null>(null);

  // Temas comprados na loja: o conteúdo é aberto pelo backend (só o comprador), registrado na
  // coleção local e aplicado como qualquer tema da galeria.
  const authenticated = useIsAuthenticated();
  const { toast } = useToast();
  const { data: purchases } = useQuery({
    queryKey: ["marketplace", "purchases", "themes"],
    queryFn: () => marketplaceApi.purchases(),
    enabled: authenticated,
    retry: false,
  });

  const applyPurchasedTheme = useMutation({
    mutationFn: (itemId: string) => themesApi.get(itemId),
    onSuccess: (purchased) => {
      const collection = registerGalleryCollection({
        id: purchased.id,
        name: purchased.name,
        description: "",
        packageJson: purchased.packageJson,
        modeDefault: purchased.modeDefault,
      });
      setThemeCollection(collection.id);
      toast(texts.appearance.purchasedThemeApplied, "success");
    },
    onError: () => toast(texts.appearance.purchasedThemeError, "error"),
  });

  const purchasedThemes = [
    ...new Map(
      (purchases ?? [])
        .filter(
          (purchase) =>
            purchase.itemKind === "THEME" && purchase.itemId && purchase.state !== "REFUNDED",
        )
        .map((purchase) => [purchase.itemId as string, purchase]),
    ).values(),
  ].map((purchase) => ({ itemId: purchase.itemId as string, title: purchase.title ?? null }));

  const activeCollection = resolveThemeCollection(themeCollection);

  /**
   * Experimentar: aplica o tema na tela sem gravá-lo.
   *
   * A prévia mora num campo transitório da store (não vai para o armazenamento local
   * nem para a conta), então fechar a galeria devolve o tema aplicado — ninguém
   * "aplica" um tema por engano só por ter passado o olho nele.
   */
  const handleCollectionPreview = (collectionId: string | null) => {
    setPreviewThemeCollection(collectionId);
  };

  const handleCollectionSelect = (collectionId: string | null) => {
    setPreviewThemeCollection(null);
    setThemeCollection(collectionId);
    // O cache da conta acompanha a escolha na hora: sem isto, um refetch traria o
    // valor antigo do servidor e desfaria a troca em tela.
    queryClient.setQueryData(["me", "theme"], { theme: collectionId });
    void syncThemeCollection(collectionId);
  };

  /** Sair da galeria (fechar o diálogo, trocar de página) encerra qualquer prévia pendente. */
  const clearPreview = useCallback(
    () => setPreviewThemeCollection(null),
    [setPreviewThemeCollection],
  );

  /**
   * Exportar: o tema atual vira um arquivo `.enois-theme`.
   *
   * Vai tudo o que a pessoa vê — a coleção (por referência), as cores livres e os dois fundos
   * livres. O que NÃO vai é o que não é do tema: o modo claro/escuro fica de fora de propósito,
   * porque o arquivo é o mesmo nos dois.
   */
  const handleExport = () => {
    const text = buildThemeFile({
      collection: themeCollection,
      settings,
      name: activeCollection?.name ?? null,
      widget: widgetBackground,
      page: pageBackground,
    });
    const objectUrl = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = `${activeCollection?.id ?? "tema"}${THEME_FILE_EXTENSION}`;
    anchor.click();
    URL.revokeObjectURL(objectUrl);
    setFileStatus(null);
  };

  /** Importar: aplica o arquivo inteiro (ou explica por que não deu) — nada pela metade. */
  const handleImport = async (file: File) => {
    const result = parseThemeFile(await file.text());
    if (!result.ok) {
      setFileStatus({ kind: "error", reason: result.reason });
      return;
    }
    setThemeSettings(result.file.settings);
    setThemeCollection(result.file.collection);
    setWidgetBackground(result.file.widget ?? null);
    setPageBackground(result.file.page ?? null);
    // Mesmo cuidado da grade de temas: o cache da conta acompanha na hora.
    queryClient.setQueryData(["me", "theme"], { theme: result.file.collection });
    void syncThemeCollection(result.file.collection);
    setFileStatus({ kind: "ok" });
  };

  /** A venda usa a mesma personalização ativa, e a tela do marketplace já é dona dela. */
  const handleSell = () => {
    clearPreview();
    onLeave?.();
    void navigate({ to: "/carteira", search: { tab: "loja" } });
  };

  /** Volta tudo ao padrão da marca: sem coleção, sem cores livres e sem fundos escolhidos. */
  const handleReset = () => {
    resetThemeSettings();
    queryClient.setQueryData(["me", "theme"], { theme: null });
    void syncThemeCollection(null);
  };

  const panel: AppearancePanelProps = {
    mode: theme,
    onModeChange: setTheme,
    settings,
    onSettingsChange: setThemeSettings,
    collectionId: themeCollection,
    activeCollection,
    previewCollectionId: previewThemeCollection,
    onCollectionPreview: handleCollectionPreview,
    onCollectionSelect: handleCollectionSelect,
    purchasedThemes: authenticated
      ? {
          themes: purchasedThemes,
          applyingItemId: applyPurchasedTheme.isPending ? applyPurchasedTheme.variables : null,
          onApply: (itemId) => applyPurchasedTheme.mutate(itemId),
        }
      : undefined,
    widgetBackground,
    onWidgetBackgroundChange: setWidgetBackground,
    pageBackground,
    onPageBackgroundChange: setPageBackground,
    onExport: handleExport,
    onImport: (file) => void handleImport(file),
    fileStatus,
    onSell: handleSell,
  };

  return { panel, clearPreview, reset: handleReset };
}
