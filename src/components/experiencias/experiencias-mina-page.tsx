import { useEffect, useRef, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { hydrateExperiencias, useExperienciasStore } from "@/stores/experiencias.store";
import { texts } from "@/texts";
import type { ExperienciasLojaMinhas } from "@/types/experiencias/experiencias-loja-minhas";
import type { ExperienciasMinaResgate } from "@/types/experiencias/experiencias-mina-resgate";
import type {
  ExperienciasLojaItem,
  MinaActionKey,
  MinaMarcoId,
  MinaMelhoriaId,
  MinaState,
} from "@rede-enois/design-system/domain";
import { ExperienciasLoja, MinaIdle } from "@rede-enois/design-system/domain";
import { useToast } from "@rede-enois/design-system/ui";

import { experienciasApi } from "@/lib/api/experiencias";
import { walletApi } from "@/lib/api/wallet";
import { lojaErrorMessage } from "@/lib/experiencias/loja-error";
import { minaActionErrorMessage } from "@/lib/experiencias/mina-error";
import { formatFaisca } from "@/lib/faisca";
import { useIsAuthenticated } from "@/lib/use-auth";

const MINA_KEY = ["experiencias", "mina"] as const;
const LOJA_OWNED_KEY = ["experiencias", "loja", "minhas"] as const;
const LOJA_ITEM_TEXTS: Record<string, { name: string; description: string }> =
  texts.experiencias.loja.itens;
const MAX_CLIQUES = 25;

/** Página da Mina Infinita: cliques em lote versionados, ações, chefes, marcos, carteira e loja. */
export function ExperienciasMinaPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const authenticated = useIsAuthenticated();
  const soundEnabled = useExperienciasStore((state) => state.soundEnabled);
  const setSoundEnabled = useExperienciasStore((state) => state.setSoundEnabled);
  const [pendingAction, setPendingAction] = useState<MinaActionKey | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingShopItem, setPendingShopItem] = useState<string | null>(null);
  const [shopError, setShopError] = useState<string | null>(null);
  const [shopMessage, setShopMessage] = useState<string | null>(null);
  const clickRef = useRef({ mine: 0, boss: 0, flushing: false });
  const actionBusyRef = useRef(false);

  useEffect(() => {
    hydrateExperiencias();
  }, []);

  const mina = useQuery({
    queryKey: MINA_KEY,
    queryFn: () => experienciasApi.mina.state(),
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

  async function flushClicks() {
    if (clickRef.current.flushing) return;
    clickRef.current.flushing = true;
    try {
      while (clickRef.current.mine > 0 || clickRef.current.boss > 0) {
        for (let i = 0; i < 60 && actionBusyRef.current; i += 1) {
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
        const kind = clickRef.current.mine > 0 ? "mine" : "boss";
        const available = kind === "mine" ? clickRef.current.mine : clickRef.current.boss;
        const cliques = Math.min(MAX_CLIQUES, available);
        if (kind === "mine") clickRef.current.mine -= cliques;
        else clickRef.current.boss -= cliques;
        setPendingAction(kind === "mine" ? "minerar" : "golpear");
        const version = queryClient.getQueryData<MinaState>(MINA_KEY)?.version ?? 0;
        try {
          const next =
            kind === "mine"
              ? await experienciasApi.mina.mine(version, cliques)
              : await experienciasApi.mina.hitBoss(version, cliques);
          queryClient.setQueryData(MINA_KEY, next);
          setActionError(null);
        } catch (error) {
          setActionError(minaActionErrorMessage(error));
          clickRef.current.mine = 0;
          clickRef.current.boss = 0;
          void queryClient.invalidateQueries({ queryKey: MINA_KEY });
          break;
        }
      }
    } finally {
      clickRef.current.flushing = false;
      setPendingAction(null);
    }
  }

  function queueMine(cliques: number) {
    if (cliques <= 0) return;
    clickRef.current.mine += cliques;
    void flushClicks();
  }

  function queueBoss(cliques: number) {
    if (cliques <= 0) return;
    clickRef.current.boss += cliques;
    void flushClicks();
  }

  const action = useMutation({
    mutationFn: async (input: {
      key: MinaActionKey;
      run: () => Promise<MinaState | ExperienciasMinaResgate>;
    }) => input.run(),
    onMutate: (input) => {
      actionBusyRef.current = true;
      setPendingAction(input.key);
      setActionError(null);
    },
    onSuccess: (result) => {
      if ("mina" in result) {
        queryClient.setQueryData(MINA_KEY, result.mina);
        void queryClient.invalidateQueries({ queryKey: ["carteira"] });
        if (!result.alreadyGranted) {
          toast(texts.experiencias.mina.claimSuccess(formatFaisca(result.amountMf)), "success");
        }
        return;
      }
      queryClient.setQueryData(MINA_KEY, result);
    },
    onError: (error) => {
      setActionError(minaActionErrorMessage(error));
      void queryClient.invalidateQueries({ queryKey: MINA_KEY });
    },
    onSettled: () => {
      actionBusyRef.current = false;
      setPendingAction(null);
    },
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
    return queryClient.getQueryData<MinaState>(MINA_KEY)?.version ?? 0;
  }

  function runAction(
    key: MinaActionKey,
    request: () => Promise<MinaState | ExperienciasMinaResgate>,
  ) {
    if (action.isPending || clickRef.current.flushing || pendingAction !== null) return;
    action.mutate({ key, run: request });
  }

  function improve(id: MinaMelhoriaId) {
    runAction(`melhorar:${id}`, () => experienciasApi.mina.improve(version(), id));
  }

  function dig() {
    runAction("escavar", () => experienciasApi.mina.dig(version()));
  }

  function claim(id: MinaMarcoId) {
    runAction(`resgatar:${id}`, () => experienciasApi.mina.claim(version(), id));
  }

  function buyCosmetic(itemId: string) {
    if (purchase.isPending || pendingShopItem !== null) return;
    purchase.mutate(itemId);
  }

  const ownedIds = new Set(shopOwned.data?.owned ?? []);
  const shopItems: ExperienciasLojaItem[] = (shopCatalog.data?.items ?? []).flatMap((item) => {
    if (item.game !== "mina") return [];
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
      <MinaIdle
        loading={authenticated && mina.isPending}
        loadError={authenticated && mina.isError}
        onRetryLoad={() => void mina.refetch()}
        state={mina.data ?? null}
        pendingAction={pendingAction}
        actionError={actionError}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled(!soundEnabled)}
        backHref="/experiencias"
        walletHref="/carteira"
        walletLabel={walletLabel}
        onMine={queueMine}
        onHitBoss={queueBoss}
        onImprove={improve}
        onDig={dig}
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
