import type { ComponentType } from "react";

import type { NotificationModule } from "@/types/application/notification/notification-module";
import type { InterfaceContext, NavigationSection } from "@rede-enois/design-system/domain";

/** Uma entrada do menu principal (rail do desktop e drawer do celular). */
export type NavigationEntry = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  module: string | null;
  context: InterfaceContext | null;
  section: NavigationSection;
  notifies?: NotificationModule;
};
