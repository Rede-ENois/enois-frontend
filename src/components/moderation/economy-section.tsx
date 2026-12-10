import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { AdminEconomyRow, AdminRpaCycle } from "@rede-enois/design-system/domain";
import { useToast } from "@rede-enois/design-system/ui";

import { coinEconomyApi } from "@/lib/api/coin-economy";
import { formatFaisca } from "@/lib/faisca";

import {
  EconomiaAdminDetalhado,
  RbuAdminDetalhe,
} from "@/components/design-system/economia-detalhe";
import { EconomiaAdmin } from "@/components/design-system/economia-section";
import { adminDomainBudgets } from "@/components/wallet/wallet-economy";
import { useEconomiaAdminLabels } from "@/components/wallet/wallet-economy-labels";
import {
  calculoLinhas,
  conferenciaLinhas,
  motivosLinhas,
  origemDoValor,
  painelLinhas,
} from "@/components/wallet/wallet-rbu-detalhe";

/**
 * O status da economia no painel de administração: as reservas e projeções da renda básica (RBU)
 * e o ciclo do RPA (orçamento, parâmetros e o que cada domínio pagou). As buscas e os comandos
 * idempotentes de calcular e fechar ficam aqui; as views vêm de src/components/design-system.
 */
export function EconomySection() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const rbu = useQuery({
    queryKey: ["admin", "carteira", "rbu"],
    queryFn: () => coinEconomyApi.rbuDashboard(),
  });
  const rpa = useQuery({
    queryKey: ["admin", "carteira", "rpa"],
    queryFn: () => coinEconomyApi.rpaDashboard(),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "carteira"] });
    void queryClient.invalidateQueries({ queryKey: ["carteira"] });
  };

  const settle = useMutation({
    mutationFn: (ciclo: string) => coinEconomyApi.settleRpaCycle(ciclo),
    onSuccess: (result) => {
      toast(
        `${result.ciclo}: ${result.pago} título(s) pago(s), ${result.recusado} recusado(s).`,
        "success",
      );
      refresh();
    },
    onError: () => toast(texts.moderator.economy.errors.settle, "error"),
  });

  // Os comandos do valor dinâmico: recalcular agora (revisão nova) e conferir o mês com o ledger.
  const recalcular = useMutation({
    mutationFn: () => coinEconomyApi.recalculateRbu(),
    onSuccess: () => {
      toast(texts.moderator.economy.recalculado, "success");
      refresh();
    },
    onError: () => toast(texts.moderator.economy.errors.recalculate, "error"),
  });
  const conferir = useMutation({
    mutationFn: () => coinEconomyApi.conferirRbu(),
    onSuccess: () => {
      toast(texts.moderator.economy.conferido, "success");
      refresh();
    },
    onError: () => toast(texts.moderator.economy.errors.conferir, "error"),
  });

  const close = useMutation({
    mutationFn: (ciclo: string) => coinEconomyApi.closeRpaCycle(ciclo),
    onSuccess: () => {
      toast(texts.moderator.economy.closed, "success");
      refresh();
    },
    onError: () => toast(texts.moderator.economy.errors.close, "error"),
  });

  const economiaLabels = useEconomiaAdminLabels();
  const rbuTexts = economiaLabels.rbuTexts;
  const rbuOrigem = rbu.data ? origemDoValor(rbu.data) : "dinamico";
  const mesAtual = rbu.data?.hoje.slice(0, 7) ?? "";

  const status: AdminEconomyRow[] = [];
  if (rbu.data) {
    status.push(
      { label: texts.moderator.economy.reserveRbu, value: formatFaisca(rbu.data.reservaMf) },
      { label: texts.moderator.economy.eligibleToday, value: String(rbu.data.elegiveisHoje) },
      {
        label: texts.moderator.economy.paidMonth,
        value: formatFaisca(rbu.data.distribuidoNoMesMf),
      },
      {
        label: texts.moderator.economy.projectedYear,
        value: formatFaisca(rbu.data.projecaoAnualMf),
      },
      { label: texts.moderator.economy.failures, value: String(rbu.data.falhas) },
    );
  }
  const current = rpa.data?.cicloAberto ?? rpa.data?.ciclos?.[0] ?? null;
  const currentCycle: AdminRpaCycle | null = current
    ? { id: current.ciclo, state: current.estado }
    : rpa.data
      ? { id: rpa.data.cicloAtual, state: "OPEN" }
      : null;

  const cycleId = current?.ciclo ?? rpa.data?.cicloAtual ?? "";

  return (
    <EconomiaAdminDetalhado
      recalculate={{
        label: recalcular.isPending ? texts.common.saving : texts.moderator.economy.recalculate,
        pending: recalcular.isPending,
        onClick: () => recalcular.mutate(),
      }}
      conferir={{
        label: conferir.isPending ? texts.common.saving : texts.moderator.economy.conferir,
        pending: conferir.isPending,
        onClick: () => conferir.mutate(),
      }}
    >
      {rbu.data && (
        <RbuAdminDetalhe
          valorLabel={formatFaisca(rbu.data.valorDiarioMf)}
          origemLabel={
            rbuOrigem === "manual"
              ? texts.moderator.economy.origemManual
              : texts.moderator.economy.origemDinamica
          }
          calculoTitle={rbuTexts.lastro}
          calculo={calculoLinhas(rbu.data.calculo, economiaLabels)}
          motivosTitle={rbuTexts.motivosTitle}
          motivos={motivosLinhas(rbu.data.motivosHoje, economiaLabels)}
          painelTitle={rbuTexts.painelTitle}
          painel={painelLinhas(rbu.data, economiaLabels)}
          conferenciaTitle={rbuTexts.conferenciaTitle}
          conferencia={conferenciaLinhas(rbu.data, mesAtual, economiaLabels)}
          nota={rbu.data.calculo?.nota ?? null}
        />
      )}

      <EconomiaAdmin
        status={status}
        rpaBudgetLabel={rpa.data ? formatFaisca(rpa.data.parametros.orcamentoCicloMf) : "—"}
        rpaBaseTitleLabel={rpa.data ? formatFaisca(rpa.data.parametros.tituloBaseMf) : "—"}
        currentCycle={currentCycle}
        domainBudgets={adminDomainBudgets(rpa.data?.orcamentoPorDominio)}
        loading={rbu.isLoading || rpa.isLoading}
        error={rbu.isError || rpa.isError}
        onRetry={() => {
          void rbu.refetch();
          void rpa.refetch();
        }}
        commands={
          rpa.data
            ? {
                cycle: cycleId,
                state: current?.estado ?? "OPEN",
                settleLabel: texts.moderator.economy.settle(rpa.data.cicloAtual),
                closeLabel: texts.moderator.economy.close(cycleId),
                pendingLabel: texts.common.saving,
                settling: settle.isPending,
                closing: close.isPending,
                onSettle: () => settle.mutate(cycleId),
                onClose: () => close.mutate(cycleId),
              }
            : null
        }
      />
    </EconomiaAdminDetalhado>
  );
}
