import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { AdminEconomyRow, AdminRpaCycle } from "@rede-enois/design-system/domain";
import { useToast } from "@rede-enois/design-system/ui";

import { coinEconomyApi } from "@/lib/api/coin-economy";
import { formatFaisca } from "@/lib/faisca";

import { EconomiaAdmin } from "@/components/design-system/economia-section";
import { adminDomainBudgets } from "@/components/wallet/wallet-economy";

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

  const close = useMutation({
    mutationFn: (ciclo: string) => coinEconomyApi.closeRpaCycle(ciclo),
    onSuccess: () => {
      toast(texts.moderator.economy.closed, "success");
      refresh();
    },
    onError: () => toast(texts.moderator.economy.errors.close, "error"),
  });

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
  );
}
