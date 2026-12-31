import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";
import type { NetworkUser } from "@/types/application/network/network-user";
import type { NetworkRequestOutcome } from "@/types/lib/network/network-request-outcome";
import type {
  NetworkRedeInviteState,
  NetworkRequest,
  RedeProfileRenderer,
} from "@rede-enois/design-system/domain";
import {
  NetworkRequests,
  RedeConnectionsSection,
  RedeLayout,
  RedeStats,
  RedeSuggestionsSection,
} from "@rede-enois/design-system/domain";
import { ConfirmDialog, PageHeader } from "@rede-enois/design-system/ui";

import { networkApi } from "@/lib/api";
import { liteInterval } from "@/lib/lite-mode";
import { networkRequests } from "@/lib/network/network-requests";
import { networkQueries } from "@/lib/query-options/network";
import { requireAuth } from "@/lib/require-auth";
import { useLiteMode } from "@/lib/use-lite-mode";

import { AppContainer } from "@/components/app-container";
import { MyNetworkNodesSection } from "@/components/network/my-network-nodes-section";
import { NetworkJoinSection } from "@/components/network/network-join-section";
import { ProfilePeek } from "@/components/profile/profile-peek";

/** Avatar e nome do card da rede abrem o mini perfil do app por cima da view do design system. */
const renderProfile: RedeProfileRenderer = (user, content, part) => (
  <ProfilePeek username={user.username} name={user.name} layout={part}>
    {content}
  </ProfilePeek>
);

/** Suggestion cards on the page: two rows on desktop. */
const SUGGESTIONS = 6;

export const Route = createFileRoute("/rede")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: texts.network.seoTitle }] }),
  component: Rede,
});

function Rede() {
  const queryClient = useQueryClient();
  // Per suggestion card: the invitation on its way, sent, or failed.
  const [invites, setInvites] = useState<Record<string, NetworkRedeInviteState>>({});
  const [removing, setRemoving] = useState<NetworkUser | null>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  // The outcome of each answered invitation, by the other person's id. The row keeps it after the
  // refetch drops the request, so the list never jumps under the cursor.
  const [outcomes, setOutcomes] = useState<Record<string, NetworkRequestOutcome>>({});
  const lite = useLiteMode();

  const { data: usersData } = useQuery({
    queryKey: ["network", "users"],
    queryFn: () => networkApi.list(),
  });
  const { data: summary } = useQuery({
    queryKey: ["network", "summary"],
    queryFn: () => networkApi.summary(),
  });
  const requestsQuery = useQuery({
    ...networkQueries.requests(50),
    refetchInterval: liteInterval(30_000, lite),
  });

  const connections = usersData?.items ?? [];
  const suggestionsQuery = useQuery({
    queryKey: ["network", "suggestions", { limit: SUGGESTIONS }],
    queryFn: () => networkApi.suggestions(SUGGESTIONS),
  });
  const suggestions = suggestionsQuery.data ?? [];
  const requests = networkRequests(requestsQuery.data?.items ?? [], outcomes);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: networkQueries.all });

  /**
   * Answers one row: progress, then its outcome or a failure, then a fresh list. A plain call and
   * not a shared `useMutation`: `mutate` callbacks only fire for the latest call, so answering two
   * invitations in a row left the first one spinning.
   */
  const respond = async (
    userId: string,
    call: (id: string) => Promise<unknown>,
    busy: NetworkRequest["status"],
    done: NetworkRequest["status"],
  ) => {
    const index = requests.findIndex((item) => item.userId === userId);
    if (index < 0) return;
    const row = requests[index];
    const mark = (status: NetworkRequest["status"]) =>
      setOutcomes((current) => ({ ...current, [userId]: { row: { ...row, status }, index } }));
    mark(busy);
    try {
      await call(userId);
      mark(done);
      void invalidate();
    } catch {
      mark("failed");
    }
  };

  /** One call per card, like the invitations: a shared mutation only reports its latest call. */
  const invite = async (userId: string) => {
    setInvites((current) => ({ ...current, [userId]: "sending" }));
    try {
      await networkApi.connect(userId);
      setInvites((current) => ({ ...current, [userId]: "sent" }));
      // The invitation shows up in the "Enviados" tab; the card keeps "Convite enviado".
      void queryClient.invalidateQueries({ queryKey: networkQueries.requests(50).queryKey });
    } catch {
      setInvites((current) => ({ ...current, [userId]: "failed" }));
    }
  };
  const remove = useMutation({
    mutationFn: (id: string) => networkApi.remove(id),
    onSuccess: () => {
      setRemoving(null);
      return invalidate();
    },
  });

  return (
    <AppContainer>
      <RedeLayout>
        <PageHeader title={texts.network.title} description={texts.network.description}>
          <RedeStats
            connections={summary?.connections ?? 0}
            pendingRequests={summary?.pendingRequests ?? 0}
          />
        </PageHeader>

        <NetworkRequests
          requests={requests}
          loading={requestsQuery.isPending}
          error={requestsQuery.isError}
          onRetry={() => requestsQuery.refetch()}
          onAccept={(userId) => respond(userId, networkApi.accept, "accepting", "accepted")}
          onDecline={(userId) => respond(userId, networkApi.remove, "declining", "declined")}
          onCancel={(userId) => respond(userId, networkApi.remove, "cancelling", "cancelled")}
        />
        <RedeSuggestionsSection
          suggestions={suggestions}
          loading={suggestionsQuery.isPending}
          inviteStates={invites}
          onInvite={(userId) => void invite(userId)}
          renderProfile={renderProfile}
        />
        <MyNetworkNodesSection onJoin={() => setJoinOpen(true)} />
        <NetworkJoinSection open={joinOpen} onOpenChange={setJoinOpen} />
        <RedeConnectionsSection
          connections={connections}
          onRemove={(user) =>
            setRemoving(connections.find((connection) => connection.id === user.id) ?? null)
          }
          renderProfile={renderProfile}
        />
        <ConfirmDialog
          open={removing != null}
          onOpenChange={(next) => {
            if (!next) setRemoving(null);
          }}
          title={texts.network.removeTitle(removing?.name ?? "")}
          description={texts.network.removeDescription}
          confirmLabel={texts.network.remove}
          cancelLabel={texts.network.keep}
          destructive
          pending={remove.isPending}
          onConfirm={() => {
            if (removing) remove.mutate(removing.id);
          }}
        />
      </RedeLayout>
    </AppContainer>
  );
}
