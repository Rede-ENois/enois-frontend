import { useEffect, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";
import type { EconomiaCardView } from "@/types/components/wallet/economia-card-view";
import type { EconomiaTituloView } from "@/types/components/wallet/economia-titulo-view";
import type { WalletTab } from "@/types/routes/wallet/wallet-tab";
import { StreakCard } from "@rede-enois/design-system/domain";
import { Tabs, TabsContent, TabsList, TabsTrigger, useToast } from "@rede-enois/design-system/ui";
import { ArrowLeft, ShoppingBag, User, Zap } from "lucide-react";

import { walletApi } from "@/lib/api";
import { coinEconomyApi } from "@/lib/api/coin-economy";
import { dataCurta, dataHora, hojeNoApp } from "@/lib/date/format";
import { faiscaToBrlMicros, formatBrlMicros, formatFaisca, parseFaiscaInput } from "@/lib/faisca";
import { walletQueries } from "@/lib/query-options/wallet";
import { requireAuth } from "@/lib/require-auth";

import { AppContainer } from "@/components/app-container";
import {
  CarteiraContestacaoDialog,
  CarteiraExtrato,
  CarteiraPagamentoDialog,
  CarteiraSaldoCard,
} from "@/components/design-system/carteira-views";
import { CotacaoCard } from "@/components/design-system/cotacao-card";
import { EconomiaSection } from "@/components/design-system/economia-section";
import { SaciSpot } from "@/components/events/saci-spot";
import { MarketplaceSection } from "@/components/marketplace/marketplace-section";
import { CosmeticShop } from "@/components/wallet/cosmetic-shop";
import { OwnedItems } from "@/components/wallet/owned-items";
import {
  economyRewards,
  rejectedTitleReward,
  rpaTituloView,
  transferFeeView,
} from "@/components/wallet/wallet-economy";

/** A aba "economia" fica de fora enquanto ela exige markup próprio: a prévia da taxa já aparece no envio. */
const WALLET_TABS: WalletTab[] = ["carteira", "loja", "minhas"];

/** Enquanto a cotação não chegou, o pedido se baseia na gorjeta padrão (10 faíscas); depois, no servidor. */
const DEFAULT_TIP_EXEMPT_MF = 10_000;

export const Route = createFileRoute("/carteira")({
  beforeLoad: requireAuth,
  /**
   * A aba vive na URL: /carteira?tab=loja (as rotas antigas /marketplace e ?tab=marketplace
   * caem na loja, que agora é uma aba só com os cosméticos e o marketplace da comunidade).
   */
  validateSearch: (search: Record<string, unknown>): { tab?: WalletTab } => {
    if (search.tab === "marketplace") return { tab: "loja" };
    const tab =
      typeof search.tab === "string" && WALLET_TABS.includes(search.tab as WalletTab)
        ? (search.tab as WalletTab)
        : undefined;
    return tab ? { tab } : {};
  },
  head: () => ({ meta: [{ title: texts.wallet.seoTitle }] }),
  component: Carteira,
});

function Carteira() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [activeTab, setActiveTab] = useState<WalletTab>(search.tab ?? "carteira");
  // A aba vive na URL; o estado local mantém a troca imediata (e os testes que não montam o router).
  useEffect(() => {
    setActiveTab(search.tab ?? "carteira");
  }, [search.tab]);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [payOpen, setPayOpen] = useState(false);
  const [form, setForm] = useState({ toUsername: "", amount: "", message: "" });

  const {
    data: wallet,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    ...walletQueries.wallet(),
  });
  const { data: cotacao } = useQuery({
    queryKey: ["cotacao"],
    queryFn: () => walletApi.cotacao(90),
  });

  // A taxa vem do servidor ANTES de confirmar: a pessoa vê o total que sai e o que quem recebe
  // ganha. O envio usa o mesmo cálculo, então a prévia nunca diverge do débito.
  const amountMf = parseFaiscaInput(form.amount);
  const tip = Boolean(amountMf && amountMf > 0 && amountMf <= DEFAULT_TIP_EXEMPT_MF);
  const rbu = useQuery({ queryKey: ["carteira", "rbu"], queryFn: () => coinEconomyApi.rbu() });
  const rpa = useQuery({ queryKey: ["carteira", "rpa"], queryFn: () => coinEconomyApi.rpa() });
  const fee = useQuery({
    queryKey: ["carteira", "taxa", amountMf, tip],
    queryFn: () => coinEconomyApi.quoteTransfer(amountMf ?? 0, tip),
    enabled: payOpen && amountMf !== null && amountMf > 0,
    staleTime: 15_000,
  });
  // O limite da gorjeta é da política do servidor: com a cotação em mãos, o envio segue o mesmo
  // número que a prévia mostrou, mesmo que o padrão da tela esteja desatualizado.
  const tipExemptMaxMf = fee.data?.gorjetaMax ?? DEFAULT_TIP_EXEMPT_MF;
  const tipOnConfirm = Boolean(amountMf && amountMf > 0 && amountMf <= tipExemptMaxMf);

  const transfer = useMutation({
    mutationFn: () =>
      walletApi.transfer(
        form.toUsername.trim(),
        parseFaiscaInput(form.amount) ?? 0,
        form.message.trim() || undefined,
        tipOnConfirm,
      ),
    onSuccess: () => {
      setPayOpen(false);
      setForm({ toUsername: "", amount: "", message: "" });
      toast(texts.wallet.sent, "success");
      void queryClient.invalidateQueries({ queryKey: walletQueries.wallet().queryKey });
    },
    onError: (error: unknown) => {
      const apiError = error as { code?: string; message?: string };
      // O motivo vem do backend (teto de conta nova, saldo, destinatário) — mostrar o
      // genérico escondia justamente a explicação de que a transferência foi recusada.
      const message =
        apiError.code === "NEW_ACCOUNT_LIMIT" && apiError.message
          ? apiError.message
          : apiError.code === "INSUFFICIENT_SPARKS"
            ? texts.wallet.insufficientSparks
            : apiError.code === "USER_NOT_FOUND"
              ? texts.wallet.recipientNotFound
              : apiError.code === "SELF_TRANSFER"
                ? texts.wallet.selfTransfer
                : texts.wallet.transferError;
      toast(message, "error");
    },
  });

  const [contestar, setContestar] = useState<{
    refId: string;
    motivo: string;
    descricao: string;
  } | null>(null);
  const contestarMutation = useMutation({
    mutationFn: () =>
      walletApi.contestar(contestar!.refId, contestar!.motivo, contestar!.descricao.trim()),
    onSuccess: () => {
      setContestar(null);
      toast("Contestação enviada: a moderação vai analisar os dois lados.", "success");
      void queryClient.invalidateQueries({ queryKey: walletQueries.wallet().queryKey });
    },
    onError: (error: unknown) => {
      const code = (error as { code?: string }).code;
      toast(
        code === "CONTEST_WINDOW_CLOSED"
          ? "O prazo de contestação (7 dias) já fechou."
          : code === "ALREADY_CONTESTED"
            ? "Esta transferência já foi contestada."
            : "Não foi possível contestar agora.",
        "error",
      );
    },
  });

  const entries = wallet?.entries ?? [];
  /** Trocar de aba pela interface ou de dentro de uma aba (o "Ir para a loja" dos itens). */
  const openTab = (tab: WalletTab) => {
    setActiveTab(tab);
    void navigate({
      search: tab === "carteira" ? {} : { tab },
      replace: true,
    });
  };

  // A aba da economia: tudo vem do backend (renda básica, títulos e extrato); aqui só vira view.
  const economyRewardList = economyRewards(
    entries,
    {
      rbu: texts.wallet.economy.rbuToday,
      contribution: (domain) => texts.wallet.economy.rpaContribution(domain),
      fallback: (kind) => texts.wallet.kind[kind] ?? kind,
    },
    (iso) => dataHora(iso),
  );
  const rejectedRewards = (rpa.data?.titulos ?? [])
    .map((title) => rejectedTitleReward(title, (iso) => dataCurta(iso)))
    .filter((reward) => reward !== null);
  const economyTitles: EconomiaTituloView[] = [
    ...(rpa.data?.titulos ?? []).map((title) =>
      rpaTituloView(title, { rejected: texts.wallet.economy.rpaRejected }),
    ),
    ...rejectedRewards.map((reward) => ({
      key: `${reward.dateLabel}:${reward.title}`,
      label: reward.title,
      detail: reward.reason,
      valueLabel: reward.amountLabel,
      paid: false,
    })),
  ];
  const rbuReceipt = rbu.data?.recibos.find((receipt) => receipt.dia === rbu.data.hoje);
  const rbuToday = Boolean(rbuReceipt);
  const economySummary =
    rbu.data && rpa.data
      ? {
          balanceLabel: formatFaisca(wallet?.balance ?? 0),
          rbuDailyLabel: formatFaisca(rbu.data.valorDiarioMf),
          rbuTodayReceived: rbuToday,
          rbuNotice: texts.wallet.economy.rbuNotice,
          rpaTotalLabel: formatFaisca(rpa.data.totalPagoMf),
          rpaNotice:
            rpa.data.titulos.length > 0
              ? texts.wallet.economy.rpaCycles
              : texts.wallet.economy.rpaPaid,
        }
      : null;
  // Renda básica e títulos: a rota decide o conteúdo, o design system desenha a lista.
  const economyCards: EconomiaCardView[] = rbu.data
    ? [
        {
          key: "rbu",
          titles: [
            {
              key: `rbu:${rbu.data.hoje}`,
              title: texts.wallet.economy.rbuToday,
              reason: rbuReceipt
                ? texts.wallet.economy.rbuReceivedOn(rbuReceipt.dia)
                : texts.wallet.economy.rbuNotice,
              amountLabel: rbuReceipt
                ? formatFaisca(rbuReceipt.valorMf)
                : formatFaisca(rbu.data.valorDiarioMf),
              tone: rbuReceipt ? "growth" : "subtle",
            },
          ],
          values: texts.wallet.economy.rbuValues(rbu.data.valorDiarioMf),
        },
      ]
    : [];
  if (economyTitles.length > 0) {
    economyCards.push({
      key: "rpa",
      titles: economyTitles.map((title) => ({
        key: title.key,
        title: title.label,
        reason: title.detail,
        amountLabel: title.valueLabel,
        tone: title.paid ? "growth" : "subtle",
      })),
      values: texts.wallet.economy.rpaValues,
    });
  }

  return (
    <AppContainer>
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <Link
          to="/feed"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />

          <>{texts.wallet.back}</>
        </Link>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <div className="text-3xl font-semibold tracking-tight text-text-strong">
              {texts.frameShop.title}
            </div>

            <p className="text-sm text-text-subtle">{texts.frameShop.subtitle}</p>
          </div>

          <SaciSpot spot="carteira" className="shrink-0" />
        </div>

        <Tabs value={activeTab} onValueChange={(value) => openTab(value as WalletTab)}>
          <TabsList className="wallet-shop-tabs">
            <TabsTrigger value="carteira">
              <Zap className="h-4 w-4" aria-hidden="true" />
              {texts.frameShop.walletTab}
            </TabsTrigger>

            <TabsTrigger value="loja">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              {texts.frameShop.storeTab}
            </TabsTrigger>

            <TabsTrigger value="minhas">
              <User className="h-4 w-4" aria-hidden="true" />
              {texts.frameShop.ownedTab}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="carteira" className="mx-auto max-w-2xl space-y-6 pt-5">
            <CarteiraSaldoCard
              balance={wallet?.balance ?? null}
              chave={wallet?.chave}
              loading={isLoading}
              error={isError}
              onRetry={() => refetch()}
              onPay={() => setPayOpen(true)}
            />
            <CotacaoCard mf={wallet?.balance ?? 0} />

            {/* Vem junto com a carteira (sem pedido extra); backend sem o campo não desenha nada. */}
            {wallet?.streak && <StreakCard streak={wallet.streak} today={hojeNoApp()} />}

            <CarteiraExtrato
              entries={entries}
              onContestar={(refId) => setContestar({ refId, motivo: "golpe", descricao: "" })}
            />
          </TabsContent>

          <TabsContent value="economia" className="mx-auto max-w-2xl space-y-6 pt-5">
            <EconomiaSection
              summary={economySummary}
              summaryLoading={rbu.isLoading || rpa.isLoading}
              summaryError={rbu.isError || rpa.isError}
              onRetrySummary={() => {
                void rbu.refetch();
                void rpa.refetch();
              }}
              cards={economyCards}
              rewards={economyRewardList}
              entriesLoading={isLoading}
              entriesError={isError}
              onRetryEntries={() => void refetch()}
            />
          </TabsContent>

          <TabsContent value="economia" className="mx-auto max-w-2xl space-y-6 pt-5">
            <EconomiaSection
              summary={economySummary}
              summaryLoading={rbu.isLoading || rpa.isLoading}
              summaryError={rbu.isError || rpa.isError}
              onRetrySummary={() => {
                void rbu.refetch();
                void rpa.refetch();
              }}
              titlesValues={texts.wallet.economy.rpaValues}
              titles={economyTitles}
              rewards={economyRewardList}
              entriesLoading={isLoading}
              entriesError={isError}
              onRetryEntries={() => void refetch()}
            />
          </TabsContent>

          {/* Uma loja só: os cosméticos da plataforma e o que a comunidade vende em faíscas. */}
          <TabsContent value="loja" className="space-y-10 pt-5">
            <CosmeticShop />
            <MarketplaceSection />
          </TabsContent>

          <TabsContent value="minhas" className="pt-5">
            <OwnedItems onGoToStore={() => openTab("loja")} />
          </TabsContent>
        </Tabs>

        {payOpen && (
          <CarteiraPagamentoDialog
            toUsername={form.toUsername}
            amount={form.amount}
            message={form.message}
            onChange={(field, value) => setForm({ ...form, [field]: value })}
            brlEstimado={
              cotacao && amountMf !== null
                ? `≈ ${formatBrlMicros(faiscaToBrlMicros(amountMf, cotacao.brlMicros))}`
                : null
            }
            fee={{
              fee: fee.data && amountMf !== null && amountMf > 0 ? transferFeeView(fee.data) : null,
              loading: fee.isLoading,
              error: fee.isError,
            }}
            pending={transfer.isPending}
            canConfirm={Boolean(form.toUsername.trim()) && parseFaiscaInput(form.amount) !== null}
            onCancel={() => setPayOpen(false)}
            onConfirm={() => transfer.mutate()}
          />
        )}

        {contestar && (
          <CarteiraContestacaoDialog
            motivo={contestar.motivo}
            descricao={contestar.descricao}
            onChange={(field, value) => setContestar({ ...contestar, [field]: value })}
            pending={contestarMutation.isPending}
            onCancel={() => setContestar(null)}
            onConfirm={() => contestarMutation.mutate()}
          />
        )}
      </div>
    </AppContainer>
  );
}
