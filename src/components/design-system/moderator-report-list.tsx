import { Fragment, useId, useState } from "react";
import type { ReactNode } from "react";

import { texts } from "@/texts";
import { ReportCard, ReportsSection } from "@rede-enois/design-system/domain";
import type { ModerationReportData, ModerationReportVote } from "@rede-enois/design-system/domain";
import { ListRowSkeletons } from "@rede-enois/design-system/patterns";
import { Button, EmptyState, Input, Label, Select } from "@rede-enois/design-system/ui";
import { Gavel } from "lucide-react";

/**
 * A fila de denúncias do painel, com o cartão do design system.
 *
 * O `ReportsSection` do DS resolve sozinho a fila simples: cabeçalho, filtros por motivo e
 * alvo, busca, contagem, estado vazio e cartões. O que ele não desenha é o motivo de bloqueio do
 * voto (`voteBlockedReason`, que vem em cada linha do back) e, para admin, a faixa de ações
 * administrativas (remover post, avisar, punir agora, remover página).
 *
 * Quando existe algum extra — admin, ou alguma linha com voto bloqueado — a fila usa esta vista:
 * mesmos textos e mesmos controles do pacote, mas com cada cartão sendo o `ReportCard` do DS e o
 * aviso/faixa embaixo dele. Aqui mora só o desenho; dados e mutações ficam no container.
 */
export function ModeratorReportList({
  reports,
  admin,
  loading,
  error,
  pending,
  onRetry,
  onVote,
  blockedFor,
  adminControlsFor,
  topicControlsFor,
}: {
  reports: ModerationReportData[];
  admin: boolean;
  loading: boolean;
  error: boolean;
  pending: boolean;
  onRetry: () => void;
  onVote: (reportId: string, vote: ModerationReportVote) => void;
  /** Motivo (já em texto) pelo qual o voto desta linha está bloqueado, ou `null`. */
  blockedFor: (reportId: string) => string | null;
  /** Ações administrativas desta linha; só é chamado quando `admin`. */
  adminControlsFor: (reportId: string) => ReactNode;
  /** Correção de assunto de post denunciado; vale para moderadores e admin. */
  topicControlsFor?: (reportId: string) => ReactNode;
}) {
  const hasExtras =
    admin ||
    reports.some(
      (report) =>
        blockedFor(report.reportId) !== null ||
        (Boolean(topicControlsFor) && report.targetType === "POST"),
    );

  if (!hasExtras) {
    return (
      <ReportsSection
        reports={reports}
        admin={false}
        loading={loading}
        error={error}
        pending={pending}
        onRetry={onRetry}
        onVote={onVote}
      />
    );
  }

  return (
    <ReportExtrasQueue
      reports={reports}
      admin={admin}
      loading={loading}
      error={error}
      pending={pending}
      onRetry={onRetry}
      onVote={onVote}
      blockedFor={blockedFor}
      adminControlsFor={adminControlsFor}
      topicControlsFor={topicControlsFor}
    />
  );
}

function ReportExtrasQueue({
  reports,
  admin,
  loading,
  error,
  pending,
  onRetry,
  onVote,
  blockedFor,
  adminControlsFor,
  topicControlsFor,
}: {
  reports: ModerationReportData[];
  admin: boolean;
  loading: boolean;
  error: boolean;
  pending: boolean;
  onRetry: () => void;
  onVote: (reportId: string, vote: ModerationReportVote) => void;
  blockedFor: (reportId: string) => string | null;
  adminControlsFor: (reportId: string) => ReactNode;
  topicControlsFor?: (reportId: string) => ReactNode;
}) {
  const id = useId();
  const [reason, setReason] = useState("");
  const [target, setTarget] = useState("");
  const [search, setSearch] = useState("");

  const query = search.trim().toLocaleLowerCase("pt-BR");
  const filtered = reports.filter(
    (report) =>
      (!reason || report.reason === reason) &&
      (!target || report.targetType === target) &&
      (!query ||
        [report.reportId, report.author, report.reporter, report.content, report.description].some(
          (value) => value?.toLocaleLowerCase("pt-BR").includes(query),
        )),
  );
  const reasons = [...new Set(reports.map((report) => report.reason))];
  const targets = [...new Set(reports.map((report) => report.targetType))];
  const hasFilters = !!(reason || target || search);
  const clearFilters = () => {
    setReason("");
    setTarget("");
    setSearch("");
  };

  return (
    <section
      className="min-w-0 space-y-4"
      aria-labelledby={`${id}-title`}
      aria-busy={loading || pending}
    >
      <header className="space-y-1">
        <h2 id={`${id}-title`} className="text-lg font-semibold text-text-strong">
          {texts.moderator.reports.title}
        </h2>

        <p className="text-sm text-text-subtle">{texts.moderator.reports.description}</p>
      </header>

      {loading ? (
        <div role="status" aria-label={texts.moderator.reports.loading}>
          <ListRowSkeletons />
        </div>
      ) : error ? (
        <div className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4">
          <p role="alert" className="text-sm text-text-strong">
            {texts.moderator.reports.loadError}
          </p>

          <Button type="button" variant="outline" onClick={onRetry} disabled={pending}>
            {texts.moderator.retry}
          </Button>
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-2xl border border-border-soft bg-surface-card">
          <EmptyState icon={Gavel} title={texts.moderator.reports.empty} />
        </div>
      ) : (
        <>
          <div className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4">
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor={`${id}-reason`}>{texts.moderator.reports.filterReason}</Label>

                <Select
                  id={`${id}-reason`}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                >
                  <option value="">{texts.moderator.reports.allReasons}</option>
                  {reasons.map((value) => (
                    <option key={value} value={value}>
                      {texts.moderator.reports.reasons[value] ?? value}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="min-w-0 space-y-2">
                <Label htmlFor={`${id}-target`}>{texts.moderator.reports.filterTarget}</Label>

                <Select
                  id={`${id}-target`}
                  value={target}
                  onChange={(event) => setTarget(event.target.value)}
                >
                  <option value="">{texts.moderator.reports.allTargets}</option>
                  {targets.map((value) => (
                    <option key={value} value={value}>
                      {texts.moderator.reports.targets[value] ?? value}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor={`${id}-search`}>{texts.moderator.reports.search}</Label>

              <Input
                id={`${id}-search`}
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={texts.moderator.reports.searchPlaceholder}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p role="status" className="text-sm text-text-subtle">
                {texts.moderator.reports.count(filtered.length, reports.length)}
              </p>
              {hasFilters ? (
                <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                  {texts.moderator.reports.clearFilters}
                </Button>
              ) : null}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4">
              <EmptyState
                icon={Gavel}
                title={texts.moderator.reports.noFiltered}
                description={texts.moderator.reports.noFilteredHint}
              />

              <Button type="button" variant="outline" onClick={clearFilters}>
                {texts.moderator.reports.clearFilters}
              </Button>
            </div>
          ) : (
            <ul className="space-y-4">
              {filtered.map((report) => {
                const blocked = blockedFor(report.reportId);
                const topicControls =
                  report.targetType === "POST" ? topicControlsFor?.(report.reportId) : undefined;
                return (
                  <Fragment key={report.reportId}>
                    <ReportCard
                      report={report}
                      admin={admin}
                      pending={pending || blocked !== null}
                      onVote={blocked ? () => undefined : onVote}
                    />
                    {blocked ? (
                      <li
                        role="status"
                        className="rounded-xl border border-border-soft bg-surface-card px-4 py-3 text-sm text-text-subtle"
                      >
                        {blocked}
                      </li>
                    ) : null}
                    {topicControls ? (
                      <li className="space-y-2 rounded-2xl border border-border-soft bg-surface-card p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-text-subtle">
                          {texts.moderator.reports.recategorizeTitle}
                        </p>

                        {topicControls}
                      </li>
                    ) : null}
                    {admin ? (
                      <li className="space-y-2 rounded-2xl border border-border-soft bg-surface-card p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-text-subtle">
                          {texts.moderator.reports.adminActions}
                        </p>

                        <div className="flex flex-wrap items-center gap-2">
                          {adminControlsFor(report.reportId)}
                        </div>
                      </li>
                    ) : null}
                  </Fragment>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
