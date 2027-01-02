import { useEffect, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { hydrateExperiencias, useExperienciasStore } from "@/stores/experiencias.store";
import { texts } from "@/texts";
import type { ExperienciasFortalezaOndaResultado } from "@/types/experiencias/experiencias-fortaleza-onda-resultado";
import type { ExperienciasFortalezaResgate } from "@/types/experiencias/experiencias-fortaleza-resgate";
import type { ExperienciasLojaMinhas } from "@/types/experiencias/experiencias-loja-minhas";
import type {
  ExperienciasLojaItem,
  FortalezaActionKey,
  FortalezaConquistaId,
  FortalezaDificuldadeId,
  FortalezaEspecializacaoId,
  FortalezaMapaId,
  FortalezaRelatorio,
  FortalezaState,
  FortalezaTorreId,
} from "@rede-enois/design-system/domain";
import { ExperienciasLoja, FortalezaDefense } from "@rede-enois/design-system/domain";
import { useToast } from "@rede-enois/design-system/ui";

import { experienciasApi } from "@/lib/api/experiencias";
import { walletApi } from "@/lib/api/wallet";
import { fortalezaActionErrorMessage } from "@/lib/experiencias/fortaleza-error";
import { lojaErrorMessage } from "@/lib/experiencias/loja-error";
import { formatFaisca } from "@/lib/faisca";
import { useIsAuthenticated } from "@/lib/use-auth";

const FORTALEZA_KEY = ["experiencias", "fortaleza"] as const;
const RANKING_KEY = ["experiencias", "fortaleza", "ranking"] as const;
const LOJA_OWNED_KEY = ["experiencias", "loja", "minhas"] as const;
const LOJA_ITEM_TEXTS: Record<string, { name: string; description: string }> =
  texts.experiencias.loja.itens;

/** Página da Última Fortaleza: partidas versionadas, ondas simuladas, ranking, carteira e loja. */
export function ExperienciasFortalezaPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const authenticated = useIsAuthenticated();
  const soundEnabled = useExperienciasStore((state) => state.soundEnabled);
  const setSoundEnabled = useExperienciasStore((state) => state.setSoundEnabled);
  const [pendingAction, setPendingAction] = useState<FortalezaActionKey | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [report, setReport] = useState<FortalezaRelatorio | null>(null);
  const [rankingTarget, setRankingTarget] = useState<{
    mapa: FortalezaMapaId;
    dificuldade: FortalezaDificuldadeId;
  }>({ mapa: "vau_do_rio", dificuldade: "normal" });
  const [pendingShopItem, setPendingShopItem] = useState<string | null>(null);
  const [shopError, setShopError] = useState<string | null>(null);
  const [shopMessage, setShopMessage] = useState<string | null>(null);

  useEffect(() => {
    hydrateExperiencias();
  }, []);

  const fortaleza = useQuery({
    queryKey: FORTALEZA_KEY,
    queryFn: () => experienciasApi.fortaleza.state(),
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
  const ranking = useQuery({
    queryKey: [...RANKING_KEY, rankingTarget.mapa, rankingTarget.dificuldade],
    queryFn: () => experienciasApi.fortaleza.ranking(rankingTarget.mapa, rankingTarget.dificuldade),
    staleTime: 30_000,
    retry: 1,
  });
  const shopCatalog = useQuery({
    queryKey: ["experiencias", "loja", "catalogo"],
    queryFn: () => experienciasApi.loja.catalog(),
    staleTime: 5 * 60_000,
    retry: 1,
  });
  const shopOwned = useQuery({
    queryKey: LOJA_OWNED_KEY,
    queryFn: () => experienciasApi.loja.owned(),
    enabled: authenticated,
    staleTime: 30_000,
    retry: 1,
  });
  const walletLabel = wallet.data ? formatFaisca(wallet.data.balance) : null;

  const action = useMutation({
    mutationFn: async (input: {
      key: FortalezaActionKey;
      run: () => Promise<
        FortalezaState | ExperienciasFortalezaOndaResultado | ExperienciasFortalezaResgate
      >;
    }) => input.run(),
    onMutate: (input) => {
      setPendingAction(input.key);
      setActionError(null);
      if (
        input.key.startsWith("iniciar:") ||
        input.key === "desafio" ||
        input.key === "abandonar"
      ) {
        setReport(null);
      }
    },
    onSuccess: (result, variables) => {
      if ("relatorio" in result) {
        queryClient.setQueryData(FORTALEZA_KEY, result.fortaleza);
        setReport(result.relatorio);
        if (result.relatorio.vitoria || result.relatorio.derrota) {
          void queryClient.invalidateQueries({ queryKey: RANKING_KEY });
        }
        return;
      }
      if ("fortaleza" in result) {
        queryClient.setQueryData(FORTALEZA_KEY, result.fortaleza);
        void queryClient.invalidateQueries({ queryKey: ["carteira"] });
        if (!result.alreadyGranted) {
          toast(
            texts.experiencias.fortaleza.claimSuccess(formatFaisca(result.amountMf)),
            "success",
          );
        }
        return;
      }
      queryClient.setQueryData(FORTALEZA_KEY, result);
      if (variables.key === "desafio") {
        void queryClient.invalidateQueries({ queryKey: ["carteira"] });
      }
    },
    onError: (error) => {
      setActionError(fortalezaActionErrorMessage(error));
      void queryClient.invalidateQueries({ queryKey: FORTALEZA_KEY });
    },
    onSettled: () => setPendingAction(null),
  });

  const purchase = useMutation({
    mutationFn: (itemId: string) => experienciasApi.loja.buy(itemId),
    onMutate: (itemId) => {
      setPendingShopItem(itemId);
      setShopError(null);
      setShopMessage(null);
    },
    onSuccess: (result) => {
      const nome = LOJA_ITEM_TEXTS[result.item.id]?.name ?? result.item.name;
      setShopMessage(
        result.alreadyOwned
          ? texts.experiencias.loja.alreadyOwned(nome)
          : texts.experiencias.loja.success(nome),
      );
      queryClient.setQueryData<ExperienciasLojaMinhas>(LOJA_OWNED_KEY, (current) => ({
        owned: Array.from(new Set([...(current?.owned ?? []), result.item.id])),
      }));
      void queryClient.invalidateQueries({ queryKey: ["carteira"] });
    },
    onError: (error) => {
      setShopError(lojaErrorMessage(error));
      void queryClient.invalidateQueries({ queryKey: LOJA_OWNED_KEY });
    },
    onSettled: () => setPendingShopItem(null),
  });

  function version() {
    return queryClient.getQueryData<FortalezaState>(FORTALEZA_KEY)?.version ?? 0;
  }

  function runAction(
    key: FortalezaActionKey,
    request: () => Promise<
      FortalezaState | ExperienciasFortalezaOndaResultado | ExperienciasFortalezaResgate
    >,
  ) {
    if (action.isPending || pendingAction !== null) return;
    action.mutate({ key, run: request });
  }

  function start(mapa: FortalezaMapaId, dificuldade: FortalezaDificuldadeId) {
    runAction(`iniciar:${mapa}:${dificuldade}`, () =>
      experienciasApi.fortaleza.start(version(), mapa, dificuldade),
    );
  }

  function startChallenge(entrada: 0 | 1) {
    runAction("desafio", () =>
      experienciasApi.fortaleza.startChallenge(version(), entrada, entrada === 1),
    );
  }

  function build(tipo: FortalezaTorreId, x: number, y: number) {
    runAction(`construir:${tipo}`, () =>
      experienciasApi.fortaleza.buildTower(version(), tipo, x, y),
    );
  }

  function upgrade(torreId: number) {
    runAction(`melhorar:${torreId}`, () =>
      experienciasApi.fortaleza.upgradeTower(version(), torreId),
    );
  }

  function specialize(torreId: number, espec: FortalezaEspecializacaoId) {
    runAction(`especializar:${torreId}`, () =>
      experienciasApi.fortaleza.specializeTower(version(), torreId, espec),
    );
  }

  function sell(torreId: number) {
    runAction(`vender:${torreId}`, () => experienciasApi.fortaleza.sellTower(version(), torreId));
  }

  function startWave() {
    runAction("onda", () => experienciasApi.fortaleza.startWave(version()));
  }

  function abandon() {
    runAction("abandonar", () => experienciasApi.fortaleza.abandon(version()));
  }

  function claimAchievement(conquistaId: FortalezaConquistaId) {
    runAction(`conquista:${conquistaId}`, () =>
      experienciasApi.fortaleza.claimAchievement(version(), conquistaId),
    );
  }

  function claimChallenge() {
    runAction("desafio-resgatar", () => experienciasApi.fortaleza.claimChallenge(version()));
  }

  function buyCosmetic(itemId: string) {
    if (purchase.isPending || pendingShopItem !== null) return;
    purchase.mutate(itemId);
  }

  const ownedIds = new Set(shopOwned.data?.owned ?? []);
  const shopItems: ExperienciasLojaItem[] = (shopCatalog.data?.items ?? []).flatMap((item) => {
    if (item.game !== "fortaleza") return [];
    const info = LOJA_ITEM_TEXTS[item.id];
    if (!info) return [];
    return [
      {
        id: item.id,
        name: info.name,
        description: info.description,
        priceLabel: formatFaisca(item.priceMf),
        owned: ownedIds.has(item.id),
      },
    ];
  });
  const shopLoading = shopCatalog.isPending || (authenticated && shopOwned.isPending);
  const shopLoadError = shopCatalog.isError || (authenticated && shopOwned.isError);

  return (
    <>
      <FortalezaDefense
        loading={authenticated && fortaleza.isPending}
        loadError={authenticated && fortaleza.isError}
        onRetryLoad={() => void fortaleza.refetch()}
        state={fortaleza.data ?? null}
        pendingAction={pendingAction}
        actionError={actionError}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled(!soundEnabled)}
        backHref="/experiencias"
        walletHref="/carteira"
        walletLabel={walletLabel}
        report={report}
        ranking={ranking.data ?? null}
        rankingLoading={ranking.isPending}
        onRankingSelect={(mapa, dificuldade) => setRankingTarget({ mapa, dificuldade })}
        onStart={start}
        onStartChallenge={startChallenge}
        onBuild={build}
        onUpgrade={upgrade}
        onSpecialize={specialize}
        onSell={sell}
        onStartWave={startWave}
        onAbandon={abandon}
        onClaimAchievement={claimAchievement}
        onClaimChallenge={claimChallenge}
      />
      <ExperienciasLoja
        loading={shopLoading}
        loadError={shopLoadError}
        onRetryLoad={() => {
          void shopCatalog.refetch();
          void shopOwned.refetch();
        }}
        items={shopItems}
        pendingItemId={pendingShopItem}
        actionError={shopError}
        actionMessage={shopMessage}
        walletHref="/carteira"
        walletLabel={walletLabel}
        onBuy={buyCosmetic}
      />
    </>
  );
}
