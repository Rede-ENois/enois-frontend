import { type CSSProperties, useId, useMemo, useState } from "react";

import { texts } from "@/texts";
import type { CapaEmHtml } from "@/types/components/wallet/capa-em-html";
import type { CosmeticCatalogProps } from "@/types/components/wallet/cosmetic-catalog-props";
import type { LojaCatalogCollection } from "@/types/components/wallet/loja-catalog-collection";
import type { LojaCatalogItem } from "@/types/components/wallet/loja-catalog-item";
import type { LojaCatalogLook } from "@/types/components/wallet/loja-catalog-look";
import type { LookCostSummary } from "@/types/components/wallet/look-cost-summary";
import type { StoreFilters } from "@/types/components/wallet/store-filters";
import type { StorePurchaseRequest } from "@/types/components/wallet/store-purchase-request";
import type { StoreSection } from "@/types/components/wallet/store-section";
import type { StoreSort } from "@/types/components/wallet/store-sort";
import { useMessages } from "@rede-enois/design-system";
import {
  COSMETIC_KINDS,
  CosmeticItemArt,
  type CosmeticKind,
  type CosmeticTryOn,
  EMPTY_TRY_ON,
  LookScene,
  Nameplate,
  ProfileCard,
  type ProfileCardData,
  StyledName,
  type StyledNameProps,
  UserAvatar,
  UserBadges,
  albumPage,
  cardTheme,
  completedCollections,
  previewProfile,
  toggleTryItem,
  tryLook,
} from "@rede-enois/design-system/domain";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  LoadingState,
} from "@rede-enois/design-system/ui";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Eraser,
  Eye,
  ImageOff,
  Layers,
  Package,
  Palette,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
} from "lucide-react";

import { formatFaisca } from "@/lib/faisca";
import {
  ALL_COLLECTION,
  CLASSICS_COLLECTION,
  availableCollections,
  collectionName,
  collectionOptions,
  countItemsByKind,
  filterItems,
  hasPreviewArt,
  itemPriceMf,
  itemStatus,
  lookCostSummary,
  lookGroups,
  onSale,
  sortItems,
} from "@/lib/store-catalog";
import { cn } from "@/lib/utils";

import { BannerHtmlFrame } from "@/components/banner-html-frame";

const PAGE_SIZE = 24;
const LOOK_PAGE_SIZE = 12;

const KIND_LABEL: Record<CosmeticKind, string> = texts.frameShop.store.kinds;

const SECTIONS: StoreSection[] = ["destaques", "looks", "colecoes", "todas", "novidades"];

function sectionLabel(section: StoreSection): string {
  return texts.frameShop.store[section];
}

function formatPrice(label: string): string {
  const trimmed = label.trim();
  if (!trimmed) return "—";
  return /faísca/i.test(trimmed) ? trimmed : `${trimmed} faíscas`;
}

function StatePill({ state }: { state: ReturnType<typeof itemStatus> }) {
  const label = texts.frameShop.store.product.status[state] ?? state;
  const tone =
    state === "equipped"
      ? "bg-primary-soft text-primary-text"
      : state === "owned"
        ? "bg-surface-2 text-text-subtle"
        : state === "available"
          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          : "bg-amber-500/10 text-amber-700 dark:text-amber-300";
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium",
        tone,
      )}
    >
      {label}
    </span>
  );
}

export function OwnedItemBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-text-subtle">
      <Check className="h-3 w-3" aria-hidden />

      <>{texts.frameShop.store.product.owned}</>
    </span>
  );
}

export function EquippedItemBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary-text">
      <Sparkles className="h-3 w-3" aria-hidden />

      <>{texts.frameShop.store.product.equipped}</>
    </span>
  );
}

export function SparkBalance({
  balanceMf,
  items,
}: {
  balanceMf?: number | null;
  items: readonly LojaCatalogItem[];
}) {
  const owned = items.filter((item) => item.owned).length;
  const equipped = items.filter((item) => item.equipped).length;
  return (
    <section className="surface-card flex flex-col gap-3 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-text-subtle">
          <Sparkles className="h-4 w-4 text-primary" aria-hidden />

          <>{texts.wallet.title}</>
        </p>

        <p className="text-xs text-text-subtle">
          {owned === 0
            ? texts.frameShop.myItems.empty
            : texts.frameShop.myItems.summary(owned, equipped)}
        </p>
      </div>

      <p className="break-words text-3xl font-semibold tracking-tight text-text-strong">
        {balanceMf === null || balanceMf === undefined ? "—" : formatFaisca(balanceMf)}
      </p>

      <p className="flex items-start gap-2 text-xs leading-relaxed text-text-subtle">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />

        <span>{texts.wallet.notice}</span>
      </p>
    </section>
  );
}

export function StoreHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="surface-card relative overflow-hidden p-5 sm:p-6">
      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />

      <div className="relative flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-medium text-primary-text">
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden />

            <>{texts.frameShop.title}</>
          </span>
        </div>

        <h2 className="text-2xl font-semibold tracking-tight text-text-strong">
          {texts.frameShop.storeTab}
        </h2>

        <p className="max-w-2xl text-sm text-text-subtle">{texts.cosmetics.shop.allDescription}</p>
        {children}
      </div>
    </header>
  );
}

export function StoreNavigation({
  section,
  onChange,
}: {
  section: StoreSection;
  onChange: (section: StoreSection) => void;
}) {
  return (
    <nav aria-label={texts.frameShop.store.sectionsLabel} className="min-w-0">
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label={texts.frameShop.store.sectionsLabel}
      >
        {SECTIONS.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={section === item}
            onClick={() => onChange(item)}
            className={cn(
              "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              section === item
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border-soft bg-surface-card text-text-subtle hover:border-primary/50 hover:text-text-strong",
            )}
          >
            {item === "destaques" ? <Sparkles className="h-4 w-4" aria-hidden /> : null}
            {item === "looks" ? <Palette className="h-4 w-4" aria-hidden /> : null}
            {item === "colecoes" ? <Layers className="h-4 w-4" aria-hidden /> : null}
            {item === "todas" ? <Package className="h-4 w-4" aria-hidden /> : null}
            {item === "novidades" ? <Clock className="h-4 w-4" aria-hidden /> : null}
            <>{sectionLabel(item)}</>
          </button>
        ))}
      </div>
    </nav>
  );
}

function PreviewFallback({ name }: { name: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border-soft bg-surface-1/70 p-3 text-center text-text-subtle">
      <ImageOff className="h-7 w-7" aria-hidden />

      <p className="max-w-full break-words text-xs font-medium">{name}</p>

      <p className="text-[11px] leading-snug">{texts.frameShop.store.product.previewUnavailable}</p>
    </div>
  );
}

export function ProductPreview({
  item,
  user,
  large = false,
}: {
  item: LojaCatalogItem;
  user: ProfileCardData;
  large?: boolean;
}) {
  const hasArt = hasPreviewArt(item);
  return (
    <div
      className={cn(
        "relative flex w-full items-center justify-center overflow-hidden bg-surface-1",
        large
          ? "loja-preview--large aspect-[16/9] rounded-2xl p-4"
          : "aspect-[4/3] rounded-t-2xl p-3",
        item.kind === "BANNER" ? "p-0" : "",
      )}
    >
      {hasArt ? (
        <div
          className={cn(
            "flex items-center justify-center",
            item.kind === "BANNER" ? "h-full w-full" : "max-h-full max-w-full",
          )}
        >
          <CosmeticItemArt item={item} user={user} variant="stage" />
        </div>
      ) : (
        <PreviewFallback name={item.name} />
      )}
    </div>
  );
}

export function StoreSearch({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const messages = useMessages().cosmeticShop;
  return (
    <label className="relative block min-w-0">
      <span className="sr-only">{messages.searchLabel}</span>

      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-subtle"
        aria-hidden
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={messages.searchLabel}
        placeholder={messages.search}
        className="h-11 w-full rounded-xl border border-border-soft bg-surface-card pl-9 pr-3 text-sm text-text-strong outline-none transition placeholder:text-text-subtle focus:border-primary focus-visible:ring-2 focus-visible:ring-ring"
      />
    </label>
  );
}

export function StoreCategoryFilter({
  items,
  collections,
  filters,
  onChange,
  onClear,
}: {
  items: readonly LojaCatalogItem[];
  collections: readonly LojaCatalogCollection[];
  filters: StoreFilters;
  onChange: (patch: Partial<StoreFilters>) => void;
  onClear: () => void;
}) {
  const options = collectionOptions(collections, items);
  const counts = countItemsByKind(items);
  const sorts: StoreSort[] = ["relevance", "name", "price-asc", "price-desc", "newest"];
  const activeCount =
    (filters.query.trim() ? 1 : 0) +
    (filters.kind !== "ALL" ? 1 : 0) +
    (filters.collection !== ALL_COLLECTION ? 1 : 0) +
    (filters.sort !== "relevance" ? 1 : 0);
  const selectClass =
    "h-10 w-full rounded-xl border border-border-soft bg-surface-card px-3 text-sm text-text-strong outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <div className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4">
      <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <StoreSearch value={filters.query} onChange={(query) => onChange({ query })} />

        <label className="block min-w-0 space-y-1">
          <span className="text-[11px] font-medium text-text-subtle">
            {texts.frameShop.store.filters.collection}
          </span>

          <select
            aria-label={texts.frameShop.store.filters.collection}
            value={filters.collection}
            onChange={(event) => onChange({ collection: event.target.value })}
            className={selectClass}
          >
            <option value={ALL_COLLECTION}>{texts.frameShop.store.filters.all}</option>
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block min-w-0 space-y-1">
          <span className="text-[11px] font-medium text-text-subtle">
            {texts.frameShop.store.filters.category}
          </span>

          <select
            aria-label={texts.frameShop.store.product.category}
            value={filters.kind}
            onChange={(event) => onChange({ kind: event.target.value as CosmeticKind | "ALL" })}
            className={selectClass}
          >
            <option value="ALL">{`${texts.frameShop.store.filters.all} (${counts.ALL})`}</option>
            {COSMETIC_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {`${KIND_LABEL[kind]} (${counts[kind]})`}
              </option>
            ))}
          </select>
        </label>

        <label className="block min-w-0 space-y-1">
          <span className="text-[11px] font-medium text-text-subtle">
            {texts.frameShop.store.filters.sort}
          </span>

          <select
            aria-label={texts.frameShop.store.filters.sort}
            value={filters.sort}
            onChange={(event) => onChange({ sort: event.target.value as StoreSort })}
            className={selectClass}
          >
            {sorts.map((sort) => (
              <option key={sort} value={sort}>
                {texts.frameShop.store.filters.sorts[sort]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {activeCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-subtle">
          <span className="inline-flex items-center gap-1.5">
            <Tag className="h-3.5 w-3.5" aria-hidden />

            <>{texts.frameShop.store.filters.active(activeCount)}</>
          </span>

          <Button size="sm" variant="outline" className="rounded-full" onClick={onClear}>
            {texts.frameShop.store.filters.clear}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function ProductCard({
  item,
  collectionLabel,
  user,
  actionPending,
  onDetails,
  onBuy,
  onEquip,
  onUnequip,
}: {
  item: LojaCatalogItem;
  collectionLabel: string;
  user: ProfileCardData;
  actionPending: boolean;
  onDetails: () => void;
  onBuy: () => void;
  onEquip: () => void;
  onUnequip: () => void;
}) {
  const state = itemStatus(item);
  return (
    <li
      data-item-id={item.id}
      className={cn(
        "loja-item group flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-surface-card transition hover:border-primary/40 hover:shadow-sm",
        state === "equipped" ? "border-primary/50 ring-1 ring-primary/20" : "border-border-soft",
      )}
    >
      <button
        type="button"
        onClick={onDetails}
        aria-label={texts.frameShop.store.product.viewDetails(item.name)}
        className="loja-item__stage relative block w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ProductPreview item={item} user={user} />

        <span className="loja-item__kind absolute left-3 top-3 rounded-full bg-surface-card/95 px-2.5 py-0.5 text-[11px] font-medium text-text-subtle shadow-sm backdrop-blur">
          {KIND_LABEL[item.kind]}
        </span>
        {state === "equipped" ? (
          <span className="loja-item__tag absolute right-3 top-3">
            <EquippedItemBadge />
          </span>
        ) : state === "owned" ? (
          <span className="loja-item__tag absolute right-3 top-3">
            <OwnedItemBadge />
          </span>
        ) : state === "unavailable" || state === "reward" ? (
          <span className="loja-item__tag absolute right-3 top-3">
            <StatePill state={state} />
          </span>
        ) : null}
      </button>

      <div className="loja-item__body flex flex-1 flex-col gap-2 p-4">
        <div className="min-w-0 space-y-1">
          <h3 className="break-words text-sm font-semibold leading-snug text-text-strong">
            {item.name}
          </h3>

          <p className="line-clamp-2 break-words text-xs leading-relaxed text-text-subtle">
            {item.description}
          </p>
        </div>

        <div className="mt-auto space-y-2 pt-1">
          <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
            {item.purchasable ? (
              <span className="loja-price inline-flex items-center gap-1.5 text-sm font-semibold text-text-strong">
                <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />

                <>{formatPrice(item.priceLabel)}</>
              </span>
            ) : (
              <span className="loja-note text-xs font-medium text-text-subtle">
                {texts.frameShop.store.product.reward}
              </span>
            )}
            <span className="text-[11px] text-text-subtle">{collectionLabel}</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button size="sm" variant="outline" className="w-full rounded-full" onClick={onDetails}>
              {texts.frameShop.store.product.details}
            </Button>
            {state === "equipped" ? (
              <Button
                size="sm"
                variant="outline"
                className="w-full rounded-full"
                disabled={actionPending}
                onClick={onUnequip}
              >
                {texts.frameShop.store.product.unequip}
              </Button>
            ) : state === "owned" ? (
              <Button
                size="sm"
                className="w-full rounded-full"
                disabled={actionPending}
                onClick={onEquip}
              >
                {texts.frameShop.store.product.equip}
              </Button>
            ) : state === "available" ? (
              <Button
                size="sm"
                className="w-full rounded-full"
                disabled={actionPending}
                onClick={onBuy}
              >
                {texts.frameShop.store.product.buy}
              </Button>
            ) : (
              <Button size="sm" className="w-full rounded-full" disabled>
                {state === "unavailable"
                  ? texts.frameShop.store.product.unavailable
                  : texts.frameShop.store.product.reward}
              </Button>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

function LookPreview({
  look,
  collectionName: lookCollectionName,
  user,
  itemsById,
  large = false,
}: {
  look: LojaCatalogLook;
  collectionName: string;
  user: ProfileCardData;
  itemsById: ReadonlyMap<string, LojaCatalogItem>;
  large?: boolean;
}) {
  const themeId = look.items.find((id) => itemsById.get(id)?.kind === "CARD_THEME");
  const theme = cardTheme(themeId);
  const ofKind = (kind: CosmeticKind) => look.items.find((id) => itemsById.get(id)?.kind === kind);
  const nameTheme = ofKind("NAME_STYLE");
  const style = theme
    ? ({
        background: `linear-gradient(180deg, ${theme.top}, ${theme.bottom})`,
        color: theme.fg,
      } as CSSProperties)
    : undefined;
  return (
    <div
      className={cn(
        "relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden bg-gradient-to-b from-surface-2 to-surface-1 p-4",
        large ? "aspect-[4/3] rounded-2xl" : "aspect-[4/3] rounded-t-2xl",
      )}
      style={style}
    >
      <span className="pointer-events-none absolute inset-0 opacity-90">
        <LookScene lookId={look.id} />
      </span>

      <UserAvatar
        src={user.avatar}
        alt={user.name}
        frame={ofKind("FRAME")}
        className={cn("relative", large ? "size-20" : "size-16")}
      />

      <span className="relative max-w-full break-words px-2 text-center text-base font-extrabold leading-tight">
        <StyledName
          name={look.title}
          style={nameTheme ? ({ theme: nameTheme } as StyledNameProps["style"]) : null}
        />
      </span>

      <span className="relative flex items-center gap-1">
        <UserBadges badges={look.items.filter((id) => itemsById.get(id)?.kind === "BADGE")} />
      </span>

      <span className="relative line-clamp-1 max-w-full px-2 text-[11px] font-medium opacity-75">
        {lookCollectionName}
      </span>
    </div>
  );
}

export function ReadyLookCard({
  look,
  collectionName: lookCollectionName,
  user,
  itemsById,
  pending,
  actionPending,
  sectionState,
  onToggleTry,
  onToggleWear,
  onDetails,
  onBuy,
}: {
  look: LojaCatalogLook;
  collectionName: string;
  user: ProfileCardData;
  itemsById: ReadonlyMap<string, LojaCatalogItem>;
  pending: boolean;
  actionPending: boolean;
  lookPending?: string | null;
  sectionState: "idle" | "on" | "worn";
  onToggleTry: () => void;
  onToggleWear: () => void;
  onDetails: () => void;
  onBuy: () => void;
}) {
  const messages = useMessages().cosmeticShop;
  const summary = lookCostSummary(look, itemsById);
  const worn = look.owned && look.equipped === true;
  const owned = look.owned ?? summary.missing === 0;
  return (
    <li
      className={cn(
        "loja-look flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-surface-card transition",
        worn
          ? "border-growth ring-1 ring-growth/40"
          : sectionState === "on"
            ? "border-primary ring-1 ring-primary/30"
            : "border-border-soft hover:border-primary/40",
      )}
    >
      <button
        type="button"
        className="loja-look__stage block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-pressed={worn}
        aria-label={
          !owned
            ? texts.cosmetics.equipLook(look.title).replace("meu ", "")
            : worn
              ? texts.cosmetics.unequipLook(look.title)
              : texts.cosmetics.equipLook(look.title)
        }
        disabled={pending}
        onClick={() => (owned ? onToggleWear() : onToggleTry())}
      >
        <LookPreview
          look={look}
          collectionName={lookCollectionName}
          user={user}
          itemsById={itemsById}
        />
      </button>

      <div className="loja-look__foot flex flex-1 flex-col gap-3 p-4 text-sm text-text-strong">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="break-words text-xs font-medium text-text-subtle">
              {lookCollectionName}
            </span>
            {worn ? <EquippedItemBadge /> : owned ? <OwnedItemBadge /> : null}
          </div>

          <h3 className="break-words text-base font-semibold leading-snug">{look.title}</h3>

          <p className="text-xs text-text-subtle">
            {texts.cosmetics.lookPieces(summary.pieces)} ·{" "}
            {owned
              ? texts.frameShop.store.product.lookOwned
              : messages.lookDiscount(summary.missing)}
          </p>
        </div>

        <div className="mt-auto space-y-2">
          {!owned ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-strong">
                <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />

                <>{formatPrice(look.priceLabel ?? "")}</>
              </span>

              <span className="text-[11px] text-text-subtle">
                {texts.frameShop.store.product.ownedPieces(summary.owned, summary.pieces)}
              </span>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <Button size="sm" variant="outline" className="w-full rounded-full" onClick={onDetails}>
              {texts.frameShop.store.product.details}
            </Button>
            {worn ? (
              <Button
                size="sm"
                variant="outline"
                className="w-full rounded-full"
                disabled={pending || actionPending}
                onClick={onToggleWear}
              >
                {texts.frameShop.store.product.unequip}
              </Button>
            ) : owned ? (
              <Button
                size="sm"
                className="w-full rounded-full"
                disabled={pending || actionPending}
                onClick={onToggleWear}
              >
                <>{texts.cosmetics.lookWear}</>
              </Button>
            ) : (
              <Button
                size="sm"
                className="w-full rounded-full"
                disabled={pending || actionPending}
                title={messages.lookDiscount(summary.missing)}
                onClick={onBuy}
              >
                <>{texts.frameShop.store.product.buy}</>
              </Button>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

export function CollectionCard({
  collection,
  items,
  user,
  onOpenItems,
  onOpenLooks,
}: {
  collection: LojaCatalogCollection;
  items: readonly LojaCatalogItem[];
  user: ProfileCardData;
  onOpenItems: () => void;
  onOpenLooks: () => void;
}) {
  const pieces = items.filter((item) => item.collection === collection.id);
  const owned = pieces.filter((item) => item.owned).length;
  const firstLook = collection.looks[0];
  const coverTheme = firstLook
    ? cardTheme(
        firstLook.items.find((id) => pieces.find((item) => item.id === id)?.kind === "CARD_THEME"),
      )
    : undefined;
  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border-soft bg-surface-card transition hover:border-primary/40 hover:shadow-sm">
      <div
        className="relative flex min-h-36 flex-col justify-between overflow-hidden p-4"
        style={
          coverTheme
            ? ({
                background: `linear-gradient(150deg, ${coverTheme.top}, ${coverTheme.bottom})`,
                color: coverTheme.fg,
              } as CSSProperties)
            : undefined
        }
      >
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-surface-card/85 px-2.5 py-0.5 text-[11px] font-medium text-text-subtle backdrop-blur">
          <Layers className="h-3.5 w-3.5 text-primary" aria-hidden />

          <>{texts.frameShop.store.collectionPieces(pieces.length)}</>
        </span>

        <div className="min-w-0">
          <h3 className="break-words text-lg font-semibold leading-snug">{collection.name}</h3>
          {collection.dateLabel ? (
            <p className="mt-0.5 text-xs opacity-80">{collection.dateLabel}</p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-text-subtle">
          <span>{texts.frameShop.store.collectionOwned(owned, pieces.length)}</span>

          <span>{texts.frameShop.store.looksCount(collection.looks.length)}</span>
        </div>
        {pieces.length > 0 ? (
          <div className="flex items-center gap-1.5">
            {pieces.slice(0, 4).map((item) => (
              <span
                key={item.id}
                className="relative grid size-9 place-items-center overflow-hidden rounded-lg border border-border-soft bg-surface-1"
              >
                <CosmeticItemArt item={item} user={user} variant="thumb" />
              </span>
            ))}
            {pieces.length > 4 ? (
              <span className="text-xs text-text-subtle">+{pieces.length - 4}</span>
            ) : null}
          </div>
        ) : null}
        <div className="mt-auto grid grid-cols-2 gap-2">
          <Button size="sm" variant="outline" className="w-full rounded-full" onClick={onOpenItems}>
            {texts.frameShop.store.collectionViewItems}
          </Button>

          <Button
            size="sm"
            className="w-full rounded-full"
            disabled={collection.looks.length === 0}
            onClick={onOpenLooks}
          >
            {texts.frameShop.store.collectionViewLooks}
          </Button>
        </div>
      </div>
    </li>
  );
}

export function PurchaseConfirmation({
  request,
  balanceMf,
  pending,
  onCancel,
  onConfirm,
}: {
  request: StorePurchaseRequest | null;
  balanceMf?: number | null;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const priceMf = request?.priceMf;
  const insufficient =
    typeof priceMf === "number" && typeof balanceMf === "number" && balanceMf < priceMf;
  const afterMf =
    typeof priceMf === "number" && typeof balanceMf === "number" ? balanceMf - priceMf : null;
  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{texts.frameShop.store.purchase.title}</DialogTitle>

          <DialogDescription>{request?.name}</DialogDescription>
        </DialogHeader>
        {request ? (
          <div className="space-y-4 text-sm">
            <dl className="space-y-2 rounded-2xl border border-border-soft bg-surface-1 p-4">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-text-subtle">{texts.frameShop.store.purchase.product}</dt>

                <dd className="min-w-0 break-words text-right font-medium text-text-strong">
                  {request.name}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-text-subtle">{texts.frameShop.store.purchase.price}</dt>

                <dd className="inline-flex items-center gap-1 font-semibold text-primary">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden />

                  <>{formatPrice(request.priceLabel)}</>
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-text-subtle">{texts.frameShop.store.purchase.balance}</dt>

                <dd className="font-medium text-text-strong">
                  {typeof balanceMf === "number" ? formatFaisca(balanceMf) : "—"}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-text-subtle">{texts.frameShop.store.purchase.after}</dt>

                <dd
                  className={cn(
                    "font-medium",
                    insufficient ? "text-destructive" : "text-text-strong",
                  )}
                >
                  {afterMf === null ? "—" : formatFaisca(Math.max(0, afterMf))}
                </dd>
              </div>
            </dl>

            {insufficient ? (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />

                <>{texts.frameShop.store.purchase.insufficient}</>
              </p>
            ) : null}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" className="rounded-full" onClick={onCancel}>
                {texts.frameShop.store.purchase.cancel}
              </Button>

              <Button
                className="rounded-full"
                disabled={pending || insufficient}
                onClick={onConfirm}
              >
                {pending
                  ? texts.frameShop.store.purchase.pending
                  : texts.frameShop.store.purchase.confirm}
              </Button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function TryOnPanel({
  preview,
  bannerHtml,
  tryOn,
  tryingNames,
  lookTried,
  replay,
  onReplay,
  onReset,
}: {
  preview: ProfileCardData;
  bannerHtml?: CapaEmHtml;
  tryOn: CosmeticTryOn;
  tryingNames: string;
  lookTried?: string;
  replay: number;
  onReplay: () => void;
  onReset: () => void;
}) {
  const hasTryOn = tryOn.look !== null || Object.keys(tryOn.items).length > 0;
  return (
    <aside
      className="loja-tryon surface-card flex min-w-0 flex-col gap-3 rounded-2xl p-4"
      aria-label={texts.frameShop.store.product.previewLabel}
    >
      <ProfileCard
        profile={preview}
        effectReplayKey={replay}
        bannerSlot={
          bannerHtml ? (
            <BannerHtmlFrame
              html={bannerHtml.html}
              title={texts.profile.bannerHtml.frameTitle}
              allowSoundCloudPlayer={bannerHtml.allowSoundCloudPlayer}
            />
          ) : undefined
        }
      />

      <p className="loja-tryon-status text-xs leading-relaxed text-text-subtle" aria-live="polite">
        {lookTried
          ? texts.frameShop.store.tryOn.tryingLook(lookTried)
          : tryingNames
            ? texts.frameShop.store.tryOn.trying(tryingNames)
            : texts.frameShop.store.tryOn.notTrying}
      </p>

      <div className="loja-tryon-actions flex flex-wrap gap-2">
        {preview.profileEffect ? (
          <Button size="sm" variant="outline" className="rounded-full" onClick={onReplay}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />

            <>{texts.frameShop.store.tryOn.replay}</>
          </Button>
        ) : null}
        {hasTryOn ? (
          <Button size="sm" variant="outline" className="rounded-full" onClick={onReset}>
            <X className="h-3.5 w-3.5" aria-hidden />

            <>{texts.frameShop.store.tryOn.reset}</>
          </Button>
        ) : null}
      </div>

      <div className="loja-tryon-member flex items-center gap-3 rounded-xl border border-border-soft bg-surface-1 p-3">
        <UserAvatar
          src={preview.avatar}
          alt={preview.name}
          frame={preview.avatarFrame}
          className="size-10 shrink-0"
        />

        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-text-subtle">
            {texts.frameShop.store.tryOn.memberList}
          </p>

          <Nameplate plate={preview.nameplate} badges={<UserBadges badges={preview.badges} />}>
            <StyledName name={preview.name} style={preview.nameStyle} />
          </Nameplate>
        </div>
      </div>
    </aside>
  );
}

export function CosmeticCatalog({
  items,
  collections = [],
  user,
  loading = false,
  error = false,
  onRetry,
  actionPending = false,
  onBuy,
  onBuyLook,
  onEquip,
  onUnequip,
  onEquipLook,
  onUnequipLook,
  lookPending = null,
  renderCollectionExtra,
  bannerHtml,
  balanceMf,
}: CosmeticCatalogProps) {
  const messages = useMessages().cosmeticShop;
  const [section, setSection] = useState<StoreSection>("destaques");
  const [filters, setFilters] = useState<StoreFilters>({
    query: "",
    kind: "ALL",
    collection: ALL_COLLECTION,
    sort: "relevance",
  });
  const [looksCollection, setLooksCollection] = useState(ALL_COLLECTION);
  const [visibleItems, setVisibleItems] = useState(PAGE_SIZE);
  const [visibleLooks, setVisibleLooks] = useState(LOOK_PAGE_SIZE);
  const [tryOn, setTryOn] = useState<CosmeticTryOn>(EMPTY_TRY_ON);
  const [replay, setReplay] = useState(0);
  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [detailLookId, setDetailLookId] = useState<string | null>(null);
  const [purchase, setPurchase] = useState<StorePurchaseRequest | null>(null);
  const headingId = useId();

  const catalog = useMemo(() => onSale(items ?? []), [items]);
  const itemsById = useMemo(
    () => new Map(catalog.map((item): [string, LojaCatalogItem] => [item.id, item])),
    [catalog],
  );
  const listedCollections = useMemo(() => availableCollections(collections), [collections]);
  const filteredItems = useMemo(
    () => filterItems(catalog, collections, filters),
    [catalog, collections, filters],
  );
  const looksList = useMemo(
    () =>
      listedCollections
        .filter(
          (collection) => looksCollection === ALL_COLLECTION || collection.id === looksCollection,
        )
        .flatMap((collection) =>
          collection.looks.map((look) => ({ look, collectionName: collection.name })),
        ),
    [listedCollections, looksCollection],
  );
  const newItems = useMemo(
    () =>
      sortItems(
        catalog.filter((item) => item.available || item.owned),
        "newest",
      ),
    [catalog],
  );
  const preview = previewProfile(user, tryOn);
  const tryingNames = Object.values(tryOn.items)
    .map((id) => itemsById.get(id)?.name)
    .filter(Boolean)
    .join(", ");
  const detailItem = detailItemId ? (itemsById.get(detailItemId) ?? null) : null;
  const detailLookEntry = detailLookId
    ? (listedCollections
        .flatMap((collection) =>
          collection.looks.map((look) => ({ look, collectionName: collection.name })),
        )
        .find((entry) => entry.look.id === detailLookId) ?? null)
    : null;
  const lookTried = listedCollections
    .flatMap((collection) => collection.looks)
    .find((look) => look.id === tryOn.look);
  const activeCollectionId =
    filters.collection !== ALL_COLLECTION && filters.collection !== CLASSICS_COLLECTION
      ? filters.collection
      : null;
  const currentCollection = listedCollections.find(
    (collection) => collection.id === activeCollectionId,
  );
  const album = currentCollection ? albumPage(catalog, currentCollection.id) : null;
  const doneAlbums = completedCollections(catalog, listedCollections);

  const resetPages = () => {
    setVisibleItems(PAGE_SIZE);
    setVisibleLooks(LOOK_PAGE_SIZE);
  };
  const changeFilters = (patch: Partial<StoreFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    resetPages();
  };
  const clearFilters = () => {
    setFilters({ query: "", kind: "ALL", collection: ALL_COLLECTION, sort: "relevance" });
    resetPages();
  };
  const sectionChange = (next: StoreSection) => {
    setSection(next);
    resetPages();
  };
  const tryItem = (item: LojaCatalogItem) => {
    setTryOn((state) => toggleTryItem(state, item));
    if (item.kind === "PROFILE_EFFECT") setReplay((n) => n + 1);
  };
  const wearLook = (look: LojaCatalogLook) => {
    setTryOn((state) => (state.look === look.id ? EMPTY_TRY_ON : tryLook(look, itemsById)));
    setReplay((n) => n + 1);
  };
  const toggleLook = (look: LojaCatalogLook) => {
    if (!look.owned && lookCostSummary(look, itemsById).missing > 0) {
      wearLook(look);
      return;
    }
    if (look.equipped) onUnequipLook?.(look.id);
    else onEquipLook?.(look.id);
  };
  const requestPurchase = (item: LojaCatalogItem) => {
    setPurchase({
      kind: "item",
      id: item.id,
      name: item.name,
      priceLabel: formatPrice(item.priceLabel),
      priceMf: itemPriceMf(item),
    });
  };
  const requestLookPurchase = (look: LojaCatalogLook) => {
    setPurchase({
      kind: "look",
      id: look.id,
      name: look.title,
      priceLabel: formatPrice(look.priceLabel ?? ""),
      priceMf: look.priceMf,
    });
  };
  const confirmPurchase = () => {
    if (!purchase) return;
    if (purchase.kind === "item") onBuy(purchase.id);
    else onBuyLook(purchase.id);
    setPurchase(null);
    setDetailItemId(null);
    setDetailLookId(null);
  };
  const openItem = (item: LojaCatalogItem) => setDetailItemId(item.id);
  const openLook = (look: LojaCatalogLook) => setDetailLookId(look.id);

  if (loading) return <LoadingState />;
  if (error || !items) {
    return (
      <div
        className="loja-error rounded-2xl border border-border-soft bg-surface-card p-6"
        role="alert"
      >
        <p className="text-sm text-text-subtle">{messages.loadError}</p>

        <Button variant="outline" className="mt-3 rounded-full" onClick={onRetry}>
          {messages.retry}
        </Button>
      </div>
    );
  }

  const renderProductGrid = (list: readonly LojaCatalogItem[]) => (
    <ul className="loja-grid grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {list.map((item) => (
        <ProductCard
          key={item.id}
          item={item}
          collectionLabel={
            collectionName(collections, item.collection) ||
            texts.frameShop.store.product.collectionFallback
          }
          user={user}
          actionPending={actionPending}
          onDetails={() => openItem(item)}
          onBuy={() => requestPurchase(item)}
          onEquip={() => onEquip(item.id)}
          onUnequip={() => onUnequip(item.id)}
        />
      ))}
    </ul>
  );

  const renderLookGrid = (list: readonly { look: LojaCatalogLook; collectionName: string }[]) => (
    <ul className="loja-look-grid grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {list.map(({ look, collectionName: lookCollectionName }) => {
        const state = tryOn.look === look.id ? "on" : look.owned && look.equipped ? "worn" : "idle";
        return (
          <ReadyLookCard
            key={look.id}
            look={look}
            collectionName={lookCollectionName}
            user={user}
            itemsById={itemsById}
            pending={lookPending === look.id}
            actionPending={actionPending}
            sectionState={state}
            onToggleTry={() => wearLook(look)}
            onToggleWear={() => toggleLook(look)}
            onDetails={() => openLook(look)}
            onBuy={() => requestLookPurchase(look)}
          />
        );
      })}
    </ul>
  );

  const featuredLooks = listedCollections
    .flatMap((collection) =>
      collection.looks.slice(0, 1).map((look) => ({ look, collectionName: collection.name })),
    )
    .slice(0, 3);
  const featuredItems: LojaCatalogItem[] = [];
  for (const kind of COSMETIC_KINDS) {
    const pick =
      catalog.find((item) => item.kind === kind && item.available && !item.owned) ??
      catalog.find((item) => item.kind === kind);
    if (pick) featuredItems.push(pick);
    if (featuredItems.length === 4) break;
  }

  return (
    <div className="loja flex min-w-0 flex-col gap-6">
      <StoreHeader />
      <StoreNavigation section={section} onChange={sectionChange} />

      {section === "destaques" ? (
        <div className="space-y-8">
          <SparkBalance balanceMf={balanceMf} items={catalog} />

          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <section className="min-w-0 space-y-3" aria-labelledby={`${headingId}-featured-looks`}>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2
                    id={`${headingId}-featured-looks`}
                    className="text-lg font-semibold text-text-strong"
                  >
                    {texts.frameShop.store.featuredLooks}
                  </h2>

                  <p className="text-xs text-text-subtle">{messages.looksDescription}</p>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() => sectionChange("looks")}
                >
                  <>{texts.frameShop.store.seeAllLooks}</>

                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Button>
              </div>
              {featuredLooks.length > 0 ? (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {featuredLooks.map(({ look, collectionName: name }) => {
                    const state =
                      tryOn.look === look.id ? "on" : look.owned && look.equipped ? "worn" : "idle";
                    return (
                      <ReadyLookCard
                        key={look.id}
                        look={look}
                        collectionName={name}
                        user={user}
                        itemsById={itemsById}
                        pending={lookPending === look.id}
                        actionPending={actionPending}
                        sectionState={state}
                        onToggleTry={() => wearLook(look)}
                        onToggleWear={() => toggleLook(look)}
                        onDetails={() => openLook(look)}
                        onBuy={() => requestLookPurchase(look)}
                      />
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-2xl border border-border-soft bg-surface-card p-4 text-sm text-text-subtle">
                  {messages.emptyKind}
                </p>
              )}
            </section>

            <TryOnPanel
              preview={preview}
              bannerHtml={bannerHtml}
              tryOn={tryOn}
              tryingNames={tryingNames}
              lookTried={lookTried?.title}
              replay={replay}
              onReplay={() => setReplay((n) => n + 1)}
              onReset={() => setTryOn(EMPTY_TRY_ON)}
            />
          </div>

          <section className="min-w-0 space-y-3" aria-labelledby={`${headingId}-featured-items`}>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2
                  id={`${headingId}-featured-items`}
                  className="text-lg font-semibold text-text-strong"
                >
                  {texts.frameShop.store.featuredItems}
                </h2>

                <p className="text-xs text-text-subtle">{texts.cosmetics.shop.allDescription}</p>
              </div>

              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => sectionChange("todas")}
              >
                <>{texts.frameShop.store.seeAllItems}</>

                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
            {renderProductGrid(featuredItems)}
          </section>

          {listedCollections.length > 0 ? (
            <section
              className="min-w-0 space-y-3"
              aria-labelledby={`${headingId}-featured-collections`}
            >
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2
                  id={`${headingId}-featured-collections`}
                  className="text-lg font-semibold text-text-strong"
                >
                  {texts.frameShop.store.featuredCollections}
                </h2>

                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() => sectionChange("colecoes")}
                >
                  <>{texts.frameShop.store.seeAllCollections}</>

                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Button>
              </div>

              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {listedCollections.slice(0, 3).map((collection) => (
                  <CollectionCard
                    key={collection.id}
                    collection={collection}
                    items={catalog}
                    user={user}
                    onOpenItems={() => {
                      changeFilters({ collection: collection.id });
                      sectionChange("todas");
                    }}
                    onOpenLooks={() => {
                      setLooksCollection(collection.id);
                      sectionChange("looks");
                    }}
                  />
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}

      {section === "looks" ? (
        <section className="min-w-0 space-y-4" aria-labelledby={`${headingId}-looks`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id={`${headingId}-looks`} className="text-xl font-semibold text-text-strong">
                {messages.looksTitle}
              </h2>

              <p className="text-sm text-text-subtle">{messages.looksDescription}</p>
            </div>

            <label className="block w-full sm:w-56">
              <span className="mb-1 block text-[11px] font-medium text-text-subtle">
                {texts.frameShop.store.looksFilterLabel}
              </span>

              <select
                value={looksCollection}
                aria-label={texts.frameShop.store.looksFilterLabel}
                onChange={(event) => {
                  setLooksCollection(event.target.value);
                  setVisibleLooks(LOOK_PAGE_SIZE);
                }}
                className="h-10 w-full rounded-xl border border-border-soft bg-surface-card px-3 text-sm text-text-strong outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value={ALL_COLLECTION}>{texts.frameShop.store.allCollections}</option>
                {listedCollections.map((collection) => (
                  <option key={collection.id} value={collection.id}>
                    {collection.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {looksList.length === 0 ? (
            <p className="rounded-2xl border border-border-soft bg-surface-card p-6 text-sm text-text-subtle">
              {messages.emptyKind}
            </p>
          ) : (
            renderLookGrid(looksList.slice(0, visibleLooks))
          )}

          {looksList.length > 0 ? (
            <div className="loja-pagination flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-soft bg-surface-card p-4">
              <p className="text-sm text-text-subtle">
                {messages.showing(Math.min(visibleLooks, looksList.length), looksList.length)}
              </p>
              {visibleLooks < looksList.length ? (
                <Button
                  variant="outline"
                  className="rounded-full"
                  onClick={() => setVisibleLooks((n) => n + LOOK_PAGE_SIZE)}
                >
                  <>{messages.showMore}</>

                  <ChevronDown className="h-4 w-4" aria-hidden />
                </Button>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {section === "colecoes" ? (
        <section className="min-w-0 space-y-4" aria-labelledby={`${headingId}-collections`}>
          <div>
            <h2 id={`${headingId}-collections`} className="text-xl font-semibold text-text-strong">
              {texts.frameShop.store.collectionsTitle}
            </h2>

            <p className="text-sm text-text-subtle">
              {texts.frameShop.store.collectionsDescription}
            </p>
          </div>
          {listedCollections.length === 0 ? (
            <p className="rounded-2xl border border-border-soft bg-surface-card p-6 text-sm text-text-subtle">
              {texts.frameShop.store.collectionEmpty}
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {listedCollections.map((collection) => (
                <CollectionCard
                  key={collection.id}
                  collection={collection}
                  items={catalog}
                  user={user}
                  onOpenItems={() => {
                    changeFilters({ collection: collection.id });
                    sectionChange("todas");
                  }}
                  onOpenLooks={() => {
                    setLooksCollection(collection.id);
                    sectionChange("looks");
                  }}
                />
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {section === "todas" ? (
        <section className="min-w-0 space-y-4" aria-labelledby={`${headingId}-all`}>
          <div>
            <h2 id={`${headingId}-all`} className="text-xl font-semibold text-text-strong">
              {texts.cosmetics.shop.allTitle}
            </h2>

            <p className="text-sm text-text-subtle">{texts.cosmetics.shop.allDescription}</p>
          </div>

          <StoreCategoryFilter
            items={catalog}
            collections={collections}
            filters={filters}
            onChange={changeFilters}
            onClear={clearFilters}
          />

          {currentCollection ? (
            <header className="loja-collection space-y-1">
              <h3 className="text-lg font-semibold text-text-strong">{currentCollection.name}</h3>
              {currentCollection.dateLabel ? (
                <p className="text-xs text-text-subtle">{currentCollection.dateLabel}</p>
              ) : null}
            </header>
          ) : filters.collection === CLASSICS_COLLECTION ? (
            <header className="loja-collection">
              <h3 className="text-lg font-semibold text-text-strong">
                {texts.frameShop.store.classics}
              </h3>
            </header>
          ) : null}

          {currentCollection ? renderCollectionExtra?.(currentCollection.id) : null}

          {album && currentCollection ? (
            <section
              className="loja-album rounded-2xl border border-border-soft bg-surface-card p-4"
              aria-label={texts.frameShop.store.collectionsTitle}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-text-strong">{messages.albumTitle}</h3>

                <span className="text-xs text-text-subtle">
                  {texts.frameShop.store.collectionOwned(album.got, album.pieces.length)}
                </span>
              </div>

              <ul className="loja-album__slots mt-3 grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-10">
                {album.pieces.map((piece) => (
                  <li
                    key={piece.id}
                    title={piece.name}
                    className={cn(
                      "loja-album__slots-item relative grid aspect-square place-items-center overflow-hidden rounded-xl border border-border-soft bg-surface-1",
                      piece.owned ? "is-got border-primary/30" : "opacity-50 grayscale",
                    )}
                  >
                    <CosmeticItemArt item={piece} user={user} variant="thumb" />
                  </li>
                ))}
              </ul>
              {album.pieces.length > 0 && album.got === album.pieces.length ? (
                <p className="loja-album__done mt-2 text-xs font-medium text-emerald-600 dark:text-emerald-300">
                  {texts.frameShop.store.product.lookOwned}
                </p>
              ) : null}
              <p className="mt-2 text-[11px] text-text-subtle">
                {texts.frameShop.store.completedCollections(doneAlbums, listedCollections.length)}
              </p>
            </section>
          ) : null}

          {filters.query.trim() ? (
            <p className="loja-count text-sm text-text-subtle">
              {messages.results(filteredItems.length)}
            </p>
          ) : null}

          {filteredItems.length === 0 ? (
            <p className="loja-empty rounded-2xl border border-border-soft bg-surface-card p-6 text-sm text-text-subtle">
              {filters.query.trim() ? messages.noResults(filters.query.trim()) : messages.emptyKind}
            </p>
          ) : (
            renderProductGrid(filteredItems.slice(0, visibleItems))
          )}

          {filteredItems.length > 0 ? (
            <div className="loja-pagination flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-soft bg-surface-card p-4">
              <p className="text-sm text-text-subtle">
                {messages.showing(
                  Math.min(visibleItems, filteredItems.length),
                  filteredItems.length,
                )}
              </p>
              {visibleItems < filteredItems.length ? (
                <Button
                  variant="outline"
                  className="rounded-full"
                  onClick={() => setVisibleItems((n) => n + PAGE_SIZE)}
                >
                  <>{messages.showMore}</>

                  <ChevronDown className="h-4 w-4" aria-hidden />
                </Button>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {section === "novidades" ? (
        <section className="min-w-0 space-y-4" aria-labelledby={`${headingId}-new`}>
          <div>
            <h2 id={`${headingId}-new`} className="text-xl font-semibold text-text-strong">
              {texts.frameShop.store.novidades}
            </h2>

            <p className="text-sm text-text-subtle">{texts.frameShop.store.destaquesDescription}</p>
          </div>
          {newItems.length === 0 ? (
            <p className="rounded-2xl border border-border-soft bg-surface-card p-6 text-sm text-text-subtle">
              {messages.emptyKind}
            </p>
          ) : (
            renderProductGrid(newItems.slice(0, visibleItems))
          )}
          {newItems.length > 0 ? (
            <div className="loja-pagination flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-soft bg-surface-card p-4">
              <p className="text-sm text-text-subtle">
                {messages.showing(Math.min(visibleItems, newItems.length), newItems.length)}
              </p>
              {visibleItems < newItems.length ? (
                <Button
                  variant="outline"
                  className="rounded-full"
                  onClick={() => setVisibleItems((n) => n + PAGE_SIZE)}
                >
                  <>{messages.showMore}</>

                  <ChevronDown className="h-4 w-4" aria-hidden />
                </Button>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      <ProductDetailDialog
        item={detailItem}
        collection={
          detailItem
            ? collectionName(collections, detailItem.collection) ||
              texts.frameShop.store.product.collectionFallback
            : ""
        }
        user={user}
        preview={preview}
        bannerHtml={bannerHtml}
        tryOn={tryOn}
        replay={replay}
        actionPending={actionPending}
        onReplay={() => setReplay((n) => n + 1)}
        onResetTryOn={() => setTryOn(EMPTY_TRY_ON)}
        onToggleTry={(item) => tryItem(item)}
        onClose={() => setDetailItemId(null)}
        onBuy={(item) => {
          setDetailItemId(null);
          requestPurchase(item);
        }}
        onEquip={(id) => onEquip(id)}
        onUnequip={(id) => onUnequip(id)}
      />
      <LookDetailDialog
        entry={detailLookEntry}
        user={user}
        itemsById={itemsById}
        preview={preview}
        bannerHtml={bannerHtml}
        tryOn={tryOn}
        replay={replay}
        actionPending={actionPending}
        lookPending={lookPending}
        onReplay={() => setReplay((n) => n + 1)}
        onResetTryOn={() => setTryOn(EMPTY_TRY_ON)}
        onClose={() => setDetailLookId(null)}
        onTry={() => {
          if (detailLookEntry) wearLook(detailLookEntry.look);
        }}
        onToggleWear={(look) => toggleLook(look)}
        onBuyLook={(look) => {
          setDetailLookId(null);
          requestLookPurchase(look);
        }}
        onBuyPiece={(item) => {
          setDetailLookId(null);
          requestPurchase(item);
        }}
        onEquipPiece={(id) => onEquip(id)}
        onUnequipPiece={(id) => onUnequip(id)}
      />
      <PurchaseConfirmation
        request={purchase}
        balanceMf={balanceMf}
        pending={actionPending}
        onCancel={() => setPurchase(null)}
        onConfirm={confirmPurchase}
      />
    </div>
  );
}

function ProductDetailDialog({
  item,
  collection,
  user,
  preview,
  bannerHtml,
  tryOn,
  replay,
  actionPending,
  onReplay,
  onResetTryOn,
  onToggleTry,
  onClose,
  onBuy,
  onEquip,
  onUnequip,
}: {
  item: LojaCatalogItem | null;
  collection: string;
  user: ProfileCardData;
  preview: ProfileCardData;
  bannerHtml?: CapaEmHtml;
  tryOn: CosmeticTryOn;
  replay: number;
  actionPending: boolean;
  onReplay: () => void;
  onResetTryOn: () => void;
  onToggleTry: (item: LojaCatalogItem) => void;
  onClose: () => void;
  onBuy: (item: LojaCatalogItem) => void;
  onEquip: (id: string) => void;
  onUnequip: (id: string) => void;
}) {
  const trying = item ? tryOn.items[item.kind] === item.id : false;
  const state = item ? itemStatus(item) : "available";
  return (
    <Dialog open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-3xl overflow-y-auto">
        {item ? (
          <>
            <DialogHeader>
              <DialogTitle className="break-words text-left">{item.name}</DialogTitle>

              <DialogDescription className="text-left">
                {KIND_LABEL[item.kind]} · {collection}
              </DialogDescription>
            </DialogHeader>

            <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
              <div className="min-w-0 space-y-3">
                <ProductPreview item={item} user={user} large />

                <div className="flex flex-wrap items-center gap-2">
                  <StatePill state={state} />
                </div>

                <p className="break-words text-sm leading-relaxed text-text-strong">
                  {item.description}
                </p>

                <dl className="grid grid-cols-2 gap-2 rounded-2xl border border-border-soft bg-surface-1 p-3 text-xs">
                  <div>
                    <dt className="text-text-subtle">{texts.frameShop.store.product.category}</dt>

                    <dd className="mt-0.5 font-medium text-text-strong">{KIND_LABEL[item.kind]}</dd>
                  </div>

                  <div>
                    <dt className="text-text-subtle">{texts.frameShop.store.product.collection}</dt>

                    <dd className="mt-0.5 break-words font-medium text-text-strong">
                      {collection}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-text-subtle">{texts.frameShop.store.product.price}</dt>

                    <dd className="mt-0.5 font-semibold text-primary">
                      {item.purchasable
                        ? formatPrice(item.priceLabel)
                        : texts.frameShop.store.product.reward}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-text-subtle">{texts.frameShop.store.product.state}</dt>

                    <dd className="mt-0.5 font-medium text-text-strong">
                      {texts.frameShop.store.product.status[state]}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="min-w-0 space-y-3">
                <div className="overflow-hidden rounded-2xl border border-border-soft bg-surface-1 p-1">
                  <ProfileCard
                    profile={preview}
                    effectReplayKey={replay}
                    bannerSlot={
                      bannerHtml ? (
                        <BannerHtmlFrame
                          html={bannerHtml.html}
                          title={texts.profile.bannerHtml.frameTitle}
                          allowSoundCloudPlayer={bannerHtml.allowSoundCloudPlayer}
                        />
                      ) : undefined
                    }
                  />
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <Button
                    variant="outline"
                    className="w-full rounded-full"
                    aria-pressed={trying}
                    onClick={() => onToggleTry(item)}
                  >
                    <Eye className="h-4 w-4" aria-hidden />

                    <>
                      {trying
                        ? texts.frameShop.store.product.stopTrying
                        : texts.frameShop.store.product.tryOn}
                    </>
                  </Button>
                  {preview.profileEffect ? (
                    <Button variant="outline" className="w-full rounded-full" onClick={onReplay}>
                      <RotateCcw className="h-4 w-4" aria-hidden />

                      <>{texts.frameShop.store.tryOn.replay}</>
                    </Button>
                  ) : null}
                </div>
                {Object.keys(tryOn.items).length > 0 || tryOn.look ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full rounded-full"
                    onClick={onResetTryOn}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />

                    <>{texts.frameShop.store.tryOn.reset}</>
                  </Button>
                ) : null}
                <div className="grid gap-2">
                  {state === "available" ? (
                    <Button
                      className="w-full rounded-full"
                      disabled={actionPending}
                      onClick={() => onBuy(item)}
                    >
                      <>
                        {texts.frameShop.store.product.buyWithPrice(formatPrice(item.priceLabel))}
                      </>
                    </Button>
                  ) : state === "owned" || state === "equipped" ? (
                    <Button
                      className="w-full rounded-full"
                      variant={state === "equipped" ? "outline" : "default"}
                      disabled={actionPending}
                      onClick={() => (item.equipped ? onUnequip(item.id) : onEquip(item.id))}
                    >
                      <>
                        {item.equipped
                          ? texts.frameShop.store.product.unequip
                          : texts.frameShop.store.product.equip}
                      </>
                    </Button>
                  ) : (
                    <Button className="w-full rounded-full" disabled>
                      <>{texts.frameShop.store.product.status[state]}</>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function LookDetailDialog({
  entry,
  user,
  itemsById,
  preview,
  bannerHtml,
  tryOn,
  replay,
  actionPending,
  lookPending,
  onReplay,
  onResetTryOn,
  onClose,
  onTry,
  onToggleWear,
  onBuyLook,
  onBuyPiece,
  onEquipPiece,
  onUnequipPiece,
}: {
  entry: { look: LojaCatalogLook; collectionName: string } | null;
  user: ProfileCardData;
  itemsById: ReadonlyMap<string, LojaCatalogItem>;
  preview: ProfileCardData;
  bannerHtml?: CapaEmHtml;
  tryOn: CosmeticTryOn;
  replay: number;
  actionPending: boolean;
  lookPending?: string | null;
  onReplay: () => void;
  onResetTryOn: () => void;
  onClose: () => void;
  onTry: () => void;
  onToggleWear: (look: LojaCatalogLook) => void;
  onBuyLook: (look: LojaCatalogLook) => void;
  onBuyPiece: (item: LojaCatalogItem) => void;
  onEquipPiece: (id: string) => void;
  onUnequipPiece: (id: string) => void;
}) {
  const look = entry?.look ?? null;
  const summary: LookCostSummary | null = look ? lookCostSummary(look, itemsById) : null;
  const groups = look ? lookGroups(look, itemsById) : [];
  const owned = Boolean(look?.owned) || (summary ? summary.missing === 0 : false);
  const worn = Boolean(look?.equipped) && owned;
  const pending = Boolean(look && lookPending === look.id);
  const actuallyTrying = look ? tryOn.look === look.id : false;
  return (
    <Dialog open={look !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-4xl overflow-y-auto">
        {look && entry && summary ? (
          <>
            <DialogHeader>
              <DialogTitle className="break-words text-left">{look.title}</DialogTitle>

              <DialogDescription className="text-left">
                {entry.collectionName} · {texts.cosmetics.lookPieces(summary.pieces)}
              </DialogDescription>
            </DialogHeader>

            <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <div className="min-w-0 space-y-3">
                <div className="overflow-hidden rounded-2xl border border-border-soft">
                  <LookPreview
                    look={look}
                    collectionName={entry.collectionName}
                    user={user}
                    itemsById={itemsById}
                    large
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    className="rounded-full"
                    aria-pressed={actuallyTrying}
                    disabled={pending}
                    onClick={onTry}
                  >
                    <Eye className="h-4 w-4" aria-hidden />

                    <>
                      {actuallyTrying
                        ? texts.frameShop.store.product.stopTrying
                        : texts.frameShop.store.product.tryOn}
                    </>
                  </Button>
                  {owned ? (
                    <Button
                      className="rounded-full"
                      variant={worn ? "outline" : "default"}
                      disabled={pending || actionPending}
                      onClick={() => onToggleWear(look)}
                    >
                      <>
                        {worn
                          ? texts.cosmetics.unequipLook(look.title)
                          : texts.cosmetics.equipLook(look.title)}
                      </>
                    </Button>
                  ) : (
                    <Button
                      className="rounded-full"
                      disabled={pending || actionPending}
                      onClick={() => onBuyLook(look)}
                    >
                      <Sparkles className="h-4 w-4" aria-hidden />

                      <>
                        {texts.frameShop.store.product.buyLook(formatPrice(look.priceLabel ?? ""))}
                      </>
                    </Button>
                  )}
                </div>

                <div className="overflow-hidden rounded-2xl border border-border-soft bg-surface-1 p-1">
                  <ProfileCard
                    profile={preview}
                    effectReplayKey={replay}
                    bannerSlot={
                      bannerHtml ? (
                        <BannerHtmlFrame
                          html={bannerHtml.html}
                          title={texts.profile.bannerHtml.frameTitle}
                          allowSoundCloudPlayer={bannerHtml.allowSoundCloudPlayer}
                        />
                      ) : undefined
                    }
                  />
                </div>
                {Object.keys(tryOn.items).length > 0 || tryOn.look ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full rounded-full"
                    onClick={onResetTryOn}
                  >
                    <Eraser className="h-3.5 w-3.5" aria-hidden />

                    <>{texts.frameShop.store.tryOn.reset}</>
                  </Button>
                ) : null}
                {preview.profileEffect ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full rounded-full"
                    onClick={onReplay}
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden />

                    <>{texts.frameShop.store.tryOn.replay}</>
                  </Button>
                ) : null}
              </div>

              <div className="min-w-0 space-y-4">
                <section className="rounded-2xl border border-border-soft bg-surface-card p-4">
                  <h3 className="text-sm font-semibold text-text-strong">
                    {texts.frameShop.store.product.components}
                  </h3>

                  <p className="mt-1 text-xs text-text-subtle">
                    {owned
                      ? texts.frameShop.store.product.lookOwned
                      : texts.frameShop.store.product.missingPieces(summary.missing)}
                    {" · "}
                    {texts.frameShop.store.product.ownedPieces(summary.owned, summary.pieces)}
                  </p>

                  <div className="mt-3 space-y-3">
                    {groups.map((group) => (
                      <div key={group.kind}>
                        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
                          {KIND_LABEL[group.kind]}
                        </p>

                        <ul className="space-y-2">
                          {group.items.map((item) => (
                            <li key={item.id} className="flex min-w-0 items-center gap-2.5">
                              <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-border-soft bg-surface-1">
                                <CosmeticItemArt item={item} user={user} variant="thumb" />
                              </span>

                              <span className="min-w-0 flex-1">
                                <span className="block break-words text-sm font-medium text-text-strong">
                                  {item.name}
                                </span>

                                <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-text-subtle">
                                  {item.owned ? (
                                    <OwnedItemBadge />
                                  ) : item.purchasable ? (
                                    <span className="inline-flex items-center gap-1">
                                      <Sparkles className="h-3 w-3 text-primary" aria-hidden />
                                      {formatPrice(item.priceLabel)}
                                    </span>
                                  ) : (
                                    <span>{texts.frameShop.store.product.reward}</span>
                                  )}
                                  {item.equipped ? <EquippedItemBadge /> : null}
                                </span>
                              </span>
                              {item.owned ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="shrink-0 rounded-full"
                                  disabled={actionPending}
                                  onClick={() =>
                                    item.equipped ? onUnequipPiece(item.id) : onEquipPiece(item.id)
                                  }
                                >
                                  <>
                                    {item.equipped
                                      ? texts.frameShop.store.product.unequip
                                      : texts.frameShop.store.product.equip}
                                  </>
                                </Button>
                              ) : item.purchasable ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="shrink-0 rounded-full"
                                  aria-label={texts.cosmetics.buyPiece(
                                    item.name,
                                    formatPrice(item.priceLabel),
                                  )}
                                  disabled={actionPending}
                                  onClick={() => onBuyPiece(item)}
                                >
                                  <>{texts.frameShop.store.product.buy}</>
                                </Button>
                              ) : (
                                <span className="shrink-0 text-[11px] text-text-subtle">
                                  {texts.frameShop.store.product.unavailable}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="space-y-2 rounded-2xl border border-border-soft bg-surface-1 p-4">
                  <h3 className="text-sm font-semibold text-text-strong">
                    {texts.frameShop.store.product.totalCost}
                  </h3>

                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="text-text-subtle">{texts.frameShop.store.product.price}</span>

                    <span className="inline-flex items-center gap-1.5 font-semibold text-text-strong">
                      <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />

                      <>{formatPrice(look.priceLabel ?? "")}</>
                    </span>
                  </div>
                  {summary.economyMf !== undefined ? (
                    <p className="rounded-xl bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-700 dark:text-emerald-300">
                      {texts.frameShop.store.product.economy(formatFaisca(summary.economyMf))}
                    </p>
                  ) : null}
                  {summary.missingCostMf !== undefined && !owned ? (
                    <p className="text-[11px] text-text-subtle">
                      {texts.frameShop.store.product.separatePiecesCost(
                        formatFaisca(summary.missingCostMf),
                      )}
                    </p>
                  ) : null}
                </section>
              </div>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
