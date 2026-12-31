import { useEffect, useMemo, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";

import type { OfferForm } from "@/types/application/services/offer-form";
import type { ServiceContract } from "@/types/application/services/service-contract";
import type { ServiceListing } from "@/types/application/services/service-listing";
import type { ServiceRequest } from "@/types/application/services/service-request";
import { StyledName, UserAvatar } from "@rede-enois/design-system/domain";
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  LoadingState,
  PageHeader,
  Textarea,
  useToast,
} from "@rede-enois/design-system/ui";
import {
  Briefcase,
  Handshake,
  MessageCircle,
  Pencil,
  Search,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";

// (import duplicado removido no merge)

import { messagesApi, servicesApi } from "@/lib/api";
import { resolveCdnUrl } from "@/lib/api/media";
import { conversationErrorMessage } from "@/lib/conversation-error";
import { formatBrlCents, formatFaisca, parseFaiscaInput } from "@/lib/faisca";
import { requireAuth } from "@/lib/require-auth";
import { useIsAuthenticated } from "@/lib/use-auth";

import { AppContainer } from "@/components/app-container";
import { LabeledField } from "@/components/design-system/labeled-field";

export const Route = createFileRoute("/servicos")({
  head: () => ({ meta: [{ title: "Serviços · Énóis" }] }),
  component: Servicos,
});

/**
 * Serviços freelance (Fase 5): profissionais OFERTECem (modelo Fiverr) e pessoas/
 * empresas PEDem (orçamento em faixa). Tudo pago em faíscas com escrow — o contrato
 * de escopo (entregáveis) existe antes de qualquer faísca mover.
 */
function Servicos() {
  const authenticated = useIsAuthenticated();
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(term.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [term]);
  const catalog = useQuery({
    queryKey: ["services", "catalog", search, category],
    queryFn: () =>
      servicesApi.catalog({
        q: search || undefined,
        category: category || undefined,
      }),
  });
  const categories = useMemo(() => {
    const all = [...(catalog.data?.ofertas ?? []), ...(catalog.data?.pedidos ?? [])];
    return [...new Set(all.map((item) => item.category).filter(Boolean))].slice(0, 12);
  }, [catalog.data]);
  const mine = useQuery({
    queryKey: ["services", "mine"],
    queryFn: () => servicesApi.mine(),
    enabled: authenticated,
  });
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"ofertas" | "pedidos">("ofertas");

  return (
    <AppContainer>
      <div className="mx-auto w-full max-w-4xl">
        <div className="mb-4">
          <PageHeader
            icon={Briefcase}
            title="Serviços"
            description="Trabalho entre pessoas, pago em faíscas ou em reais. Em faíscas, o valor fica retido até você aceitar a entrega (recusa devolve tudo) e a plataforma retém 10% na liberação. Em reais, o pagamento é combinado direto com o prestador e o Énóis não cobra taxa. A taxa de 10% incide só em compras; transferências de faíscas entre perfis são isentas."
            actions={
              authenticated && (
                <>
                  <Link
                    to="/meus-servicos"
                    className="inline-flex h-9 items-center rounded-full border border-border-soft px-3 text-sm font-medium transition hover:bg-muted"
                  >
                    Gerenciar serviços
                  </Link>

                  <NewOfferButton />
                  <NewRequestButton />
                </>
              )
            }
          />
        </div>

        <div className="mb-4 flex gap-2">
          <button
            type="button"
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${tab === "ofertas" ? "bg-primary text-primary-foreground" : "bg-surface-2 text-text-subtle"}`}
            onClick={() => setTab("ofertas")}
          >
            Ofertas
          </button>

          <button
            type="button"
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${tab === "pedidos" ? "bg-primary text-primary-foreground" : "bg-surface-2 text-text-subtle"}`}
            onClick={() => setTab("pedidos")}
          >
            Pedidos abertos
          </button>
        </div>

        <div className="mb-4 space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-subtle" />
            <Input
              aria-label="Buscar serviço, pedido ou entregável"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Buscar serviço, pedido ou entregável"
              className="pl-9"
            />
          </div>

          {categories.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCategory(null)}
                className={
                  category === null
                    ? "rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
                    : "rounded-full border border-border-soft px-3 py-1 text-xs font-medium text-text-subtle"
                }
              >
                Todas
              </button>
              {categories.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setCategory(category === value ? null : value)}
                  className={
                    category === value
                      ? "rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
                      : "rounded-full border border-border-soft px-3 py-1 text-xs font-medium text-text-subtle"
                  }
                >
                  {value}
                </button>
              ))}
            </div>
          )}
        </div>

        {mine.data && (
          <MyOffers
            ofertas={mine.data.ofertas}
            onEdited={() => queryClient.invalidateQueries({ queryKey: ["services"] })}
          />
        )}

        {mine.data && (
          <MyContracts
            contracts={mine.data.contratosComoComprador}
            sellerContracts={mine.data.contratosComoVendedor}
          />
        )}

        {catalog.isLoading ? (
          <LoadingState label="Carregando serviços…" />
        ) : catalog.isError ? (
          <EmptyState title="Não foi possível carregar agora." />
        ) : tab === "ofertas" ? (
          (catalog.data?.ofertas?.length ?? 0) === 0 ? (
            <EmptyState title="Nenhuma oferta publicada ainda." />
          ) : (
            <ul className="grid min-w-0 gap-3 sm:grid-cols-2">
              {catalog.data!.ofertas.map((l) => (
                <OfferCard key={l.id} listing={l} />
              ))}
            </ul>
          )
        ) : (catalog.data?.pedidos?.length ?? 0) === 0 ? (
          <EmptyState title="Nenhum pedido aberto ainda." />
        ) : (
          <ul className="space-y-3">
            {catalog.data!.pedidos.map((r) => (
              <RequestCard key={r.id} request={r} />
            ))}
          </ul>
        )}
      </div>
    </AppContainer>
  );
}

function Price({ value, currency }: { value: number; currency: string }) {
  const label = currency === "BRL" ? formatBrlCents(value) : formatFaisca(value);
  return (
    <span
      title={label}
      className="block max-w-[45%] shrink-0 truncate rounded-full bg-primary-soft px-2.5 py-1 text-sm font-semibold text-primary-text"
    >
      <Sparkles className="mr-1 mb-0.5 inline h-3.5 w-3.5" />
      {label}
    </span>
  );
}

function OfferCard({ listing }: { listing: ServiceListing }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();
  const buy = useMutation({
    mutationFn: () => servicesApi.buyListing(listing.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["services"] }),
  });
  // O chat de servico: abre (ou reaproveita) a conversa com quem presta, com o assunto do
  // pedido, e leva a pessoa direto para a DM.
  const chat = useMutation({
    mutationFn: () => servicesApi.openChat(listing.id),
    onSuccess: (data) => {
      void navigate({ to: "/mensagens", search: { conversation: data.conversationId } });
    },
    onError: (error) => toast(error.message, "error"),
  });

  // Antes de contratar (ou de combinar em reais) a pessoa precisa poder FALAR com quem oferece:
  // abre a conversa direta existente ou cria uma nova, igual ao botão do perfil.
  const contact = useMutation({
    mutationFn: () => messagesApi.openDirect(listing.sellerId),
    onSuccess: (conversation) =>
      navigate({ to: "/mensagens", search: { conversation: conversation.id } }),
    onError: (err) => toast(conversationErrorMessage(err), "error"),
  });

  return (
    // `min-w-0`: item de grid nasce com `min-width:auto`, e o titulo truncado (nowrap) fazia a
    // coluna esticar alem da tela — o card saia 1px do container a 390px e 31px a 360px, e a
    // pagina passava a rolar de lado no celular.
    <li id={`oferta-${listing.id}`} className="surface-card min-w-0 scroll-mt-4 p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="block truncate font-semibold">{listing.title}</span>

          <span className="text-xs text-text-subtle">
            {listing.category} · entrega em {listing.deliveryDays} dia
            {listing.deliveryDays > 1 ? "s" : ""}
          </span>
        </span>

        <Price value={listing.price} currency={listing.currency} />
      </div>

      {listing.sellerName && (
        <p className="mt-2 flex items-center gap-2 text-xs text-text-subtle">
          {listing.sellerAvatar ? (
            // O avatar chega como caminho relativo de mídia: sem resolver aqui, a src quebra no
            // prod e a caixa de imagem quebrada aparece quadrada no lugar do rosto. E foto que
            // não carrega (asset de outro ambiente) cai na inicial, como quando não há foto.
            <UserAvatar
              src={resolveCdnUrl(listing.sellerAvatar)}
              alt={listing.sellerName}
              fallback={listing.sellerName.slice(0, 1).toUpperCase()}
              className="h-6 w-6 shrink-0"
            />
          ) : (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[10px] font-semibold text-primary-text">
              {listing.sellerName.slice(0, 1).toUpperCase()}
            </span>
          )}

          <span className="truncate">
            <StyledName name={listing.sellerName} style={listing.sellerStyle} />
          </span>
        </p>
      )}

      <p className="mt-2 line-clamp-2 text-sm text-text-subtle">{listing.description}</p>

      <p className="mt-1 text-xs text-text-subtle">Entrega: {listing.deliverables}</p>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          className="flex-1 rounded-full"
          disabled={buy.isPending}
          onClick={() => buy.mutate()}
        >
          {buy.isPending ? "Retendo faíscas…" : "Contratar"}
        </Button>

        <Button
          size="sm"
          variant="outline"
          className="flex-1 gap-1.5 rounded-full"
          disabled={chat.isPending}
          onClick={() => chat.mutate()}
        >
          <MessageCircle className="h-3.5 w-3.5" />
          {chat.isPending ? "Abrindo…" : "Falar com o prestador"}
        </Button>
      </div>
    </li>
  );
}

function RequestCard({ request }: { request: ServiceRequest }) {
  const authenticated = useIsAuthenticated();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [price, setPrice] = useState("");
  const propose = useMutation({
    mutationFn: () =>
      servicesApi.propose(request.id, { message, price: Math.round(Number(price) || 0) }),
    onSuccess: () => {
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["services"] });
    },
  });
  const budget = `${formatFaisca(request.budgetMin)} a ${formatFaisca(request.budgetMax)}`;

  return (
    <li className="surface-card p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="block truncate font-semibold">{request.title}</span>

          <span className="text-xs text-text-subtle">{request.category}</span>
        </span>

        <span
          title={budget}
          className="max-w-[45%] shrink-0 truncate text-sm font-semibold text-primary-text"
        >
          {budget}
        </span>
      </div>

      <p className="mt-2 text-sm text-text-subtle">{request.description}</p>

      <p className="mt-1 text-xs text-text-subtle">Entregáveis: {request.deliverables}</p>
      {authenticated && request.status === "OPEN" && !open && (
        <Button
          size="sm"
          variant="outline"
          className="mt-3 rounded-full"
          onClick={() => setOpen(true)}
        >
          Mandar proposta
        </Button>
      )}
      {open && (
        <div className="mt-3 space-y-2">
          <Textarea
            aria-label="Como você faria? (mínimo 10 caracteres)"
            rows={3}
            placeholder="Como você faria? (mínimo 10 caracteres)"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />

          <div className="flex items-center gap-2">
            <Input
              aria-label="Seu preço"
              inputMode="decimal"
              placeholder={`${formatFaisca(request.budgetMin)}–${formatFaisca(request.budgetMax)}`}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />

            <Button
              size="sm"
              className="rounded-full gap-1"
              disabled={
                propose.isPending ||
                message.trim().length < 10 ||
                (() => {
                  const mf = parseFaiscaInput(price);
                  return mf === null || mf < request.budgetMin || mf > request.budgetMax;
                })()
              }
              onClick={() => propose.mutate()}
            >
              <Send className="h-4 w-4" />
              Enviar
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

/**
 * As ofertas da própria conta com a gerência que faltava: editar (o preço publicado errado era
 * ticket de suporte) e despublicar com confirmação. Despublicar não quebra contrato aberto — o
 * serviço some do catálogo, os contratos já assinados continuam valendo.
 */
function MyOffers({ ofertas, onEdited }: { ofertas: ServiceListing[]; onEdited: () => void }) {
  const active = ofertas.filter((l) => l.status === "ACTIVE");
  const [editing, setEditing] = useState<ServiceListing | null>(null);
  const [confirming, setConfirming] = useState<ServiceListing | null>(null);
  const { toast } = useToast();
  const remove = useMutation({
    mutationFn: (listingId: string) => servicesApi.removeListing(listingId),
    onSuccess: () => {
      setConfirming(null);
      toast("Oferta despublicada. Os contratos já abertos continuam valendo.", "success");
      onEdited();
    },
    onError: () => toast("Não foi possível despublicar agora.", "error"),
  });

  if (active.length === 0) return null;

  return (
    <section className="mb-6">
      <h2 className="mb-2 text-sm font-semibold text-text-subtle">Minhas ofertas</h2>

      <ul className="space-y-2">
        {active.map((l) => (
          <li key={l.id} className="surface-card flex flex-wrap items-center gap-2 p-3">
            <span className="min-w-0 flex-1 truncate text-sm">
              {l.title} · {formatFaisca(l.price)} · {l.deliveryDays} dias
            </span>

            <Button
              size="sm"
              variant="outline"
              className="rounded-full gap-1.5"
              onClick={() => setEditing(l)}
            >
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </Button>

            <Button
              size="sm"
              variant="ghost"
              className="rounded-full gap-1.5 text-destructive"
              onClick={() => setConfirming(l)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Despublicar
            </Button>
          </li>
        ))}
      </ul>

      <OfferFormDialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        listing={editing}
        onSaved={() => {
          setEditing(null);
          toast("Alterações salvas.", "success");
          onEdited();
        }}
      />
      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
        title="Despublicar serviço?"
        description="Ele sai do catálogo agora. Quem já contratou continua com o contrato valendo."
        confirmLabel="Despublicar"
        destructive
        onConfirm={() => confirming && remove.mutate(confirming.id)}
      />
    </section>
  );
}

function MyContracts({
  contracts,
  sellerContracts,
}: {
  contracts: ServiceContract[];
  sellerContracts: ServiceContract[];
}) {
  const queryClient = useQueryClient();
  const act = useMutation({
    mutationFn: ({
      id,
      action,
      note,
    }: {
      id: string;
      action: "aceitar" | "reembolso" | "entregar";
      note?: string;
    }) =>
      action === "aceitar"
        ? servicesApi.accept(id)
        : action === "reembolso"
          ? servicesApi.refund(id)
          : servicesApi.deliver(id, note ?? ""),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["services"] }),
  });
  const [note, setNote] = useState("");

  return (
    <section className="mb-6">
      <h2 className="mb-2 text-sm font-semibold text-text-subtle">Meus contratos</h2>

      <ul className="space-y-2">
        {contracts.map((c) => (
          <li key={c.id} className="surface-card flex flex-wrap items-center gap-2 p-3">
            <span className="min-w-0 flex-1 text-sm">
              Contratei · {formatFaisca(c.price)}
              {c.escrowState === "HELD" &&
                (c.deliverableNote ? ` · entrega: ${c.deliverableNote}` : " · aguardando entrega")}
            </span>

            <StateChip state={c.escrowState} />
            {c.escrowState === "HELD" && (
              <>
                <Button
                  size="sm"
                  className="rounded-full"
                  disabled={act.isPending}
                  onClick={() => act.mutate({ id: c.id, action: "aceitar" })}
                >
                  Aceitar
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full"
                  disabled={act.isPending}
                  onClick={() => act.mutate({ id: c.id, action: "reembolso" })}
                >
                  Reembolso
                </Button>
              </>
            )}
          </li>
        ))}
        {sellerContracts.map((c) => (
          <li key={c.id} className="surface-card flex flex-wrap items-center gap-2 p-3">
            <span className="min-w-0 flex-1 text-sm">
              Executei · {formatFaisca(c.price)}
              {c.escrowState === "HELD" && !c.deliverableNote && " · entregue o que foi combinado"}
            </span>

            <StateChip state={c.escrowState} />
            {c.escrowState === "HELD" && !c.deliverableNote && (
              <div className="flex w-full items-center gap-2">
                <Input
                  aria-label="O que foi entregue (link, material…)"
                  placeholder="O que foi entregue (link, material…)"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />

                <Button
                  size="sm"
                  className="shrink-0 rounded-full gap-1"
                  disabled={act.isPending || !note.trim()}
                  onClick={() => act.mutate({ id: c.id, action: "entregar", note })}
                >
                  <Handshake className="h-4 w-4" />
                  Entregar
                </Button>
              </div>
            )}
          </li>
        ))}
        {contracts.length === 0 && sellerContracts.length === 0 && (
          <li className="text-sm text-text-subtle">Nenhum contrato ainda.</li>
        )}
      </ul>
    </section>
  );
}

function StateChip({ state }: { state: string }) {
  const map: Record<string, string> = {
    HELD: "bg-surface-2 text-text-subtle",
    RELEASED: "bg-primary-soft text-primary-text",
    REFUNDED: "bg-surface-2 text-text-subtle",
  };
  const label: Record<string, string> = {
    HELD: "em escrow",
    RELEASED: "liberada",
    REFUNDED: "reembolsada",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${map[state] ?? map.HELD}`}>
      {label[state] ?? state}
    </span>
  );
}

function offerPayload(f: OfferForm) {
  return {
    category: f.category.trim(),
    title: f.title.trim(),
    description: f.description.trim(),
    deliverables: f.deliverables.trim(),
    price: parseFaiscaInput(f.price) ?? 0,
    currency: "FAISCA" as const,
    deliveryDays: Math.round(Number(f.deliveryDays) || 0),
  };
}

/**
 * O dialog de oferta: cria uma nova ou edita uma que já existe (mesmos campos, mesma validação).
 * Editar é o caminho do preço que saiu errado — sem isso, o erro só se resolve pelo suporte.
 */
function OfferFormDialog({
  open,
  onClose,
  listing,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  /** Presente na edição: o dialog nasce com os valores atuais da oferta. */
  listing?: ServiceListing | null;
  onSaved: (saved: { id: string; status: string }) => void;
}) {
  const [f, setF] = useState<OfferForm>({
    category: listing?.category ?? "design",
    title: listing?.title ?? "",
    description: listing?.description ?? "",
    deliverables: listing?.deliverables ?? "",
    price: listing ? String(Math.round(listing.price / 1000)) : "30",
    deliveryDays: listing ? String(listing.deliveryDays) : "7",
  });
  const saving = useMutation({
    mutationFn: () =>
      listing
        ? servicesApi.editListing(listing.id, offerPayload(f))
        : servicesApi.publishListing(offerPayload(f)),
    onSuccess: onSaved,
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{listing ? "Editar serviço" : "Oferecer um serviço"}</DialogTitle>
        </DialogHeader>

        <p className="text-sm text-text-subtle">
          {listing
            ? "Ajuste o que quiser. Com contrato aberto, o preço fica travado até ele terminar."
            : "O que você faz, por quanto (faíscas) e o que entrega. Você pode ter até 5 ofertas abertas."}
        </p>

        <div className="space-y-3">
          {/* Os tetos sao os mesmos da coluna e da API (que recusa com 400 dizendo o campo):
              sem eles aqui, a pessoa podia digitar mais e tomar 409 sem entender o motivo. */}
          <LabeledField id="offer-category" label="Categoria (design, código, escrita…)">
            <Input
              id="offer-category"
              placeholder="Ex.: design, código, escrita"
              value={f.category}
              maxLength={40}
              onChange={(e) => setF({ ...f, category: e.target.value })}
            />
          </LabeledField>

          <LabeledField id="offer-title" label="Título" hint="Mínimo de 5 caracteres.">
            <Input
              id="offer-title"
              placeholder="Título (mín. 5 caracteres)"
              value={f.title}
              maxLength={160}
              onChange={(e) => setF({ ...f, title: e.target.value })}
            />
          </LabeledField>

          <LabeledField id="offer-description" label="Descrição" hint="Mínimo de 20 caracteres.">
            <Textarea
              id="offer-description"
              rows={3}
              placeholder="Descrição (mín. 20 caracteres)"
              value={f.description}
              maxLength={2000}
              onChange={(e) => setF({ ...f, description: e.target.value })}
            />
          </LabeledField>

          <LabeledField id="offer-deliverables" label="Entregáveis (obrigatório)">
            <Input
              id="offer-deliverables"
              placeholder="Entregáveis (obrigatório)"
              value={f.deliverables}
              maxLength={1000}
              onChange={(e) => setF({ ...f, deliverables: e.target.value })}
            />
          </LabeledField>

          <div className="flex gap-2">
            <LabeledField id="offer-price" label="Preço (faíscas)" hint="A partir de 1 faísca.">
              <Input
                id="offer-price"
                type="number"
                min={1}
                value={f.price}
                onChange={(e) => setF({ ...f, price: e.target.value })}
              />
            </LabeledField>

            <LabeledField
              id="offer-delivery-days"
              label="Prazo (dias)"
              hint="Dias corridos para entregar depois de aceitar o pedido (1 a 365)."
            >
              <Input
                id="offer-delivery-days"
                type="number"
                min={1}
                max={365}
                value={f.deliveryDays}
                onChange={(e) => setF({ ...f, deliveryDays: e.target.value })}
              />
            </LabeledField>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Fechar
          </Button>

          <Button
            disabled={
              saving.isPending ||
              f.title.trim().length < 5 ||
              f.description.trim().length < 20 ||
              !f.deliverables.trim()
            }
            onClick={() => saving.mutate()}
          >
            {listing ? "Salvar alterações" : "Publicar oferta"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NewOfferButton() {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();

  return (
    <>
      <Button size="sm" className="rounded-full gap-1" onClick={() => setOpen(true)}>
        <Sparkles className="h-4 w-4" />
        Oferecer
      </Button>

      <OfferFormDialog
        open={open}
        onClose={() => setOpen(false)}
        onSaved={() => {
          setOpen(false);
          toast("Oferta publicada.", "success");
        }}
      />
    </>
  );
}

function NewRequestButton() {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({
    category: "código",
    title: "",
    description: "",
    deliverables: "",
    budgetMin: "40",
    budgetMax: "80",
  });
  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: () =>
      servicesApi.createRequest({
        category: f.category.trim(),
        title: f.title.trim(),
        description: f.description.trim(),
        deliverables: f.deliverables.trim(),
        budgetMin: parseFaiscaInput(f.budgetMin) ?? 0,
        budgetMax: parseFaiscaInput(f.budgetMax) ?? 0,
      }),
    onSuccess: () => {
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["services"] });
    },
  });

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="rounded-full gap-1"
        onClick={() => setOpen(true)}
      >
        <Briefcase className="h-4 w-4" />
        Pedir
      </Button>

      <Dialog open={open} onOpenChange={(next) => !next && setOpen(false)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Pedir um serviço</DialogTitle>
          </DialogHeader>

          <p className="text-sm text-text-subtle">
            Descreva o que precisa e o orçamento (faixa). Profissionais propõem dentro dela — quem
            você escolher recebe as faíscas em escrow.
          </p>

          <div className="space-y-2">
            <Input
              aria-label="Categoria"
              placeholder="Categoria"
              value={f.category}
              maxLength={40}
              onChange={(e) => setF({ ...f, category: e.target.value })}
            />
            <Input
              aria-label="Título (mín. 5 caracteres)"
              placeholder="Título (mín. 5 caracteres)"
              value={f.title}
              maxLength={160}
              onChange={(e) => setF({ ...f, title: e.target.value })}
            />
            <Textarea
              aria-label="Descrição (mín. 20 caracteres)"
              rows={3}
              placeholder="Descrição (mín. 20 caracteres)"
              value={f.description}
              maxLength={2000}
              onChange={(e) => setF({ ...f, description: e.target.value })}
            />
            <Input
              aria-label="Entregáveis e critérios de aceite (obrigatório)"
              placeholder="Entregáveis e critérios de aceite (obrigatório)"
              value={f.deliverables}
              maxLength={1000}
              onChange={(e) => setF({ ...f, deliverables: e.target.value })}
            />

            <div className="flex gap-2">
              <Input
                aria-label="Orçamento mínimo"
                type="number"
                min={1}
                placeholder="mín"
                value={f.budgetMin}
                onChange={(e) => setF({ ...f, budgetMin: e.target.value })}
              />
              <Input
                aria-label="Orçamento máximo"
                type="number"
                min={1}
                placeholder="máx"
                value={f.budgetMax}
                onChange={(e) => setF({ ...f, budgetMax: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Fechar
            </Button>

            <Button
              disabled={
                create.isPending ||
                f.title.trim().length < 5 ||
                f.description.trim().length < 20 ||
                !f.deliverables.trim()
              }
              onClick={() => create.mutate()}
            >
              Publicar pedido
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
