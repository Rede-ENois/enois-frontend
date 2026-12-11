import type { ProfileNameFont } from "@/types/application/cosmetics/profile-name-font";
import type { ProfileNameTheme } from "@/types/application/cosmetics/profile-name-theme";
import type { ProfileAppearance } from "@/types/application/profile/profile-appearance";

import type { LookTabMessages } from "./profile-look-dialog-messages";

export type ProfileLookDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: ProfileAppearance;
  onPreview: (next: ProfileAppearance | null) => void;
  /** O dono do perfil: nome para a prévia do estilo, tag de contribuinte e rótulos. */
  profile: {
    name?: string;
    nameFont?: ProfileNameFont;
    nameColor?: string | null;
    nameTheme?: ProfileNameTheme;
    /** Só quem tem contribuição verificada vê a opção da tag. */
    contributor?: boolean;
    contributorTagColor?: string | null;
    /** Títulos dos separadores Identidade/Itens; sem isso vale o idioma do design system. */
    messages?: LookTabMessages;
  };
};
