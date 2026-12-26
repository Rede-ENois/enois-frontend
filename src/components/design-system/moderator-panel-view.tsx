import { texts } from "@/texts";
import type { ModeratorApplicationViewProps } from "@/types/components/moderation/moderator-application-view-props";
import type { ModeratorPanelHeaderProps } from "@/types/components/moderation/moderator-panel-header-props";
import type { ModeratorWorkspaceViewProps } from "@/types/components/moderation/moderator-workspace-view-props";
import { ModeratorWorkspace } from "@rede-enois/design-system/domain";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  LoadingState,
  PageBackLink,
  PageHeader,
  Textarea,
} from "@rede-enois/design-system/ui";
import { ArrowLeft, Shield, ShieldAlert, ShieldCheck } from "lucide-react";

import { ModeratorAdminDocsLink } from "./moderator-admin-docs-link";

/**
 * A moldura do painel de moderação: caminho de volta, cabeçalho com o papel de quem olha e a
 * navegação do design system (grupos no desktop, seletor rotulado no celular e busca).
 *
 * Mora aqui e não na rota porque desenha markup e a regra `no-front-markup` proíbe isso na rota.
 */
export function ModeratorBackLink() {
  return (
    <PageBackLink href="/feed" icon={ArrowLeft}>
      {texts.moderator.back}
    </PageBackLink>
  );
}

export function ModeratorLoadingView() {
  return <LoadingState />;
}

/** Falha ao ler `/moderation/me`: o aviso e o caminho de tentar de novo. */
export function ModeratorErrorView({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="rounded-2xl border border-border-soft bg-surface-card">
      <EmptyState icon={ShieldAlert} title={texts.moderator.error}>
        <Button type="button" variant="outline" className="rounded-full" onClick={onRetry}>
          {texts.moderator.retry}
        </Button>
      </EmptyState>
    </div>
  );
}

/** Cabeçalho do painel: título, descrição, papel de quem olha e o resumo da fila do dia. */
export function ModeratorPanelHeader({
  admin,
  moderator,
  pendingLabel,
}: ModeratorPanelHeaderProps) {
  return (
    <PageHeader
      icon={admin ? ShieldCheck : moderator ? Shield : ShieldAlert}
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span>{texts.moderator.title}</span>
          {admin ? <Badge>{texts.moderator.adminBadge}</Badge> : null}
          {!admin && moderator ? (
            <Badge variant="secondary">{texts.moderator.moderatorBadge}</Badge>
          ) : null}
        </span>
      }
      description={texts.moderator.description}
    >
      {pendingLabel ? <p className="mt-2 text-sm text-text-subtle">{pendingLabel}</p> : null}
    </PageHeader>
  );
}

/** A navegação do design system com os grupos que o painel resolveu para esta pessoa. */
export function ModeratorWorkspaceView({
  groups,
  activeTab,
  onTabChange,
  children,
}: ModeratorWorkspaceViewProps) {
  return (
    <ModeratorWorkspace groups={groups} activeTab={activeTab} onTabChange={onTabChange}>
      {children}
    </ModeratorWorkspace>
  );
}

/** O atalho de documentos legais que fica junto das áreas de administração. */
export function ModeratorAdminDocsRow() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ModeratorAdminDocsLink />
    </div>
  );
}

/** A vista da candidatura: credibilidade, estado da candidatura e o formulário quando cabe. */
export function ModeratorApplicationView({
  me,
  application,
  pending,
  rejected,
  revoked,
  showForm,
  motivation,
  experience,
  availability,
  applying,
  onMotivation,
  onExperience,
  onAvailability,
  onSubmit,
}: ModeratorApplicationViewProps) {
  return (
    <section className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4 sm:p-5">
      <h2 className="text-base font-medium">{texts.moderator.eligibility.title}</h2>

      <p className="text-sm text-muted-foreground">
        {texts.moderator.eligibility.description(me.minReputation)}
      </p>

      <p className="text-sm font-medium text-text-strong">
        {texts.moderator.eligibility.reputation(me.reputation, me.minReputation)}
      </p>

      {!me.eligible && (
        <p className="rounded-xl bg-surface-2 px-3 py-2 text-sm text-text-subtle">
          {texts.moderator.eligibility.low(me.minReputation)}
        </p>
      )}

      {pending && (
        <div className="rounded-xl border border-primary/30 bg-primary-soft px-4 py-3">
          <p className="text-sm font-medium text-primary-text">
            {texts.moderator.eligibility.pendingTitle}
          </p>

          <p className="mt-1 text-sm text-text-subtle">{texts.moderator.eligibility.pendingBody}</p>
          {application?.reviewNote && (
            <p className="mt-2 text-xs text-text-subtle">{application.reviewNote}</p>
          )}
        </div>
      )}

      {(rejected || revoked) && (
        <div className="rounded-xl border border-border-soft bg-surface-2 px-4 py-3">
          <p className="text-sm font-medium text-text-strong">
            {rejected
              ? texts.moderator.eligibility.rejectedTitle
              : texts.moderator.eligibility.revokedTitle}
          </p>
          {application?.reviewNote && (
            <p className="mt-1 text-sm text-text-subtle">{application.reviewNote}</p>
          )}
        </div>
      )}

      {showForm && (
        <form
          className="space-y-3 pt-1"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <label className="block space-y-1">
            <span className="text-sm font-medium text-text-strong">
              {texts.moderator.eligibility.motivation}
            </span>

            <Textarea
              aria-label={texts.moderator.eligibility.motivationPlaceholder}
              value={motivation}
              onChange={(event) => onMotivation(event.target.value)}
              maxLength={2000}
              rows={4}
              placeholder={texts.moderator.eligibility.motivationPlaceholder}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-sm font-medium text-text-strong">
              {texts.moderator.eligibility.experience}
            </span>

            <Textarea
              aria-label={texts.moderator.eligibility.experiencePlaceholder}
              value={experience}
              onChange={(event) => onExperience(event.target.value)}
              maxLength={2000}
              rows={3}
              placeholder={texts.moderator.eligibility.experiencePlaceholder}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-sm font-medium text-text-strong">
              {texts.moderator.eligibility.availability}
            </span>

            <Input
              aria-label={texts.moderator.eligibility.availabilityPlaceholder}
              value={availability}
              onChange={(event) => onAvailability(event.target.value)}
              maxLength={500}
              placeholder={texts.moderator.eligibility.availabilityPlaceholder}
            />
          </label>

          <Button
            type="submit"
            className="rounded-full"
            disabled={applying || motivation.trim().length < 20}
          >
            {applying ? texts.common.sending : texts.moderator.eligibility.apply}
          </Button>
        </form>
      )}
    </section>
  );
}

/** Um cartão de aviso simples do painel (ex.: votação de punição ainda bloqueada). */
export function SanctionSectionView({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <section className="space-y-2 rounded-2xl border border-border-soft bg-surface-card p-4 sm:p-5">
      <h2 className="text-base font-medium">{title}</h2>

      <p className="text-sm text-muted-foreground">{description}</p>
    </section>
  );
}
