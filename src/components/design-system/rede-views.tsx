import { useState } from "react";

import { texts } from "@/texts";
import type { PersonCardProps } from "@/types/routes/network/person-card-props";
import type { RedeConnectionsProps } from "@/types/routes/network/rede-connections-props";
import type { RedeLayoutProps } from "@/types/routes/network/rede-layout-props";
import type { RedeStatsProps } from "@/types/routes/network/rede-stats-props";
import type { RedeSuggestionsProps } from "@/types/routes/network/rede-suggestions-props";
import type { StatProps } from "@/types/routes/network/stat-props";
import { StyledName, UserAvatar } from "@rede-enois/design-system/domain";
import { Button, EmptyState, LoadingState, SearchField } from "@rede-enois/design-system/ui";
import { Send, UserMinus, UserPlus, Users } from "lucide-react";

import { filterConnections } from "@/lib/network/connection-search";

import { ProfilePeek } from "@/components/profile/profile-peek";

/** Conexões na primeira leva; o resto chega pelo "Carregar mais conexões". */
const CONNECTIONS_PAGE = 24;

/**
 * As views da rede. Vivem aqui, e não em src/components/network, porque o design system não pode
 * ser importado para dentro dele mesmo: este arquivo desenha as telas e a rota só liga as buscas,
 * os eventos e os textos.
 */
export function RedeLayout({ children }: RedeLayoutProps) {
  return <div className="space-y-6">{children}</div>;
}

export function RedeStats({ connections, pendingRequests }: RedeStatsProps) {
  return (
    <div className="mt-5 grid grid-cols-2 gap-3">
      <Stat label={texts.network.stats.connections} value={String(connections)} />
      <Stat
        label={texts.network.stats.requests}
        value={String(pendingRequests)}
        highlight={pendingRequests > 0}
      />
    </div>
  );
}

export function RedeSuggestionsSection({
  suggestions,
  loading,
  inviteStates,
  onInvite,
}: RedeSuggestionsProps) {
  return (
    <section aria-labelledby="network-suggestions-title">
      <div className="mb-3">
        <h2 id="network-suggestions-title" className="text-lg font-semibold">
          {texts.network.suggestionsTitle}
        </h2>

        <p className="text-sm text-muted-foreground">{texts.network.suggestionsDescription}</p>
      </div>

      {loading ? (
        <LoadingState />
      ) : suggestions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{texts.network.suggestionsEmpty}</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {suggestions.map((user) => {
            const state = inviteStates[user.id];
            return (
              <PersonCard
                key={user.id}
                user={user}
                note={user.mutualConnections ? texts.network.mutual(user.mutualConnections) : null}
              >
                {state === "failed" && (
                  <p role="alert" className="mb-2 text-xs text-destructive">
                    {texts.network.connectFailed}
                  </p>
                )}

                <Button
                  className="w-full gap-1.5 rounded-full"
                  variant={state === "sent" ? "outline" : "default"}
                  disabled={state === "sending" || state === "sent"}
                  onClick={() => onInvite(user.id)}
                >
                  {state === "sent" ? (
                    <Send className="h-4 w-4" />
                  ) : (
                    <UserPlus className="h-4 w-4" />
                  )}

                  <>{state === "sent" ? texts.network.requested : texts.network.connect}</>
                </Button>
              </PersonCard>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function RedeConnectionsSection({ connections, onRemove }: RedeConnectionsProps) {
  const [query, setQuery] = useState("");
  // A página só vale para o termo em que foi pedida: digitar volta à primeira leva sem efeito.
  const [page, setPage] = useState({ query: "", count: CONNECTIONS_PAGE });
  const term = query.trim();
  const filtered = filterConnections(connections, term);
  const shown = page.query === query ? page.count : CONNECTIONS_PAGE;
  const visible = filtered.slice(0, shown);
  const searching = term.length > 0;

  return (
    <section aria-labelledby="network-connections-title">
      <h2 id="network-connections-title" className="mb-3 text-lg font-semibold">
        {texts.network.connectionsTitle(connections.length)}
      </h2>

      {connections.length === 0 ? (
        <p className="text-sm text-muted-foreground">{texts.network.connectionsEmpty}</p>
      ) : (
        <>
          <div className="max-w-sm">
            <SearchField
              id="rede-busca-conexoes"
              value={query}
              onChange={setQuery}
              placeholder={texts.network.searchPlaceholder}
            />
          </div>

          {searching && filtered.length > 0 && (
            <p role="status" className="mt-2 text-xs text-muted-foreground">
              {texts.network.searchCount(filtered.length)}
            </p>
          )}

          {filtered.length === 0 ? (
            <EmptyState
              icon={Users}
              title={texts.network.searchEmptyTitle}
              description={texts.network.searchEmptyDescription}
            />
          ) : (
            <>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visible.map((user) => (
                  <PersonCard key={user.id} user={user}>
                    <Button
                      variant="outline"
                      className="w-full gap-1.5 rounded-full text-muted-foreground"
                      onClick={() => onRemove(user)}
                    >
                      <UserMinus className="h-4 w-4" />

                      <>{texts.network.remove}</>
                    </Button>
                  </PersonCard>
                ))}
              </div>

              {filtered.length > shown && (
                <div className="mt-4 flex flex-col items-center gap-2">
                  <p className="text-xs text-muted-foreground">
                    {texts.network.showing(shown, filtered.length)}
                  </p>

                  <Button
                    variant="outline"
                    className="rounded-full"
                    onClick={() => setPage({ query, count: shown + CONNECTIONS_PAGE })}
                  >
                    {texts.network.loadMore}
                  </Button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}

function PersonCard({ user, note, children }: PersonCardProps) {
  return (
    <article className="surface-card min-w-0 overflow-hidden text-center">
      <div className="h-16" style={{ background: "var(--gradient-soft)" }} />

      <div className="-mt-10 min-w-0 px-5 pb-5">
        <ProfilePeek username={user.username} name={user.name} className="mx-auto block">
          <UserAvatar
            src={user.avatar}
            frame={user.avatarFrame}
            alt={user.name}
            className="mx-auto h-20 w-20 ring-4 ring-card"
          />
        </ProfilePeek>

        <ProfilePeek
          username={user.username}
          name={user.name}
          className="mx-auto mt-3 block max-w-full break-words text-center font-semibold hover:underline"
        >
          <StyledName name={user.name} style={user.nameStyle} />
        </ProfilePeek>

        <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-xs text-muted-foreground">
          {user.headline}
        </p>

        {/* The line is kept even empty, so the buttons of a row of cards line up. */}
        <p className="mt-2 min-h-4 text-xs text-primary">{note}</p>

        <div className="mt-4">{children}</div>
      </div>
    </article>
  );
}

function Stat({ label, value, highlight }: StatProps) {
  return (
    <div
      className={`rounded-xl border p-4 ${highlight ? "border-primary/30 bg-primary-soft" : "border-border bg-muted/40"}`}
    >
      <p className={`text-2xl font-semibold ${highlight ? "text-primary" : ""}`}>{value}</p>

      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
