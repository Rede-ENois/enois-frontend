import type { ProfileNameFont } from "@/types/application/cosmetics/profile-name-font";
import type { ProfileNameTheme } from "@/types/application/cosmetics/profile-name-theme";

import type { LookTabMessages } from "./profile-look-dialog-messages";

/** O dono do perfil para a "Aparência do perfil": nome/preview, contribuinte e rótulos. */
export type ProfileLookOwner = {
  name?: string;
  nameFont?: ProfileNameFont;
  nameColor?: string | null;
  nameTheme?: ProfileNameTheme;
  contributor?: boolean;
  contributorTagColor?: string | null;
  messages?: LookTabMessages;
};
