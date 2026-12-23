import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { useAppShellStore } from "@/stores/app-shell.store";
import { texts } from "@/texts";
import type { Profile } from "@/types/application/profile/profile";
import type { InboxTab } from "@/types/routes/messages/inbox-tab";
import { ConversationListSkeletons, UserAvatar } from "@rede-enois/design-system/domain";
import {
  Button,
  ConfirmDialog,
  Input,
  Pill,
  PillRow,
  PullIndicator,
  useToast,
} from "@rede-enois/design-system/ui";
import { Search } from "lucide-react";

import { authApi, messagesApi, networkApi } from "@/lib/api";
import { conversationErrorMessage } from "@/lib/conversation-error";
import { useCurrentUser } from "@/lib/current-user";
import { isE2eReady } from "@/lib/e2e/key-manager";
import { useInterfaceContext, writeStoredContext } from "@/lib/interface-context";
import { litePageSize } from "@/lib/lite-mode";
import { useInboxPollInterval } from "@/lib/message-stream";
import { conversationMatchesQuery } from "@/lib/messages/conversation-search";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { profileQueries } from "@/lib/query-options/profiles";
import { requireAuth } from "@/lib/require-auth";
import { useLiteMode } from "@/lib/use-lite-mode";
import { cn } from "@/lib/utils";

import { AppContainer } from "@/components/app-container";
import { SaciSpot } from "@/components/events/saci-spot";
import { ConversationItem } from "@/components/messages/conversation-item";
import { ConversationThread } from "@/components/messages/conversation-thread";
import { E2eSetupBanner } from "@/components/messages/e2e-setup-banner";
import { NewGroupButton } from "@/components/messages/new-group-button";
import { NewGroupComposer } from "@/components/messages/new-group-composer";

export const Route = createFileRoute("/mensagens")({
  beforeLoad: requireAuth,
  // Permite abrir direto numa conversa (ex.: botao "Mensagem" do perfil passa o id).
  validateSearch: (search: Record<string, unknown>): { conversation?: string } => ({
    conversation: typeof search.conversation === "string" ? search.conversation : undefined,
  }),
  head: () => ({ meta: [{ title: texts.messages.seoTitle }] }),
  component: Mensagens,
});

const SOCIAL_TABS: InboxTab[] = ["all", "archived"];
const PROFESSIONAL_TABS: InboxTab[] = ["all", "jobs", "freelances", "services", "archived"];
const TAB_KIND: Partial<Record<InboxTab, string>> = {
  jobs: "JOB",
  freelances: "FREELANCE",
  services: "SERVICE",
};

/** Tamanho que o app sempre usou; em modo lite cada página vem maior (menos idas ao servidor). */
const CONVERSATIONS_PAGE_SIZE = 20;

function Mensagens() {
  const { conversation } = Route.useSearch();
  const lite = useLiteMode();
  const conversationsPollInterval = useInboxPollInterval(15_000, lite);
  const { data: currentUser } = useCurrentUser();
  const currentUserId = currentUser?.id ?? null;

  // Gate E2E: verifica se tem chave local antes de mostrar qualquer conversa.
  const [e2eReady, setE2eReady] = useState<boolean | null>(null);
  useEffect(() => {
    isE2eReady().then(setE2eReady);
  }, []);
  const { data: authMe } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => authApi.me(),
    enabled: e2eReady === false,
  });
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [buscaConversas, setBuscaConversas] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [showGroup, setShowGroup] = useState(false);
  // Cada interface tem a sua caixa: a social é de pessoas e grupos; a profissional separa
  // candidaturas, propostas de freela e contratações de serviço. O servidor filtra por contexto,
  // então a paginação e o contador já vêm só da caixa certa.
  const context = useInterfaceContext();
  const professional = context === "PROFESSIONAL";
  const inboxTabs = professional ? PROFESSIONAL_TABS : SOCIAL_TABS;
  const [inboxTab, setInboxTab] = useState<InboxTab>("all");
  // Cada caixa é um mundo: ao trocar de interface, a aba volta para "todas" e a busca não carry-over.
  useEffect(() => {
    setInboxTab("all");
    setBuscaConversas("");
  }, [context]);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Veio de um link/perfil com uma conversa: abre ela direto.
  useEffect(() => {
    if (conversation) setActiveId(conversation);
  }, [conversation]);

  // Paginado por cursor: a primeira pagina so traz as mais recentes — sem carregar as anteriores
  // (muitas vindas de vaga) as conversas/mensagens antigas ficavam inalcancaveis.
  const {
    data: conversationsData,
    fetchNextPage: fetchMoreConversations,
    hasNextPage: hasMoreConversations,
    isFetchingNextPage: isLoadingMoreConversations,
    isLoading: isLoadingConversations,
    isFetching: isFetchingConversations,
    refetch: refetchConversations,
  } = useInfiniteQuery({
    queryKey: ["conversations", inboxTab === "archived" ? "archived" : "inbox", context],
    queryFn: ({ pageParam }) =>
      inboxTab === "archived"
        ? messagesApi.archivedConversations(
            pageParam,
            litePageSize(CONVERSATIONS_PAGE_SIZE, lite),
            context,
          )
        : messagesApi.listConversations(
            pageParam,
            litePageSize(CONVERSATIONS_PAGE_SIZE, lite),
            context,
          ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchInterval: conversationsPollInterval,
  });

  // O servidor ordena por updatedAt; reforçamos no cliente pelo horário da última mensagem —
  // é isso que a pessoa enxerga na lista ("quem falou por último fica no topo").
  const conversations = [...(conversationsData?.pages.flatMap((page) => page.items) ?? [])].sort(
    (a, b) => (b.time ? Date.parse(b.time) : 0) - (a.time ? Date.parse(a.time) : 0),
  );
  // Arquivadas não separa por tipo: é a lista de quem foi apagado "para mim", e ali a pessoa quer
  // reencontrar o que sumiu, não filtrar. Com a busca de conversas ativa, o filtro de aba é
  // suspenso (a pessoa procura em toda a caixa atual, não só nesta aba).
  const nameOf = (id: string) =>
    queryClient.getQueryData<Profile>(profileQueries.byId(id).queryKey)?.name;
  const busca = buscaConversas.trim();
  const visibleConversations = conversations.filter(
    (c) =>
      (busca || inboxTab === "all" || inboxTab === "archived" || c.kind === TAB_KIND[inboxTab]) &&
      conversationMatchesQuery(c, busca, nameOf, currentUserId),
  );
  // A conversa aberta por link (notificação, perfil) pode não estar na primeira página nem nesta
  // caixa: ela é buscada direto, e a interface vai para a caixa a que a conversa pertence.
  const listed = activeId ? conversations.find((c) => c.id === activeId) : undefined;
  const { data: linkedConversation } = useQuery({
    queryKey: ["conversation", activeId],
    queryFn: () => messagesApi.getConversation(activeId!),
    enabled: Boolean(activeId) && !listed && !isLoadingConversations,
  });
  const activeConversation = listed ?? linkedConversation ?? null;
  // An open thread takes the whole phone screen: the dock steps aside (and comes back on leaving).
  const setConversationOpen = useAppShellStore((state) => state.setConversationOpen);
  const conversationOpen = activeConversation !== null;
  // useLayoutEffect: o dock precisa sumir ANTES do paint, senao ele cobre o input por um frame.
  useLayoutEffect(() => {
    setConversationOpen(conversationOpen);
    return () => setConversationOpen(false);
  }, [conversationOpen, setConversationOpen]);
  useEffect(() => {
    if (linkedConversation?.context && linkedConversation.context !== context) {
      writeStoredContext(linkedConversation.context);
    }
  }, [linkedConversation, context]);

  // Puxar para renovar no topo da lista de conversas, em toque. A lista rola dentro do <ul>
  // (nao na janela), entao o gate de topo e o scrollTop DELE e o gesto tem de comecar nele.
  // A renovacao e SO desta lista (refetch da caixa atual); nada de invalidar o resto do app.
  const listRef = useRef<HTMLUListElement>(null);
  const refreshInbox = useCallback(() => void refetchConversations(), [refetchConversations]);
  const pullToRefresh = usePullToRefresh(
    refreshInbox,
    isFetchingConversations && !isLoadingMoreConversations,
    listRef,
  );

  const { data: searchResults } = useQuery({
    queryKey: ["network", "users", searchQuery],
    queryFn: () => networkApi.list(searchQuery),
    enabled: searchQuery.length > 0,
  });

  const filteredUsers = (searchResults?.items ?? []).filter((u) => u.id !== currentUserId);

  // Trava sincrona de "abrir conversa": `isPending` chega ao botao so no proximo render, e um
  // segundo toque no mesmo tick criaria outra conversa com a mesma pessoa.
  const creatingRef = useRef(false);
  const createConversation = useMutation({
    mutationFn: (participantId: string) =>
      messagesApi.createConversation({ kind: "DIRECT", participantIds: [participantId] }),
    onSuccess: (conv) => {
      setActiveId(conv.id);
      closeNewConversation();
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
    onError: (err) => toast(conversationErrorMessage(err), "error"),
  });

  function closeNewConversation() {
    setShowGroup(false);
    setShowSearch(false);
    setSearchQuery("");
  }

  const restoreSelected = useMutation({
    mutationFn: () => messagesApi.unhideConversations(Array.from(selected)),
    onSuccess: () => {
      setSelected(new Set());
      setSelecting(false);
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      toast(texts.messages.restored);
    },
    onError: () => toast(texts.messages.restoreError, "error"),
  });

  const hideSelected = useMutation({
    mutationFn: () => messagesApi.hideConversations(Array.from(selected)),
    onSuccess: () => {
      setConfirmDelete(false);
      setSelecting(false);
      setSelected(new Set());
      toast(texts.messages.deleted);
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
    onError: () => toast(texts.communities.actionError, "error"),
  });

  const toggleSelected = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (e2eReady === false && authMe) {
    return (
      <AppContainer>
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 rounded-2xl border border-border-soft bg-surface-card p-8">
          <E2eSetupBanner
            hasPassword={authMe.hasPassword}
            onSetupComplete={() => setE2eReady(true)}
          />

          <p className="max-w-md text-center text-xs text-text-subtle">
            {texts.messages.e2eRequired}
          </p>
        </div>
      </AppContainer>
    );
  }

  return (
    <AppContainer>
      {/* `dvh` nos dois tamanhos: `100vh` no desktop é o valor que não encolhe quando a barra
          do navegador aparece no celular, e aí o compositor ficava escondido atrás do teclado. */}
      <div
        className={cn(
          "-my-4 grid h-[calc(100dvh-3.5rem)] grid-cols-1 overflow-hidden overscroll-none sm:-my-6 sm:h-[calc(100dvh-4rem)] md:my-0 md:h-[calc(100dvh-7rem)] md:grid-cols-[320px_minmax(0,1fr)] md:rounded-2xl md:border md:border-border-soft md:bg-surface-card md:shadow-card",
          // The flat dock (3.5rem + safe area) sits below the list. The height leaves room for it.
          !conversationOpen &&
            "h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] sm:h-[calc(100dvh-7.5rem-env(safe-area-inset-bottom))] md:h-[calc(100dvh-11rem-env(safe-area-inset-bottom))] lg:h-[calc(100dvh-7rem)]",
        )}
      >
        <div
          className={`relative flex min-h-0 flex-col border-r border-border ${activeConversation ? "hidden md:flex" : "flex"}`}
        >
          <div className="border-b border-border p-4">
            {/* A linha do título encolhe DENTRO do contêiner: sem `min-w-0` e com título e botões
                que não quebram, quando o conteúdo passa da largura ele estoura a borda em vez de
                caber (#1324). O título trunca; os botões descem para a linha de baixo. */}
            <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
              <h1 className="min-w-0 truncate text-lg font-semibold">{texts.messages.title}</h1>

              <div className="flex min-w-0 flex-wrap gap-2">
                {!selecting && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-full"
                    onClick={() => setSelecting(true)}
                  >
                    {texts.messages.selectMode}
                  </Button>
                )}

                {/* Nova conversa é DM social: na caixa profissional as conversas nascem dos
                    fluxos de trabalho (candidatura, proposta, contratação). */}
                {!professional && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-full"
                    onClick={() => setShowSearch(!showSearch)}
                  >
                    {showSearch ? texts.messages.back : texts.messages.new}
                  </Button>
                )}

                {!professional && !showSearch && (
                  <NewGroupButton
                    open={showGroup}
                    onClick={() => {
                      const abrir = !showGroup;
                      // `closeNewConversation` zera o grupo; por isso a decisão vem antes.
                      closeNewConversation();
                      setShowGroup(abrir);
                    }}
                  />
                )}

                <SaciSpot spot="mensagens" />
              </div>
            </div>
            {showGroup && !professional ? (
              <NewGroupComposer
                onCreated={(id) => {
                  setActiveId(id);
                  closeNewConversation();
                }}
              />
            ) : showSearch && !professional ? (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    aria-label={texts.messages.searchContacts}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={texts.messages.searchContacts}
                    className="h-9 rounded-full bg-muted pl-9"
                    autoFocus
                  />
                </div>
                {searchQuery && (
                  <div className="space-y-1">
                    {filteredUsers.length === 0 ? (
                      <p className="py-4 text-center text-sm text-muted-foreground">
                        {texts.messages.noContact}
                      </p>
                    ) : (
                      filteredUsers.map((u) => (
                        <button
                          key={u.id}
                          // Dois toques antes da resposta criam DUAS conversas com a mesma
                          // pessoa: o servidor so deduplica depois. `disabled` sozinho nao segura
                          // o segundo clique, porque o React ainda nao re-renderizou; a trava e um
                          // ref, que muda na hora do primeiro toque.
                          disabled={createConversation.isPending}
                          onClick={() => {
                            if (creatingRef.current) return;
                            creatingRef.current = true;
                            createConversation.mutate(u.id, {
                              onSettled: () => {
                                creatingRef.current = false;
                              },
                            });
                          }}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-muted"
                        >
                          <UserAvatar src={u.avatar} alt={u.name} className="h-10 w-10" />

                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{u.name}</p>

                            <p className="truncate text-xs text-muted-foreground">{u.headline}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label={texts.messages.searchConversations}
                  value={buscaConversas}
                  onChange={(e) => setBuscaConversas(e.target.value)}
                  placeholder={texts.messages.searchConversations}
                  className="h-9 rounded-full bg-muted pl-9"
                />
              </div>
            )}
          </div>

          {/* Uma faixa só, rolando para o lado: em `flex-wrap` as cinco abas da caixa
              profissional ocupavam duas linhas no celular ("Arquivadas" sozinha embaixo) e
              empurravam a primeira conversa para fora da tela. É o mesmo gesto dos filtros
              do feed e de /vagas, e nada fica escondido: a faixa rola até a última aba. */}
          <div className="border-b border-border px-3 pb-2 pt-2">
            <PillRow label={texts.messages.title} className="pb-0.5">
              {inboxTabs.map((tab) => (
                <Pill
                  key={tab}
                  size="sm"
                  active={inboxTab === tab}
                  onClick={() => setInboxTab(tab)}
                >
                  <>{texts.messages.tabs[tab]}</>
                </Pill>
              ))}
            </PillRow>
          </div>

          {selecting && (
            <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-2 px-3 py-2">
              <button
                type="button"
                className="text-xs font-normal text-primary hover:underline"
                onClick={() =>
                  setSelected(
                    selected.size === visibleConversations.length
                      ? new Set()
                      : new Set(visibleConversations.map((c) => c.id)),
                  )
                }
              >
                {selected.size === visibleConversations.length
                  ? texts.messages.clearSelection
                  : texts.messages.selectAll}
              </button>

              <div className="ml-auto flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full"
                  onClick={() => {
                    setSelecting(false);
                    setSelected(new Set());
                  }}
                >
                  {texts.messages.cancelSelection}
                </Button>

                {inboxTab === "archived" ? (
                  <Button
                    size="sm"
                    className="rounded-full"
                    disabled={selected.size === 0 || restoreSelected.isPending}
                    onClick={() => restoreSelected.mutate()}
                  >
                    {texts.messages.restoreSelected(selected.size)}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="destructive"
                    className="rounded-full"
                    disabled={selected.size === 0 || hideSelected.isPending}
                    onClick={() => setConfirmDelete(true)}
                  >
                    {texts.messages.deleteSelected(selected.size)}
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Indicador do gesto de puxar (DS): acompanha o dedo no topo da lista e fica
              girando enquanto a caixa renova. */}
          {(pullToRefresh.pulling || (isFetchingConversations && !isLoadingMoreConversations)) && (
            <PullIndicator
              pull={
                isFetchingConversations && !isLoadingMoreConversations
                  ? pullToRefresh.trigger
                  : pullToRefresh.pull
              }
              trigger={pullToRefresh.trigger}
            />
          )}

          <ul ref={listRef} className="flex-1 overflow-y-auto overscroll-contain">
            {isLoadingConversations ? (
              <li>
                <ConversationListSkeletons />
              </li>
            ) : visibleConversations.length === 0 ? (
              <li className="p-4 text-center text-sm text-muted-foreground">
                {busca
                  ? texts.messages.noConversationMatch
                  : inboxTab === "archived"
                    ? texts.messages.noArchived
                    : texts.messages.noConversations}
              </li>
            ) : (
              visibleConversations.map((c) => (
                <ConversationItem
                  key={c.id}
                  conversation={c}
                  isActive={c.id === (activeConversation?.id ?? "")}
                  selecting={selecting}
                  selected={selected.has(c.id)}
                  onToggle={() => toggleSelected(c.id)}
                  onSelect={() => {
                    if (selecting) {
                      toggleSelected(c.id);
                      return;
                    }
                    // A conversa aberta se marca como lida (useConversationOnScreen no filão).
                    setActiveId(c.id);
                  }}
                />
              ))
            )}

            {hasMoreConversations && (
              <li className="p-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full rounded-full text-xs"
                  disabled={isLoadingMoreConversations}
                  onClick={() => fetchMoreConversations()}
                >
                  {isLoadingMoreConversations
                    ? texts.messages.loadingOlder
                    : texts.messages.loadMoreConversations}
                </Button>
              </li>
            )}
          </ul>
        </div>

        <div
          className={`flex min-h-0 min-w-0 flex-col ${!activeConversation ? "hidden md:flex" : "flex"}`}
        >
          {!activeConversation ? (
            <div className="flex h-full items-center justify-center">
              <p className="text-sm text-muted-foreground">{texts.messages.selectConversation}</p>
            </div>
          ) : (
            <ConversationThread
              conversation={activeConversation}
              currentUserId={currentUserId}
              onBack={() => setActiveId(null)}
            />
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={texts.messages.deleteTitle}
        description={texts.messages.deleteDescription}
        confirmLabel={texts.messages.deleteConfirm}
        destructive
        pending={hideSelected.isPending}
        onConfirm={() => hideSelected.mutate()}
      />
    </AppContainer>
  );
}
