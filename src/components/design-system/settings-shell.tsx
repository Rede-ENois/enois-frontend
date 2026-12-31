import { type ReactNode, useId } from "react";

import { Link, useRouterState } from "@tanstack/react-router";

import { useI18n } from "@/i18n/use-i18n";
import type { MessageKey } from "@/types/i18n/message-key";
import { Switch } from "@rede-enois/design-system/ui";
import {
  ArrowLeft,
  Bell,
  ChevronRight,
  Compass,
  EyeOff,
  HeartPulse,
  LayoutGrid,
  type LucideIcon,
  Network,
  Palette,
  UserCog,
  UserRound,
} from "lucide-react";

import { cn } from "@/lib/utils";

export const SETTINGS_SECTIONS: readonly {
  key:
    | "overview"
    | "appearance"
    | "profile"
    | "experience"
    | "wellbeing"
    | "notifications"
    | "privacy"
    | "cooperative"
    | "account";
  to: string;
  icon: LucideIcon;
  exact?: boolean;
}[] = [
  { key: "overview", to: "/configuracoes", icon: LayoutGrid, exact: true },
  { key: "appearance", to: "/configuracoes/aparencia", icon: Palette },
  { key: "profile", to: "/configuracoes/perfil", icon: UserRound },
  { key: "experience", to: "/configuracoes/experiencia", icon: Compass },
  { key: "wellbeing", to: "/configuracoes/bem-estar", icon: HeartPulse },
  { key: "notifications", to: "/configuracoes/notificacoes", icon: Bell },
  { key: "privacy", to: "/configuracoes/privacidade", icon: EyeOff },
  { key: "cooperative", to: "/configuracoes/rede-cooperativa", icon: Network },
  { key: "account", to: "/configuracoes/conta", icon: UserCog },
];

const NAV_KEYS: Record<(typeof SETTINGS_SECTIONS)[number]["key"], MessageKey> = {
  overview: "settings.nav.overview",
  appearance: "settings.nav.appearance",
  profile: "settings.nav.profile",
  experience: "settings.nav.experience",
  wellbeing: "settings.nav.wellbeing",
  notifications: "settings.nav.notifications",
  privacy: "settings.nav.privacy",
  cooperative: "settings.nav.cooperative",
  account: "settings.nav.account",
};

function isActivePath(pathname: string, to: string, exact?: boolean): boolean {
  if (exact) return pathname === to || pathname === `${to}/`;
  return pathname === to || pathname.startsWith(`${to}/`);
}

/**
 * Casca da central de configurações: no desktop a navegação lateral fica sempre à vista; no
 * celular cada página é independente e volta para a visão geral pelo link do cabeçalho. Usa o
 * pathname atual só para marcar a seção ativa — a URL é a fonte da verdade da navegação.
 */
export function SettingsLayout({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { t } = useI18n();

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
      <aside className="hidden lg:sticky lg:top-6 lg:block lg:w-60 lg:shrink-0">
        <nav
          aria-label={t("settings.navLabel")}
          className="surface-card rounded-2xl border border-border-soft p-3"
        >
          <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-widest text-text-subtle">
            {t("settings.title")}
          </p>

          <ul className="space-y-1">
            {SETTINGS_SECTIONS.map(({ key, to, icon: Icon, exact }) => {
              const active = isActivePath(pathname, to, exact);
              return (
                <li key={key}>
                  <Link
                    to={to}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "bg-primary-soft text-text-strong"
                        : "text-text-subtle hover:bg-surface-2 hover:text-text-strong",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active ? "text-primary" : "text-text-subtle",
                      )}
                      aria-hidden
                    />

                    <span className="min-w-0 break-words">{t(NAV_KEYS[key])}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Cabeçalho de uma página de configuração: ícone, título, descrição e o voltar do celular. */
export function SettingsPageHeader({
  icon: Icon,
  title,
  description,
  back = true,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  back?: boolean;
}) {
  const { t } = useI18n();
  return (
    <header className="mb-6 space-y-2.5">
      {back ? (
        <Link
          to="/configuracoes"
          className="inline-flex items-center gap-1.5 text-sm text-text-subtle transition hover:text-text-strong lg:hidden"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />

          <>{t("settings.back")}</>
        </Link>
      ) : null}

      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
          <Icon className="h-5 w-5" aria-hidden />
        </span>

        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold tracking-tight text-text-strong">
            {title}
          </h1>

          <p className="mt-1 max-w-2xl break-words text-sm leading-relaxed text-text-subtle">
            {description}
          </p>
        </div>
      </div>
    </header>
  );
}

/** Grupo de configurações com título e descrição próprios, para não empilhar tudo num card só. */
export function SettingsSection({
  icon: Icon,
  title,
  description,
  level = 2,
  children,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  /** Nível do título: 2 para grupos da página, 3 para subgrupos dentro de um grupo. */
  level?: 2 | 3;
  children: ReactNode;
}) {
  const id = useId();
  const Heading = level === 3 ? "h3" : "h2";
  return (
    <section className="min-w-0 space-y-3" aria-labelledby={`${id}-title`}>
      <div className="flex items-start gap-2.5">
        {Icon ? <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden /> : null}

        <div className="min-w-0">
          <Heading
            id={`${id}-title`}
            className={cn(
              "break-words font-semibold text-text-strong",
              level === 3 ? "text-sm" : "text-base",
            )}
          >
            {title}
          </Heading>

          {description ? (
            <p className="mt-0.5 max-w-2xl break-words text-sm leading-relaxed text-text-subtle">
              {description}
            </p>
          ) : null}
        </div>
      </div>

      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** Card padrão da central: uma superfície por grupo, sem bordas decorativas extras. */
export function SettingsCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "surface-card min-w-0 overflow-hidden rounded-2xl border border-border-soft",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Lista de linhas dentro de um card, separadas por uma linha discreta. */
export function SettingsList({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border-soft">{children}</div>;
}

const ROW_CLASS =
  "flex min-h-14 w-full min-w-0 items-center gap-3.5 px-4 py-3 text-left text-sm text-text-strong transition hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

/** Linha que navega para outra página (configurações ou páginas ligadas à conta). */
export function SettingsLinkRow({
  icon: Icon,
  title,
  hint,
  to,
}: {
  icon: LucideIcon;
  title: string;
  hint?: string;
  to: string;
}) {
  return (
    <Link to={to} className={ROW_CLASS}>
      <Icon className="h-4 w-4 shrink-0 text-text-subtle" aria-hidden />

      <span className="min-w-0 flex-1">
        <span className="block break-words font-semibold">{title}</span>

        {hint ? (
          <span className="mt-0.5 block break-words text-xs font-normal leading-relaxed text-text-subtle">
            {hint}
          </span>
        ) : null}
      </span>

      <ChevronRight className="h-4 w-4 shrink-0 text-text-subtle" aria-hidden />
    </Link>
  );
}

/** Linha que executa uma ação (abre diálogo, confirma algo) em vez de navegar. */
export function SettingsActionRow({
  icon: Icon,
  title,
  hint,
  onClick,
  destructive = false,
}: {
  icon: LucideIcon;
  title: string;
  hint?: string;
  onClick: () => void;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(ROW_CLASS, destructive && "text-destructive")}
    >
      <Icon
        className={cn("h-4 w-4 shrink-0", destructive ? "text-destructive" : "text-text-subtle")}
        aria-hidden
      />

      <span className="min-w-0 flex-1">
        <span className="block break-words font-semibold">{title}</span>

        {hint ? (
          <span className="mt-0.5 block break-words text-xs font-normal leading-relaxed text-text-subtle">
            {hint}
          </span>
        ) : null}
      </span>
    </button>
  );
}

/** Linha com interruptor: rótulo, explicação, estado atual e o controle correspondente. */
export function SettingsToggleRow({
  title,
  hint,
  detail,
  checked,
  onCheckedChange,
  disabled = false,
}: {
  title: string;
  hint?: string;
  detail?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p
          id={`${id}-label`}
          className={cn(
            "break-words text-sm font-medium",
            disabled ? "text-text-subtle" : "text-text-strong",
          )}
        >
          {title}
        </p>

        {hint ? (
          <p
            id={`${id}-hint`}
            className="mt-0.5 break-words text-xs leading-relaxed text-text-subtle"
          >
            {hint}
          </p>
        ) : null}

        {detail ? <div className="mt-1.5">{detail}</div> : null}
      </div>

      <Switch
        checked={checked}
        disabled={disabled}
        aria-labelledby={`${id}-label`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onCheckedChange={onCheckedChange}
      />
    </div>
  );
}
