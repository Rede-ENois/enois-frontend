import { texts } from "@/texts";
import type { LojaCatalogCollection } from "@/types/components/wallet/loja-catalog-collection";
import type { LojaCatalogItem } from "@/types/components/wallet/loja-catalog-item";
import type { LojaCatalogLook } from "@/types/components/wallet/loja-catalog-look";
import type { LookCostSummary } from "@/types/components/wallet/look-cost-summary";
import type { StoreFilters } from "@/types/components/wallet/store-filters";
import type { StoreSort } from "@/types/components/wallet/store-sort";
import type {
  CosmeticKind,
  CosmeticShopCollection,
  CosmeticShopItem,
} from "@rede-enois/design-system/domain";
import { COSMETIC_KINDS, cardTheme, lookMissing } from "@rede-enois/design-system/domain";

export const CLASSICS_COLLECTION = "CLASSICS";
export const ALL_COLLECTION = "ALL";

export function itemStatus(
  item: Pick<CosmeticShopItem, "owned" | "equipped" | "purchasable" | "available">,
): "equipped" | "owned" | "available" | "unavailable" | "reward" {
  if (item.owned && item.equipped) return "equipped";
  if (item.owned) return "owned";
  if (!item.purchasable) return "reward";
  if (!item.available) return "unavailable";
  return "available";
}

export function onSale(items: readonly LojaCatalogItem[]): LojaCatalogItem[] {
  return items.filter((item) => item.available || Boolean(item.owned));
}

export function availableCollections(
  collections: readonly LojaCatalogCollection[],
): LojaCatalogCollection[] {
  return collections.filter((collection) => collection.available);
}

export function collectionOptions(
  collections: readonly LojaCatalogCollection[],
  items: readonly LojaCatalogItem[],
): { id: string; name: string }[] {
  const options = availableCollections(collections).map((collection) => ({
    id: collection.id,
    name: collection.name,
  }));
  if (items.some((item) => item.collection === null)) {
    options.push({ id: CLASSICS_COLLECTION, name: "Clássicos" });
  }
  return options;
}

export function collectionName(
  collections: readonly CosmeticShopCollection[],
  collectionId: string | null,
): string {
  if (collectionId === null) return texts.frameShop.store.classics;
  return collections.find((collection) => collection.id === collectionId)?.name ?? "";
}

export function sortItems<T extends LojaCatalogItem>(items: readonly T[], sort: StoreSort): T[] {
  const copy = [...items];
  switch (sort) {
    case "name":
      return copy.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    case "price-asc":
      return copy.sort((a, b) => (a.priceMf ?? 0) - (b.priceMf ?? 0));
    case "price-desc":
      return copy.sort((a, b) => (b.priceMf ?? 0) - (a.priceMf ?? 0));
    case "newest":
      return copy.sort((a, b) => (b.releaseOrder ?? 0) - (a.releaseOrder ?? 0));
    default:
      return copy;
  }
}

export function filterItems(
  items: readonly LojaCatalogItem[],
  collections: readonly CosmeticShopCollection[],
  filters: StoreFilters,
): LojaCatalogItem[] {
  const text = filters.query.trim().toLocaleLowerCase("pt-BR");
  const filtered = items.filter((item) => {
    if (filters.kind !== "ALL" && item.kind !== filters.kind) return false;
    if (filters.collection === CLASSICS_COLLECTION && item.collection !== null) return false;
    if (
      filters.collection !== ALL_COLLECTION &&
      filters.collection !== CLASSICS_COLLECTION &&
      item.collection !== filters.collection
    ) {
      return false;
    }
    if (!text) return true;
    const name = collectionName(collections, item.collection);
    return `${item.name} ${item.description} ${name}`.toLocaleLowerCase("pt-BR").includes(text);
  });
  return sortItems(filtered, filters.sort);
}

export function countItemsByKind(
  items: readonly LojaCatalogItem[],
): Record<CosmeticKind | "ALL", number> {
  const counts = { ALL: items.length } as Record<CosmeticKind | "ALL", number>;
  for (const kind of COSMETIC_KINDS) counts[kind] = 0;
  for (const item of items) counts[item.kind] += 1;
  return counts;
}

export function hasPreviewArt(item: Pick<CosmeticShopItem, "id" | "kind">): boolean {
  switch (item.kind) {
    case "CARD_THEME":
      return Boolean(cardTheme(item.id));
    case "FRAME":
    case "NAME_STYLE":
    case "GARDEN":
      return true;
    default:
      return true;
  }
}

export function lookGroups(
  look: { items: string[] },
  itemsById: ReadonlyMap<string, LojaCatalogItem>,
): { kind: CosmeticKind; items: LojaCatalogItem[] }[] {
  const pieces = look.items
    .map((id) => itemsById.get(id))
    .filter((item): item is LojaCatalogItem => item !== undefined);
  return COSMETIC_KINDS.map((kind) => ({
    kind,
    items: pieces.filter((item) => item.kind === kind),
  })).filter((group) => group.items.length > 0);
}

export function lookCostSummary(
  look: LojaCatalogLook,
  itemsById: ReadonlyMap<string, LojaCatalogItem>,
): LookCostSummary {
  const known = look.items
    .map((id) => itemsById.get(id))
    .filter((item): item is LojaCatalogItem => Boolean(item));
  const owned = known.filter((item) => Boolean(item.owned)).length;
  const allHaveRealPrice =
    known.length === look.items.length && known.every((item) => typeof item.priceMf === "number");
  const missingCostMf = allHaveRealPrice
    ? known.reduce((sum, item) => (item.owned ? sum : sum + (item.priceMf ?? 0)), 0)
    : undefined;
  const priceMf = typeof look.priceMf === "number" ? look.priceMf : undefined;
  const economyMf =
    !look.owned && priceMf !== undefined && missingCostMf !== undefined && missingCostMf > priceMf
      ? missingCostMf - priceMf
      : undefined;
  return {
    pieces: known.length,
    owned: look.owned ? known.length : owned,
    missing: look.owned
      ? 0
      : lookMissing(look, itemsById as ReadonlyMap<string, CosmeticShopItem>).length,
    priceMf,
    missingCostMf,
    economyMf,
  };
}

export function itemPriceMf(item: Pick<LojaCatalogItem, "priceMf">): number | undefined {
  return typeof item.priceMf === "number" ? item.priceMf : undefined;
}

export type { LojaCatalogCollection };
