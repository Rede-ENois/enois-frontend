import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { CoinDisputeInvestigation } from "@/types/application/wallet/coin-dispute-investigation";
import type { CoinDisputeView } from "@/types/application/wallet/coin-dispute-view";
import {
  type DisputeInvestigation,
  DisputesSection as DisputesSectionView,
} from "@rede-enois/design-system/domain";
import { useToast } from "@rede-enois/design-system/ui";

import { walletApi } from "@/lib/api";
import { dataHora } from "@/lib/date/format";
import { formatFaisca } from "@/lib/faisca";
import { disputeErrorMessage } from "@/lib/moderation/dispute-error-message";

const STATE_LABEL: Record<CoinDisputeView["state"], string> = {
  OPEN: "Aberta",
  INVESTIGATING: "Em investigação",
  UPHELD: "Deferida",
  REJECTED: "Rejeitada",
};

/** O estado da investigação no formato do design system (valores já formatados). */
export function toInvestigationView(detail: CoinDisputeInvestigation): DisputeInvestigation {
  return {
    sender: {
      ...detail.sender,
      balanceLabel: formatFaisca(detail.sender.balanceSnapshot),
      balanceLedgerLabel: formatFaisca(detail.sender.balanceLedger),
    },
    receiver: {
      ...detail.receiver,
      balanceLabel: formatFaisca(detail.receiver.balanceSnapshot),
      balanceLedgerLabel: formatFaisca(detail.receiver.balanceLedger),
    },
    transfer: {
      ...detail.transfer,
      senderAmountLabel: formatFaisca(detail.transfer.senderAmount),
      receiverAmountLabel: formatFaisca(detail.transfer.receiverAmount),
      feeLabel: detail.transfer.fee > 0 ? formatFaisca(detail.transfer.fee) : null,
      originalAtLabel: detail.transfer.originalAt ? dataHora(detail.transfer.originalAt) : null,
    },
    report: detail.report
      ? { ...detail.report, createdAtLabel: dataHora(detail.report.createdAt) }
      : null,
    senderDisputes: detail.senderDisputes.map((item) => ({
      ...item,
      stateLabel: STATE_LABEL[item.state],
      amountLabel: formatFaisca(item.amount),
      createdAtLabel: dataHora(item.createdAt),
    })),
    receiverDisputes: detail.receiverDisputes.map((item) => ({
      ...item,
      stateLabel: STATE_LABEL[item.state],
      amountLabel: formatFaisca(item.amount),
      createdAtLabel: dataHora(item.createdAt),
    })),
    reversal: {
      ...detail.reversal,
      amountLabel: formatFaisca(detail.reversal.amount),
      receiverBalanceLabel: formatFaisca(detail.reversal.receiverBalance),
      feeToReturnLabel:
        detail.reversal.feeToReturn > 0 ? formatFaisca(detail.reversal.feeToReturn) : null,
    },
    inconsistencies: detail.inconsistencies,
  };
}

/**
 * Contestações de transferência (só administração — o backend responde 403 para moderação).
 * Decidir exige nota; o card abre a investigação (só leitura) antes. Deferir devolve o dinheiro
 * e restringe quem recebeu; rejeitar restringe quem contestou. A decisão é sempre humana.
 */
export function DisputesSection() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data, error, isLoading } = useQuery({
    queryKey: ["coin-disputas"],
    queryFn: () => walletApi.disputasPendentes(30),
    retry: false,
  });

  const detalhes = useQuery({
    queryKey: ["coin-disputa-detalhe"],
    queryFn: async () => {
      const entries = await Promise.all(
        (data ?? []).map(async (disputa) => {
          try {
            return [disputa.id, await walletApi.investigarDisputa(disputa.id)] as const;
          } catch {
            // A investigação é leitura: se uma falhar, o card segue sem ela (e a decisão continua
            // exigindo nota) — a fila não some por causa de um detalhe.
            return [disputa.id, null] as const;
          }
        }),
      );
      return new Map(entries);
    },
    enabled: (data?.length ?? 0) > 0,
    retry: false,
  });

  const invalidar = () => {
    void queryClient.invalidateQueries({ queryKey: ["coin-disputas"] });
    void queryClient.invalidateQueries({ queryKey: ["coin-disputa-detalhe"] });
  };

  const decidir = useMutation({
    mutationFn: ({ id, deferir, note }: { id: string; deferir: boolean; note: string }) =>
      deferir ? walletApi.deferirDisputa(id, note) : walletApi.rejeitarDisputa(id, note),
    onSuccess: (resposta) => {
      toast(
        resposta.state === "UPHELD"
          ? "Contestação deferida: a transferência foi revertida e o valor voltou para a vítima."
          : "Contestação rejeitada: quem contestou foi restringido.",
        "success",
      );
      invalidar();
    },
    onError: (erro) => {
      toast(disputeErrorMessage(erro), "error");
      invalidar();
    },
  });

  const investigar = useMutation({
    mutationFn: (id: string) => walletApi.deixarEmInvestigacao(id),
    onSuccess: () => {
      toast("Contestação em investigação: continua na fila até a decisão.", "success");
      invalidar();
    },
    onError: (erro) => toast(disputeErrorMessage(erro), "error"),
  });

  // 403 = não é admin: a seção não existe para quem não decide.
  if (error) return null;

  const disputes = (data ?? []).map((disputa) => {
    const detail = detalhes.data?.get(disputa.id);
    return {
      id: disputa.id,
      amountLabel: formatFaisca(disputa.amount),
      reason: disputa.reason,
      createdAtLabel: dataHora(disputa.createdAt),
      entryRef: disputa.entryRef,
      description: disputa.description ?? null,
      stateLabel: STATE_LABEL[disputa.state],
      // A fila só diz que alguém do time pegou; o id não é nome para a tela.
      investigatingByLabel: disputa.investigatingBy ? "outra pessoa do time" : null,
      investigation: detail ? toInvestigationView(detail) : null,
    };
  });

  return (
    <DisputesSectionView
      loading={isLoading}
      disputes={disputes}
      pending={decidir.isPending || investigar.isPending}
      onUphold={(id, note) => decidir.mutate({ id, deferir: true, note })}
      onReject={(id, note) => decidir.mutate({ id, deferir: false, note })}
      onInvestigate={(id) => investigar.mutate(id)}
    />
  );
}
