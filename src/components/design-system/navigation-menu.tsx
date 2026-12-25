import { type ComponentType, type ReactNode, useState } from "react";

import { useRouterState } from "@tanstack/react-router";

import { texts } from "@/texts";
import type { AccountNavSectionProps } from "@/types/components/navigation/account-nav-section-props";
import type { NavigationMenuProps } from "@/types/components/navigation/navigation-menu-props";
import type { OwnProfileRowProps } from "@/types/components/navigation/own-profile-row-props";
import { cn } from "@rede-enois/design-system";
import {
  ContextSwitcher as ContextSwitcherView,
  type NavigationCommunityData,
  type NavigationItemData,
  UserAvatar,
} from "@rede-enois/design-system/domain";
import { AppLink, CommunityMark, Signal } from "@rede-enois/design-system/ui";
import { ChevronDown, Gavel, LifeBuoy, Settings2, Star, Wallet } from "lucide-react";

import { useCurrentUser } from "@/lib/current-user";

/*
 * The main menu view. The design system draws the individual pieces (rows, community marks,
 * signals, switcher); this file arranges them in the order a person reads: where I am (interface),
 * what is mine, the rooms of the interface, the doorway to everything else, my communities and the
 * account. Every list is always rendered — nothing is hidden behind a second menu.
 */

const ROW =
  "relative flex min-h-11 items-center gap-3.5 rounded-2xl px-3.5 text-[15px] font-semibold text-text-strong transition";
const COLLAPSED_ROW =
  "group-data-[collapsed=true]/navigation:justify-center group-data-[collapsed=true]/navigation:gap-0 group-data-[collapsed=true]/navigation:px-0";
const LABEL = "min-w-0 flex-1 truncate group-data-[collapsed=true]/navigation:sr-only";
const HEADING =
  "px-3.5 pb-1 pt-4 text-[13px] font-bold text-text-date group-data-[collapsed=true]/navigation:sr-only";

function NavRow({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavigationItemData;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <AppLink
      href={item.href}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-current={item.active ? "page" : undefined}
      className={cn(ROW, COLLAPSED_ROW, item.active ? "bg-primary-soft" : "hover:bg-surface-2")}
    >
      <span className="relative shrink-0">
        <Icon
          aria-hidden
          className={cn(
            "h-[21px] w-[21px] shrink-0 transition-colors",
            item.active ? "text-primary" : "text-text-subtle",
          )}
        />

        {collapsed && item.signal && (
          <Signal
            signal={item.signal.kind === "today" ? { kind: "new" } : item.signal}
            onIcon
            className="absolute -right-2 -top-2"
          />
        )}
      </span>

      <span className={LABEL}>{item.label}</span>

      {item.signal && !collapsed && <Signal signal={item.signal} />}
    </AppLink>
  );
}

function SectionHeading({ children }: { children: ReactNode }) {
  return <p className={HEADING}>{children}</p>;
}

function CommunityRow({
  community,
  favorite,
  collapsed,
  onNavigate,
}: {
  community: NavigationCommunityData;
  favorite: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <AppLink
      href={community.href}
      onClick={onNavigate}
      title={collapsed ? community.name : undefined}
      className={cn(ROW, COLLAPSED_ROW, "hover:bg-surface-2")}
    >
      <CommunityMark
        name={community.name}
        avatar={community.avatar}
        color={community.color}
        seed={community.id}
        size="xs"
      />

      <span className={LABEL}>{community.name}</span>

      {favorite && <Star aria-hidden className="h-3.5 w-3.5 shrink-0 text-primary" />}

      {!collapsed && community.hasNews && <Signal signal={{ kind: "new" }} />}
    </AppLink>
  );
}

function CommunityList({
  title,
  communities,
  favorite,
  collapsed,
  onNavigate,
}: {
  title: string;
  communities: NavigationCommunityData[];
  favorite: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(true);
  const toggleLabel = open
    ? texts.navigation.hideCommunityList(title)
    : texts.navigation.showCommunityList(title, communities.length);

  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center justify-between px-3.5 pb-1 pt-4">
        <p className={cn("text-[13px] font-bold text-text-date", collapsed && "sr-only")}>
          {title}
        </p>

        {!collapsed && (
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-label={toggleLabel}
            title={toggleLabel}
            className="inline-flex h-6 items-center gap-1 rounded-full px-1.5 text-xs font-medium text-text-subtle transition hover:bg-surface-2 hover:text-text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="tabular-nums">{communities.length}</span>

            <ChevronDown
              aria-hidden
              className={cn("h-3.5 w-3.5 transition-transform", !open && "-rotate-90")}
            />
          </button>
        )}
      </div>

      {(collapsed || open) &&
        communities.map((community) => (
          <CommunityRow
            key={community.id}
            community={community}
            favorite={favorite}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
        ))}
    </div>
  );
}

/**
 * The main menu: interface switcher on top, the entries of the active interface grouped by
 * section, the person's communities and the account block at the foot.
 */
export function NavigationMenu({
  collapsed,
  onNavigate,
  className,
  items,
  myCommunities,
  favoriteCommunities,
  switcher,
  footer,
}: NavigationMenuProps) {
  const you = items.filter((item) => (item.section ?? "you") === "you");
  const community = items.filter((item) => item.section === "community");
  const work = items.filter((item) => item.section === "work");
  const explore = items.filter((item) => item.section === "explore");

  return (
    <nav
      data-collapsed={collapsed}
      className={cn("group/navigation flex flex-col gap-0.5", className)}
    >
      {switcher && (
        <ContextSwitcherView
          value={switcher.value}
          onChange={switcher.onChange}
          collapsed={collapsed}
          professionalSetupHref={switcher.professionalSetupHref}
          onNavigate={onNavigate}
          className="mb-2"
        />
      )}

      {you.map((item) => (
        <NavRow key={item.href} item={item} collapsed={collapsed} onNavigate={onNavigate} />
      ))}

      {community.length > 0 && (
        <div className="flex flex-col gap-0.5">
          <SectionHeading>{texts.navigation.sections.community}</SectionHeading>

          {community.map((item) => (
            <NavRow key={item.href} item={item} collapsed={collapsed} onNavigate={onNavigate} />
          ))}
        </div>
      )}

      {work.length > 0 && (
        <div className="flex flex-col gap-0.5">
          <SectionHeading>{texts.navigation.sections.work}</SectionHeading>

          {work.map((item) => (
            <NavRow key={item.href} item={item} collapsed={collapsed} onNavigate={onNavigate} />
          ))}
        </div>
      )}

      {explore.length > 0 && (
        <div className="mt-3 flex flex-col gap-0.5">
          {explore.map((item) => (
            <NavRow key={item.href} item={item} collapsed={collapsed} onNavigate={onNavigate} />
          ))}
        </div>
      )}

      {favoriteCommunities.length > 0 && (
        <CommunityList
          title={texts.navigation.favoriteCommunities}
          communities={favoriteCommunities}
          favorite
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      )}

      {myCommunities.length > 0 && (
        <CommunityList
          title={texts.navigation.myCommunities}
          communities={myCommunities}
          favorite={false}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      )}

      {footer}
    </nav>
  );
}

function AccountRow({
  href,
  label,
  icon: Icon,
  collapsed,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <AppLink
      href={href}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(ROW, COLLAPSED_ROW, active ? "bg-primary-soft" : "hover:bg-surface-2")}
    >
      <Icon
        aria-hidden
        className={cn(
          "h-[21px] w-[21px] shrink-0 transition-colors",
          active ? "text-primary" : "text-text-subtle",
        )}
      />

      <span className={LABEL}>{label}</span>
    </AppLink>
  );
}

/**
 * "Onde eu estou": a linha do perfil próprio no bloco Conta, para que "meu perfil" seja um toque
 * no menu (antes eram Início → menu da conta → Ver meu perfil).
 */
export function OwnProfileRow({ profile, onNavigate }: OwnProfileRowProps) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const href = `/perfil/${profile.username}`;
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <AppLink
      href={href}
      onClick={onNavigate}
      title={texts.navigation.ownProfile}
      aria-current={active ? "page" : undefined}
      className={cn(ROW, COLLAPSED_ROW, active ? "bg-primary-soft" : "hover:bg-surface-2")}
    >
      <UserAvatar
        frame={profile.avatarFrame}
        src={profile.avatar}
        alt={profile.name}
        className="h-8 w-8 shrink-0"
      />

      <span className="min-w-0 flex-1 group-data-[collapsed=true]/navigation:sr-only">
        <span className="block truncate text-sm font-semibold">{profile.name}</span>

        {profile.username && (
          <span className="block truncate text-xs font-medium text-text-date">
            @{profile.username}
          </span>
        )}
      </span>
    </AppLink>
  );
}

/**
 * Bloco "Conta" do menu principal: perfil próprio, carteira, conta e segurança, painel de
 * moderador (só para quem modera) e ajuda. São os mesmos destinos do menu da conta; aqui ficam
 * a um toque, sem precisar abrir o avatar no canto.
 */
export function AccountNavSection({
  collapsed = false,
  hrefs,
  onNavigate,
}: AccountNavSectionProps) {
  const { data: profile } = useCurrentUser();
  return (
    <div className="flex flex-col gap-0.5">
      <SectionHeading>{texts.navigation.sections.account}</SectionHeading>

      {profile && <OwnProfileRow profile={profile} onNavigate={onNavigate} />}

      <AccountRow
        href={hrefs.wallet}
        label={texts.navigation.account.wallet}
        icon={Wallet}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />
      <AccountRow
        href={hrefs.account}
        label={texts.navigation.account.account}
        icon={Settings2}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />

      {hrefs.moderator && (
        <AccountRow
          href={hrefs.moderator}
          label={texts.navigation.account.moderation}
          icon={Gavel}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      )}

      <AccountRow
        href={hrefs.support}
        label={texts.navigation.account.support}
        icon={LifeBuoy}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />
    </div>
  );
}
