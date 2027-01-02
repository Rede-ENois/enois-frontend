import { useEffect, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { hydrateExperiencias, useExperienciasStore } from "@/stores/experiencias.store";
import { texts } from "@/texts";
import type { ExperienciasLojaMinhas } from "@/types/experiencias/experiencias-loja-minhas";
import type { ExperienciasTavernaResgate } from "@/types/experiencias/experiencias-taverna-resgate";
import type {
  ExperienciasLojaItem,
  TavernaActionKey,
  TavernaFuncionarioId,
  TavernaMelhoriaId,
  TavernaObjetivoId,
  TavernaState,
} from "@rede-enois/design-system/domain";
import { ExperienciasLoja, TavernaIdle } from "@rede-enois/design-system/domain";
import { useToast } from "@rede-enois/design-system/ui";

import { experienciasApi } from "@/lib/api/experiencias";
import { walletApi } from "@/lib/api/wallet";
import { lojaErrorMessage } from "@/lib/experiencias/loja-error";
import { tavernaActionErrorMessage } from "@/lib/experiencias/taverna-error";
import { formatFaisca } from "@/lib/faisca";
import { useIsAuthenticated } from "@/lib/use-auth";

const TAVERNA_KEY = ["experiencias", "taverna"] as const;
const LOJA_OWNED_KEY = ["experiencias", "loja", "minhas"] as const;
const LOJA_ITEM_TEXTS: Record<string, { name: string; description: string }> =
  texts.experiencias.loja.itens;

/** Página da Taverna Idle: estado/ações versionados, carteira, loja cosmética e erros do servidor. */
export function ExperienciasTavernaPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const authenticated = useIsAuthenticated();
  const soundEnabled = useExperienciasStore((state) => state.soundEnabled);
  const setSoundEnabled = useExperienciasStore((state) => state.setSoundEnabled);
  const [pendingAction, setPendingAction] = useState<TavernaActionKey | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingShopItem, setPendingShopItem] = useState<string | null>(null);
  const [shopError, setShopError] = useState<string | null>(null);
  const [shopMessage, setShopMessage] = useState<string | null>(null);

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

  function buyCosmetic(itemId: string) {
    if (purchase.isPending || pendingShopItem !== null) return;
    purchase.mutate(itemId);
  }

  const ownedIds = new Set(shopOwned.data?.owned ?? []);
  const shopItems: ExperienciasLojaItem[] = (shopCatalog.data?.items ?? []).flatMap((item) => {
    if (item.game !== "taverna") return [];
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
