import { useEffect } from "react";

import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { visiblePanelGroups } from "@/routes/-moderador/panel-groups";
import { panelTabFromSearch, parsePanelSearch } from "@/routes/-moderador/panel-tab-search";
import { texts } from "@/texts";
import type { ModeratorTabId } from "@/types/routes/moderador/moderator-tab-id";
import type { PanelTabSearch } from "@/types/routes/moderador/panel-tab-search";

import { moderationApi } from "@/lib/api";
import { requireAuth } from "@/lib/require-auth";

import { AppContainer } from "@/components/app-container";
import { BrowserNodesSection } from "@/components/design-system/browser-nodes-section";
import {
  ModeratorAdminDocsRow,
  ModeratorBackLink,
  ModeratorErrorView,
  ModeratorLoadingView,
  ModeratorPanelHeader,
  ModeratorWorkspaceView,
} from "@/components/design-system/moderator-panel-view";
import { AppealsSection } from "@/components/moderation/appeals-section";
import { ApplicationSection } from "@/components/moderation/application-section";
import { ApplicationsSection } from "@/components/moderation/applications-section";
import { ContributionsSection } from "@/components/moderation/contributions-section";
import { ContributorsSection } from "@/components/moderation/contributors-section";
import { DisputesSection } from "@/components/moderation/disputes-section";
import { EconomySection } from "@/components/moderation/economy-section";
import { EmailLogSection } from "@/components/moderation/email-log-section";
import { GamesReviewSection } from "@/components/moderation/games-review-section";
import { IdentityReleaseSection } from "@/components/moderation/identity-release-section";
import { MonitoringSection } from "@/components/moderation/monitoring-section";
import { NetworkNodesSection } from "@/components/moderation/network-nodes-section";
import { NotesSection } from "@/components/moderation/notes-section";
import { NoticesSection } from "@/components/moderation/notices-section";
import { PanicModeSection } from "@/components/moderation/panic-mode-section";
import { ProjectsReviewSection } from "@/components/moderation/projects-review-section";
import { PullRequestsSection } from "@/components/moderation/pull-requests-section";
import { ReleaseNotesSection } from "@/components/moderation/release-notes-section";
import { ModeratorReportsSection } from "@/components/moderation/reports-section";
import { SanctionSection } from "@/components/moderation/sanction-section";
import { SuggestionsSection } from "@/components/moderation/suggestions-section";
import { SupportTicketsSection } from "@/components/moderation/support-tickets-section";
import { SuspiciousPostsSection } from "@/components/moderation/suspicious-posts-section";
import { SuspiciousUsersSection } from "@/components/moderation/suspicious-users-section";

export const Route = createFileRoute("/moderador")({
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): PanelTabSearch => parsePanelSearch(search),
  head: () => ({ meta: [{ title: texts.moderator.seoTitle }] }),
  component: Moderador,
});

/**
 * Painel de moderador.
 *
 * - Sem papel: mostra a credibilidade e, se elegível (>= 200), o formulário de candidatura.
 * - Moderador aprovado: as filas do painel, navegadas pelo `ModeratorWorkspace` do design system
 *   (grupos por área, seletor no celular, busca) com a aba ativa na URL (`?tab=`).
 * - Admin: o mesmo, mais o grupo de administração (candidaturas, documentos legais, moderação de
 *   moderadores, etc.).
 *
 * Quem decide o papel é o backend; esta tela só reflete `/moderation/me`.
 */
function Moderador() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const {
    data: me,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["moderator", "me"],
    queryFn: () => moderationApi.me(),
    retry: false,
  });

  const activeTab = me ? panelTabFromSearch(search, me.admin) : "reports";

  useEffect(() => {
    if (me && search.tab && search.tab !== activeTab) {
      void navigate({ search: search.ticket ? { ticket: search.ticket } : {}, replace: true });
    }
  }, [me, search.tab, search.ticket, activeTab, navigate]);

  if (isLoading) {
    return (
      <AppContainer>
        <div className="mx-auto w-full max-w-5xl">
          <ModeratorLoadingView />
        </div>
      </AppContainer>
    );
  }

  if (error || !me) {
    return (
      <AppContainer>
        <div className="mx-auto w-full max-w-5xl">
          <ModeratorErrorView onRetry={() => void refetch()} />
        </div>
      </AppContainer>
    );
  }

  const canModerate = me.moderator || me.admin;
  const groups = visiblePanelGroups(me.admin).map(({ group, tabs }) => ({
    id: group.id,
    label: group.label,
    tabs: tabs.map((tab) => ({ id: tab.id, label: tab.label })),
  }));
  const openTab = (tab: string) => {
    const next = tab as ModeratorTabId;
    void navigate({ search: next === "reports" ? {} : { tab: next }, replace: true });
  };

  return (
    <AppContainer>
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <ModeratorBackLink />
        <ModeratorPanelHeader admin={me.admin} moderator={me.moderator} />

        {me.admin && <PanicModeSection />}

        {canModerate ? (
          <ModeratorWorkspaceView groups={groups} activeTab={activeTab} onTabChange={openTab}>
            {activeTab === "reports" && <ModeratorReportsSection admin={me.admin} />}
            {activeTab === "games" && <GamesReviewSection />}
            {activeTab === "projects" && <ProjectsReviewSection />}
            {activeTab === "support" && (
              <SupportTicketsSection
                mode="active"
                focusTicketId={search.ticket}
                onClearFocus={() => void navigate({ search: { tab: "support" }, replace: true })}
              />
            )}
            {activeTab === "suggestions" && <SuggestionsSection />}
            {activeTab === "issues" && <SupportTicketsSection lockedCategory="BUG" mode="active" />}
            {activeTab === "history" && <SupportTicketsSection mode="history" />}
            {activeTab === "appeals" && <AppealsSection />}
            {me.admin && activeTab === "disputes" && <DisputesSection />}
            {me.admin && activeTab === "economy" && <EconomySection />}
            {me.admin && activeTab === "applications" && <ApplicationsSection />}
            {activeTab === "users" && <SanctionSection me={me} />}
            {activeTab === "suspicious" && <SuspiciousUsersSection />}
            {activeTab === "suspiciousPosts" && <SuspiciousPostsSection />}
            {activeTab === "emails" && <EmailLogSection />}
            {activeTab === "monitoring" && <MonitoringSection />}
            {me.admin && activeTab === "contributors" && <ContributorsSection />}
            {me.admin && activeTab === "githubContributions" && <ContributionsSection />}
            {activeTab === "pulls" && <PullRequestsSection />}
            {activeTab === "notes" && <NotesSection />}
            {me.admin && activeTab === "notices" && <NoticesSection />}
            {me.admin && activeTab === "releaseNotes" && <ReleaseNotesSection />}
            {me.admin && activeTab === "identityRelease" && <IdentityReleaseSection />}
            {me.admin && activeTab === "network" && <NetworkNodesSection />}
            {me.admin && activeTab === "browsers" && <BrowserNodesSection />}
            {me.admin && <ModeratorAdminDocsRow />}
          </ModeratorWorkspaceView>
        ) : (
          <ApplicationSection me={me} />
        )}
      </div>
    </AppContainer>
  );
}
