import type { ComponentPropsWithoutRef, ReactNode } from "react";

import type { MenuSwitcher } from "@/types/components/navigation/menu-switcher";
import type { NavigationCommunityData, NavigationItemData } from "@rede-enois/design-system/domain";

export type NavigationMenuProps = Pick<ComponentPropsWithoutRef<"nav">, "className"> & {
  collapsed: boolean;
  onNavigate?: () => void;
  items: NavigationItemData[];
  myCommunities: NavigationCommunityData[];
  favoriteCommunities: NavigationCommunityData[];
  switcher?: MenuSwitcher;
  footer?: ReactNode;
};
