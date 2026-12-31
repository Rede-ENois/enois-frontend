import { useQuery } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";

import { COMMUNITY_FAVORITES_KEY } from "@/constants/community-favorites";
import { navigationLabel } from "@/i18n/navigation";
import { useI18n } from "@/i18n/use-i18n";
import type { NavigationLinksProps } from "@/types/components/navigation/navigation-links-props";
import type { InterfaceContext, NavigationCommunityData } from "@rede-enois/design-system/domain";

import { communitiesApi } from "@/lib/api/communities";
import { corporateApi } from "@/lib/api/corporate";
import {
  destinationAfterSwitch,
  professionalReady,
  useInterfaceContext,
  writeStoredContext,
} from "@/lib/interface-context";
import { signalFor, useNavigationCounts } from "@/lib/navigation-signals";
import { communityQueries } from "@/lib/query-options/communities";
import { hasSessionFlag } from "@/lib/session";
import { useDisabledModules } from "@/lib/use-personalization";

import { useAccountNavHrefs } from "@/components/design-system/navigation-account";
import { AccountNavSection, NavigationMenu } from "@/components/design-system/navigation-menu";

import { navigationItemsFor } from "./navigation-items";

/**
 * Resolves the menu of the active interface (Social or Profissional), the active route, the signal
 * of what is new in each entry, the account's communities, the Social / Profissional switcher and
 * the account shortcuts.
 *
 * The menu reads top to bottom as: interface switcher, your entries, the rooms of the interface
 * (Comunidade or Trabalho), Explorar, your communities (Favoritas, Suas comunidades) and Conta
 * (own profile, wallet, settings, help, moderator panel). Every entry is on the rail or the phone
 * drawer — nothing lives only inside a second menu.
 */
export function NavigationLinks({
  collapsed = false,
  onNavigate,
  className,
}: NavigationLinksProps) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const context = useInterfaceContext();
  const social = context === "SOCIAL";
  // Módulos desativados nas preferências: a entrada some do menu (fonte única no backend).
  const disabledModules = useDisabledModules();
  const counts = useNavigationCounts();
  const accountHrefs = useAccountNavHrefs();
  const { locale } = useI18n();

  // Comunidades do usuário no menu: sem isso a pessoa só encontrava as suas indo em /comunidades
  // e procurando na lista.
  const { data: mine } = useQuery({
    ...communityQueries.mine(8),
    enabled: hasSessionFlag() && social,
    staleTime: 30_000,
  });
  const { data: favorites } = useQuery({
    queryKey: COMMUNITY_FAVORITES_KEY,
    queryFn: () => communitiesApi.favorites(),
    enabled: hasSessionFlag() && social,
    staleTime: 30_000,
  });
  // Same query the profile pages use: one request feeds the switcher and the professional pages.
  const { data: corporate, isSuccess } = useQuery({
    queryKey: ["business-profile"],
    queryFn: () => corporateApi.me(),
    enabled: hasSessionFlag(),
    staleTime: 120_000,
  });

  const toLink = (community: {
    id: string;
    name: string;
    avatar?: string | null;
    color?: string | null;
  }): NavigationCommunityData => ({
    avatar: community.avatar,
    color: community.color,
    id: community.id,
    name: community.name,
    href: `/comunidades/${community.id}`,
    hasNews: (counts.summary?.byCommunity?.[community.id] ?? 0) > 0,
  });

  const choose = (next: InterfaceContext) => {
    if (next === context) return;
    writeStoredContext(next);
    const destination = destinationAfterSwitch(pathname, next);
    // Switching while already on a shared page keeps the page; only a page of the other
    // interface sends the person to the destination's home.
    if (destination) void navigate({ to: destination });
    onNavigate?.();
  };

  return (
    <NavigationMenu
      collapsed={collapsed}
      onNavigate={onNavigate}
      className={className}
      items={navigationItemsFor(context)
        .filter((item) => !item.module || !disabledModules.has(item.module))
        .map((item) => ({
          href: item.to,
          label: navigationLabel(item.to, locale, item.label),
          icon: item.icon,
          active: pathname === item.to || pathname.startsWith(`${item.to}/`),
          section: item.section,
          signal: signalFor({ href: item.to, notifies: item.notifies }, counts),
        }))}
      myCommunities={social ? (mine?.items ?? []).map(toLink) : []}
      favoriteCommunities={social ? (favorites?.items ?? []).map(toLink) : []}
      switcher={{
        value: context,
        onChange: choose,
        professionalSetupHref: isSuccess && !professionalReady(corporate) ? "/profissional" : null,
      }}
      footer={
        <AccountNavSection collapsed={collapsed} hrefs={accountHrefs} onNavigate={onNavigate} />
      }
    />
  );
}
