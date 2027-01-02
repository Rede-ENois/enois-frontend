import { useEffect, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { hydrateExperiencias, useExperienciasStore } from "@/stores/experiencias.store";
import { texts } from "@/texts";
import type { ExperienciasTavernaResgate } from "@/types/experiencias/experiencias-taverna-resgate";
import type {
  TavernaActionKey,
  TavernaFuncionarioId,
  TavernaMelhoriaId,
  TavernaObjetivoId,
  TavernaState,
} from "@rede-enois/design-system/domain";
import { TavernaIdle } from "@rede-enois/design-system/domain";
import { useToast } from "@rede-enois/design-system/ui";

import { experienciasApi } from "@/lib/api/experiencias";
import { walletApi } from "@/lib/api/wallet";
import { tavernaActionErrorMessage } from "@/lib/experiencias/taverna-error";
import { formatFaisca } from "@/lib/faisca";
import { useIsAuthenticated } from "@/lib/use-auth";

const TAVERNA_KEY = ["experiencias", "taverna"] as const;

/** Página da Taverna Idle: orquestra estado, ações versionadas, carteira e erros do servidor. */
export function ExperienciasTavernaPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const authenticated = useIsAuthenticated();
  const soundEnabled = useExperienciasStore((state) => state.soundEnabled);
  const setSoundEnabled = useExperienciasStore((state) => state.setSoundEnabled);
  const [pendingAction, setPendingAction] = useState<TavernaActionKey | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    hydrateExperiencias();
  }, []);

  const taverna = useQuery({
    queryKey: TAVERNA_KEY,
    queryFn: () => experienciasApi.taverna.state(),
    enabled: authenticated,
    staleTime: 10_000,
    retry: 1,
  });
  const wallet = useQuery({
    queryKey: ["carteira"],
    queryFn: () => walletApi.wallet(),
    enabled: authenticated,
    staleTime: 30_000,
  });
  const walletLabel = wallet.data ? formatFaisca(wallet.data.balance) : null;

  const action = useMutation({
    mutationFn: async (input: {
      key: TavernaActionKey;
      run: () => Promise<TavernaState | ExperienciasTavernaResgate>;
    }) => input.run(),
    onMutate: (input) => {
      setPendingAction(input.key);
      setActionError(null);
    },
    onSuccess: (result) => {
      if ("taverna" in result) {
        queryClient.setQueryData(TAVERNA_KEY, result.taverna);
        void queryClient.invalidateQueries({ queryKey: ["carteira"] });
        if (!result.alreadyGranted) {
          toast(texts.experiencias.taverna.claimSuccess(formatFaisca(result.amountMf)), "success");
        }
        return;
      }
      queryClient.setQueryData(TAVERNA_KEY, result);
    },
    onError: (error) => {
      setActionError(tavernaActionErrorMessage(error));
      void queryClient.invalidateQueries({ queryKey: TAVERNA_KEY });
    },
    onSettled: () => setPendingAction(null),
  });

  const version = taverna.data?.version ?? 0;

  function run(
    key: TavernaActionKey,
    request: () => Promise<TavernaState | ExperienciasTavernaResgate>,
  ) {
    if (action.isPending || pendingAction !== null) return;
    action.mutate({ key, run: request });
  }

  function improve(id: TavernaMelhoriaId) {
    run(`melhorar:${id}`, () => experienciasApi.taverna.improve(version, id));
  }

  function hire(id: TavernaFuncionarioId) {
    run(`contratar:${id}`, () => experienciasApi.taverna.hire(version, id));
  }

  function claim(id: TavernaObjetivoId) {
    run(`resgatar:${id}`, () => experienciasApi.taverna.claim(version, id));
  }

  return (
    <TavernaIdle
      loading={authenticated && taverna.isPending}
      loadError={authenticated && taverna.isError}
      onRetryLoad={() => void taverna.refetch()}
      state={taverna.data ?? null}
      pendingAction={pendingAction}
      actionError={actionError}
      soundEnabled={soundEnabled}
      onToggleSound={() => setSoundEnabled(!soundEnabled)}
      backHref="/experiencias"
      walletHref="/carteira"
      walletLabel={walletLabel}
      onImprove={improve}
      onHire={hire}
      onClaim={claim}
    />
  );
}
