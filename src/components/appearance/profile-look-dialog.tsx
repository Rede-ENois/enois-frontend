import type { ProfileLookDialogProps } from "@/types/components/appearance/profile-look-dialog-props";
import { ProfileLookDialog as ProfileLookDialogView } from "@rede-enois/design-system/domain";

import { useProfileLookPanelState } from "./use-profile-look-panel-state";

/**
 * Aparência da vitrine em diálogo (o mesmo conteúdo do painel usado pela página única de
 * "Aparência e personalização"): o estado e o "Salvar" vivem em `useProfileLookPanelState`.
 */
export function ProfileLookDialog({
  open,
  onOpenChange,
  value,
  onPreview,
  profile,
}: ProfileLookDialogProps) {
  /** Sair daqui para a loja é o mesmo que fechar (senão a vitrine experimentada fica vestida). */
  const leave = (next: boolean) => {
    if (!next) onPreview(null);
    onOpenChange(next);
  };

  const { panel } = useProfileLookPanelState({
    open,
    value,
    onPreview,
    onLeave: () => leave(false),
    profile,
    onSaved: () => onOpenChange(false),
  });

  return <ProfileLookDialogView {...panel} open={open} onOpenChange={leave} />;
}
