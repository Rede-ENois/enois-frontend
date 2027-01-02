import { useEffect, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { hydrateExperiencias, useExperienciasStore } from "@/stores/experiencias.store";
import { texts } from "@/texts";
import type { ExperienciasCronicasResgateEmissao } from "@/types/experiencias/experiencias-cronicas-resgate-emissao";
import type { ExperienciasCronicasResgateMissao } from "@/types/experiencias/experiencias-cronicas-resgate-missao";
import type { ExperienciasLojaMinhas } from "@/types/experiencias/experiencias-loja-minhas";
import type {
  CronicasAcao,
  CronicasActionKey,
  CronicasAtributoId,
  CronicasClasseId,
  CronicasConquistaId,
  CronicasItemId,
  CronicasMissaoId,
  CronicasReceitaId,
  CronicasSlotId,
  CronicasState,
  CronicasZonaId,
  ExperienciasLojaItem,
} from "@rede-enois/design-system/domain";
import { CronicasRpg, ExperienciasLoja } from "@rede-enois/design-system/domain";
import { useToast } from "@rede-enois/design-system/ui";

import { experienciasApi } from "@/lib/api/experiencias";
import { walletApi } from "@/lib/api/wallet";
import { cronicasActionErrorMessage } from "@/lib/experiencias/cronicas-error";
import { lojaErrorMessage } from "@/lib/experiencias/loja-error";
import { formatFaisca } from "@/lib/faisca";
import { useIsAuthenticated } from "@/lib/use-auth";

const CRONICAS_KEY = ["experiencias", "cronicas"] as const;
const LOJA_OWNED_KEY = ["experiencias", "loja", "minhas"] as const;
const LOJA_ITEM_TEXTS: Record<string, { name: string; description: string }> =
  texts.experiencias.loja.itens;

/** Página das Crônicas de Énóis: estado versionado, combate por turnos, resgates, carteira e loja. */
export function ExperienciasCronicasPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const authenticated = useIsAuthenticated();
  const soundEnabled = useExperienciasStore((state) => state.soundEnabled);
  const setSoundEnabled = useExperienciasStore((state) => state.setSoundEnabled);
  const [pendingAction, setPendingAction] = useState<CronicasActionKey | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingShopItem, setPendingShopItem] = useState<string | null>(null);
  const [shopError, setShopError] = useState<string | null>(null);
  const [shopMessage, setShopMessage] = useState<string | null>(null);

  useEffect(() => {
    hydrateExperiencias();
  }, []);

  const cronicas = useQuery({
    queryKey: CRONICAS_KEY,
    queryFn: () => experienciasApi.cronicas.state(),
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
      key: CronicasActionKey;
      run: () => Promise<
        CronicasState | ExperienciasCronicasResgateMissao | ExperienciasCronicasResgateEmissao
      >;
    }) => input.run(),
    onMutate: (input) => {
      setPendingAction(input.key);
      setActionError(null);
    },
    onSuccess: (result) => {
      if ("cronicas" in result) {
        queryClient.setQueryData(CRONICAS_KEY, result.cronicas);
        if ("amountMf" in result) {
          void queryClient.invalidateQueries({ queryKey: ["carteira"] });
          if (!result.alreadyGranted) {
            toast(
              texts.experiencias.cronicas.claimSuccess(formatFaisca(result.amountMf)),
              "success",
            );
          }
        } else if ("ouroGanho" in result && !result.alreadyGranted) {
          toast(texts.experiencias.cronicas.claimMissionSuccess(result.ouroGanho), "success");
        }
        return;
      }
      queryClient.setQueryData(CRONICAS_KEY, result);
    },
    onError: (error) => {
      setActionError(cronicasActionErrorMessage(error));
      void queryClient.invalidateQueries({ queryKey: CRONICAS_KEY });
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
    return queryClient.getQueryData<CronicasState>(CRONICAS_KEY)?.version ?? 0;
  }

  function runAction(
    key: CronicasActionKey,
    request: () => Promise<
      CronicasState | ExperienciasCronicasResgateMissao | ExperienciasCronicasResgateEmissao
    >,
  ) {
    if (action.isPending || pendingAction !== null) return;
    action.mutate({ key, run: request });
  }

  function start(classe: CronicasClasseId) {
    runAction(`iniciar:${classe}`, () => experienciasApi.cronicas.start(version(), classe));
  }

  function spendAttribute(atributo: CronicasAtributoId) {
    runAction(`atributo:${atributo}`, () =>
      experienciasApi.cronicas.spendAttribute(version(), atributo),
    );
  }

  function startExpedition(zona: CronicasZonaId, apostaOuro: number) {
    runAction(`expedicao:${zona}`, () =>
      experienciasApi.cronicas.startExpedition(version(), zona, apostaOuro, apostaOuro > 0),
    );
  }

  function act(acao: CronicasAcao, itemId?: CronicasItemId) {
    const key: CronicasActionKey =
      acao === "item" && itemId ? `acao:item:${itemId}` : `acao:${acao}`;
    runAction(key, () =>
      itemId
        ? experienciasApi.cronicas.action(version(), acao, itemId)
        : experienciasApi.cronicas.action(version(), acao),
    );
  }

  function rest() {
    runAction("descansar", () => experienciasApi.cronicas.rest(version()));
  }

  function equip(itemId: CronicasItemId) {
    runAction(`equipar:${itemId}`, () => experienciasApi.cronicas.equip(version(), itemId));
  }

  function unequip(slot: CronicasSlotId) {
    runAction(`desequipar:${slot}`, () => experienciasApi.cronicas.unequip(version(), slot));
  }

  function buy(itemId: CronicasItemId) {
    runAction(`comprar:${itemId}`, () => experienciasApi.cronicas.buy(version(), itemId));
  }

  function craft(receitaId: CronicasReceitaId) {
    runAction(`forjar:${receitaId}`, () => experienciasApi.cronicas.craft(version(), receitaId));
  }

  function claimMission(missaoId: CronicasMissaoId) {
    runAction(`missao:${missaoId}`, () =>
      experienciasApi.cronicas.claimMission(version(), missaoId),
    );
  }

  function claimAchievement(conquistaId: CronicasConquistaId) {
    runAction(`conquista:${conquistaId}`, () =>
      experienciasApi.cronicas.claimAchievement(version(), conquistaId),
    );
  }

  function claimDaily() {
    runAction("diaria", () => experienciasApi.cronicas.claimDaily(version()));
  }

  function buyCosmetic(itemId: string) {
    if (purchase.isPending || pendingShopItem !== null) return;
    purchase.mutate(itemId);
  }

  const ownedIds = new Set(shopOwned.data?.owned ?? []);
  const shopItems: ExperienciasLojaItem[] = (shopCatalog.data?.items ?? []).flatMap((item) => {
    if (item.game !== "cronicas") return [];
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
      <CronicasRpg
        loading={authenticated && cronicas.isPending}
        loadError={authenticated && cronicas.isError}
        onRetryLoad={() => void cronicas.refetch()}
        state={cronicas.data ?? null}
        pendingAction={pendingAction}
        actionError={actionError}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled(!soundEnabled)}
        backHref="/experiencias"
        walletHref="/carteira"
        walletLabel={walletLabel}
        onStart={start}
        onSpendAttribute={spendAttribute}
        onStartExpedition={startExpedition}
        onAction={act}
        onRest={rest}
        onEquip={equip}
        onUnequip={unequip}
        onBuy={buy}
        onCraft={craft}
        onClaimMission={claimMission}
        onClaimAchievement={claimAchievement}
        onClaimDaily={claimDaily}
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
