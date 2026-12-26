import type { ReactNode } from "react";

import type { ModeratorWorkspaceGroup } from "@rede-enois/design-system/domain";

export type ModeratorWorkspaceViewProps = {
  groups: ModeratorWorkspaceGroup[];
  activeTab: string;
  onTabChange: (tab: string) => void;
  children: ReactNode;
};
