import type { AppearanceDialogProps } from "@/types/components/appearance/appearance-dialog-props";
import { AppearanceDialog as AppearanceDialogView } from "@rede-enois/design-system/domain";

import { useAppearancePanelState } from "./use-appearance-panel-state";

/**
 * Personalização do tema em diálogo. O estado vive em `useAppearancePanelState`, compartilhado
 * com a página única de "Aparência e personalização"; aqui só a moldura do diálogo.
 */
export function AppearanceDialog({ open, onOpenChange }: AppearanceDialogProps) {
  const { panel, clearPreview, reset } = useAppearancePanelState({
    onLeave: () => onOpenChange(false),
  });

  /** Fechar a galeria encerra qualquer prévia pendente. */
  const handleOpenChange = (next: boolean) => {
    if (!next) clearPreview();
    onOpenChange(next);
  };

  return (
    <AppearanceDialogView {...panel} open={open} onOpenChange={handleOpenChange} onReset={reset} />
  );
}
