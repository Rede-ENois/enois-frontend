import { useMemo, useState } from "react";

import { texts } from "@/texts";
import type { LojaItem } from "@/types/application/loja/loja-item";
import type { ProfileCardData } from "@rede-enois/design-system/domain";
import { COSMETIC_KINDS, type CosmeticKind } from "@rede-enois/design-system/domain";
import { Button, LoadingState } from "@rede-enois/design-system/ui";
import { PackageOpen } from "lucide-react";

import { formatFaisca } from "@/lib/faisca";
import { cn } from "@/lib/utils";

import { EquippedItemBadge, OwnedItemBadge, ProductPreview } from "./store-catalog-views";

const myItems = texts.frameShop.myItems;

export function OwnedItemsView({
  items,
  user,
  loading,
  error,
  actionPending,
  busy,
  onRetry,
  onEquip,
  onUnequip,
  onGoToStore,
}: {
  items: LojaItem[] | undefined;
  user: ProfileCardData;
  loading: boolean;
  error: boolean;
  actionPending: boolean;
  busy: (id: string) => boolean;
  onRetry: () => void;
  onEquip: (id: string) => void;
  onUnequip: (id: string) => void;
  onGoToStore?: () => void;
}) {
  const [filter, setFilter] = useState<CosmeticKind | "ALL">("ALL");

  const owned = useMemo(
    () => (items ?? []).filter((item): boolean => Boolean(item.owned)),
    [items],
  );
  const counts = useMemo(() => {
    const result = new Map<CosmeticKind, number>();
    for (const kind of COSMETIC_KINDS) result.set(kind, 0);
    for (const item of owned) result.set(item.kind, (result.get(item.kind) ?? 0) + 1);
    return result;
  }, [owned]);
  const active = owned.filter(
    (item) => Boolean(item.equipped) && (filter === "ALL" || item.kind === filter),
  );
  const rest = owned.filter((item) => !item.equipped && (filter === "ALL" || item.kind === filter));
  const groups = COSMETIC_KINDS.map((kind): [CosmeticKind, LojaItem[]] => [
    kind,
    rest.filter((item) => item.kind === kind),
  ]).filter(([, list]) => list.length > 0);

  if (loading) return <LoadingState />;
  if (error) {
    return (
      <div className="rounded-2xl border border-border-soft bg-surface-card p-6 text-sm text-text-subtle">
        <p>{myItems.loadError}</p>

        <Button size="sm" variant="outline" className="mt-3 rounded-full" onClick={onRetry}>
          {myItems.retry}
        </Button>
      </div>
    );
  }
  if (owned.length === 0) {
    return (
      <div className="rounded-2xl border border-border-soft bg-surface-card p-6 text-sm text-text-subtle">
        <PackageOpen className="mb-2 h-6 w-6 text-primary" aria-hidden />

        <p>{myItems.empty}</p>
        {onGoToStore ? (
          <Button size="sm" className="mt-3 rounded-full" onClick={onGoToStore}>
            {myItems.emptyCta}
          </Button>
        ) : null}
      </div>
    );
  }

  const card = (item: LojaItem) => {
    const shopItem = {
      ...item,
      priceLabel: formatFaisca(item.priceMf),
    };
    return (
      <li
        key={item.id}
        data-item-id={item.id}
        className={cn(
          "flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-surface-card transition hover:border-primary/40 hover:shadow-sm",
          item.equipped ? "border-primary/50 ring-1 ring-primary/20" : "border-border-soft",
        )}
      >
        <ProductPreview item={shopItem} user={user} />

        <div className="flex flex-1 flex-col gap-2 p-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-text-subtle">
              {myItems.kinds[item.kind] ?? item.kind}
            </span>
            {item.equipped ? <EquippedItemBadge /> : <OwnedItemBadge />}
          </div>

          <h3 className="break-words text-sm font-semibold leading-snug text-text-strong">
            {item.name}
          </h3>

          <p className="line-clamp-2 break-words text-xs leading-relaxed text-text-subtle">
            {item.description}
          </p>

          <Button
            size="sm"
            variant={item.equipped ? "outline" : "default"}
            className="mt-auto w-full rounded-full"
            disabled={actionPending || busy(item.id)}
            onClick={() => (item.equipped ? onUnequip(item.id) : onEquip(item.id))}
          >
            {item.equipped ? myItems.unequip : myItems.equip}
          </Button>
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-text-strong">{myItems.ownedTitle}</h2>

          <p className="text-sm text-text-subtle">
            {myItems.summary(owned.length, owned.filter((item) => item.equipped).length)}
          </p>
        </div>
      </header>

      <div role="group" aria-label={myItems.filterLabel} className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={filter === "ALL"}
          onClick={() => setFilter("ALL")}
          className={cn(
            "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            filter === "ALL"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border-soft bg-surface-card text-text-subtle hover:border-primary/50 hover:text-text-strong",
          )}
        >
          <>{myItems.allFilter}</>

          <span className="text-xs opacity-70">{owned.length}</span>
        </button>
        {COSMETIC_KINDS.filter((kind) => (counts.get(kind) ?? 0) > 0).map((kind) => (
          <button
            key={kind}
            type="button"
            aria-pressed={filter === kind}
            onClick={() => setFilter(kind)}
            className={cn(
              "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              filter === kind
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border-soft bg-surface-card text-text-subtle hover:border-primary/50 hover:text-text-strong",
            )}
          >
            <>{myItems.kinds[kind] ?? kind}</>

            <span className="text-xs opacity-70">{counts.get(kind) ?? 0}</span>
          </button>
        ))}
      </div>

      {active.length > 0 ? (
        <section aria-labelledby="my-items-active" className="space-y-3">
          <header>
            <h2
              id="my-items-active"
              className="text-sm font-semibold uppercase tracking-widest text-text-subtle"
            >
              {myItems.activeTitle}
            </h2>

            <p className="mt-1 text-xs text-text-subtle">{myItems.activeHint}</p>
          </header>

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {active.map(card)}
          </ul>
        </section>
      ) : null}

      {groups.length > 0 ? (
        <section aria-labelledby="my-items-rest" className="space-y-4">
          <h2
            id="my-items-rest"
            className="text-sm font-semibold uppercase tracking-widest text-text-subtle"
          >
            {myItems.restTitle}
          </h2>

          {groups.map(([kind, list]) => (
            <div key={kind} className="space-y-2.5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-text-strong">
                <span>{myItems.kinds[kind] ?? kind}</span>

                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-text-subtle">
                  {list.length}
                </span>
              </h3>

              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {list.map(card)}
              </ul>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}
