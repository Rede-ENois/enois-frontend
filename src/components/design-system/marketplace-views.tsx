import { useEffect, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { MARKETPLACE_KINDS, MARKETPLACE_KIND_LABELS } from "@/constants/marketplace-kinds";
import { usePreferencesStore } from "@/stores/preferences.store";
import { texts } from "@/texts";
import type { MarketplaceKind } from "@/types/application/marketplace/marketplace-kind";
import type { MarketplaceListing as MarketplaceListingView } from "@/types/application/marketplace/marketplace-listing";
import type { MarketplacePurchase } from "@/types/application/marketplace/marketplace-purchase";
import { StyledName, type StyledNameProps } from "@rede-enois/design-system/domain";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  useToast,
} from "@rede-enois/design-system/ui";
import {
  BadgeCheck,
  Briefcase,
  Check,
  FileText,
  Image as ImageIcon,
  LayoutTemplate,
  Newspaper,
  Palette,
  RotateCcw,
  Search,
  Sparkles,
  Store,
} from "lucide-react";

import { ApiError, marketplaceApi, themesApi } from "@/lib/api";
import { formatFaisca } from "@/lib/faisca";
import { paletteOf } from "@/lib/marketplace/marketplace-preview";
import { useListingTheme } from "@/lib/marketplace/use-listing-theme";
import { registerGalleryCollection } from "@/lib/theme/gallery-collections";
import { useAuth, useIsAuthenticated } from "@/lib/use-auth";
import { cn } from "@/lib/utils";

import { ThemeSellDialog } from "@/components/appearance/theme-sell-dialog";
import { MarketplaceContentDialog } from "@/components/marketplace/marketplace-content-dialog";
import { MarketplaceSellDialog } from "@/components/marketplace/marketplace-sell-dialog";

const BUY_ERROR_TEXTS: Record<string, string> = {
  OWN_ITEM: texts.marketplace.ownItem,
  INSUFFICIENT_SPARKS: texts.marketplace.insufficientFunds,
};

function buyErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code && BUY_ERROR_TEXTS[error.code]) return BUY_ERROR_TEXTS[error.code];
    if (error.message) return error.message;
  }
  return texts.marketplace.buyError;
}

const KIND_ICONS: Record<MarketplaceKind, typeof Palette> = {
  THEME: Palette,
  TEMPLATE: LayoutTemplate,
  BANNER: ImageIcon,
  PAGE: LayoutTemplate,
  POST: FileText,
  BLOG: Newspaper,
  SERVICE: Briefcase,
};

/** Prévia real do tema: um cartão de perfil/post com a paleta do pacote comprado. */
function ThemePreview({
  packageJson,
  compact = false,
}: {
  packageJson: string;
  compact?: boolean;
}) {
  const palette = paletteOf(packageJson);
  return (
    <div
      className={cn(
        "flex h-full w-full flex-col justify-center overflow-hidden",
        compact ? "p-3" : "p-4",
      )}
      style={{ background: palette.bg }}
      data-testid="marketplace-theme-preview"
    >
      <div
        className={cn("rounded-xl border", compact ? "p-3" : "p-4")}
        style={{ background: palette.surface, borderColor: palette.border }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold"
            style={{ background: palette.primary, color: palette.bg }}
          >
            {texts.marketplace.preview.initials}
          </span>

          <div className="min-w-0 flex-1">
            <p
              className={cn("break-words font-semibold", compact ? "text-xs" : "text-sm")}
              style={{ color: palette.strong }}
            >
              {texts.marketplace.preview.name}
            </p>

            <span
              className="inline-block rounded-full px-2 py-0.5 text-[10px] font-medium"
              style={{ background: palette.primary, color: palette.bg }}
            >
              {texts.marketplace.preview.role}
            </span>
          </div>
        </div>

        {!compact ? (
          <p className="mt-3 break-words text-sm leading-relaxed" style={{ color: palette.strong }}>
            {texts.marketplace.preview.post}
          </p>
        ) : null}

        <div className={cn("flex flex-wrap items-center gap-2", compact ? "mt-3" : "mt-4")}>
          <span
            className="rounded-full px-3 py-1 text-[11px] font-medium"
            style={{ background: palette.primary, color: palette.bg }}
          >
            {texts.marketplace.preview.publish}
          </span>

          <span
            className="rounded-full border px-3 py-1 text-[11px] font-medium"
            style={{ borderColor: palette.border, color: palette.strong }}
          >
            {texts.marketplace.preview.cancel}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Fallback coerente para conteúdo sem prévia visual pública: identifica o tipo e diz o que falta. */
function ContentKindCover({
  listing,
  large = false,
}: {
  listing: MarketplaceListingView;
  large?: boolean;
}) {
  const Icon = KIND_ICONS[listing.itemKind];
  return (
    <div
      className={cn(
        "flex h-full w-full flex-col items-center justify-center gap-2.5 overflow-hidden bg-surface-1 text-center",
        large ? "p-6" : "p-4",
      )}
      data-testid="marketplace-content-cover"
    >
      <span
        className={cn(
          "grid place-items-center rounded-2xl bg-primary-soft text-primary-text",
          large ? "size-14" : "size-11",
        )}
      >
        <Icon className={large ? "h-7 w-7" : "h-5 w-5"} aria-hidden />
      </span>

      <p className="text-xs font-semibold uppercase tracking-wide text-text-strong">
        {texts.marketplace.card.contentPreview}
      </p>

      <p className="max-w-xs text-[11px] leading-snug text-text-subtle">
        {texts.marketplace.card.previewNote}
      </p>
    </div>
  );
}

function ListingCover({
  listing,
  compact = false,
}: {
  listing: MarketplaceListingView;
  compact?: boolean;
}) {
  const theme = useListingTheme(listing);
  if (listing.itemKind !== "THEME") {
    return <ContentKindCover listing={listing} large={!compact} />;
  }
  if (theme.isLoading) {
    return <div className="h-full w-full animate-pulse bg-surface-2" aria-hidden />;
  }
  if (theme.isError || !theme.data) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-surface-1 p-4 text-center text-xs text-text-subtle">
        <Palette className="h-5 w-5 text-primary" aria-hidden />

        <>{texts.marketplace.card.previewThemeUnavailable}</>
      </div>
    );
  }
  return <ThemePreview packageJson={theme.data.packageJson} compact={compact} />;
}

function SellerLine({ listing }: { listing: MarketplaceListingView }) {
  const style = listing.sellerStyle as StyledNameProps["style"];
  if (!listing.sellerUsername) {
    return (
      <p className="break-words text-xs text-text-subtle">
        <StyledName name={listing.sellerName ?? ""} style={style} />
      </p>
    );
  }
  return (
    <Link
      to="/perfil/$username"
      params={{ username: listing.sellerUsername }}
      className="block min-w-0 break-words text-xs leading-relaxed text-text-subtle transition hover:text-text-strong hover:underline"
    >
      <StyledName name={listing.sellerName ?? ""} style={style} />

      <span className="break-all">{` · @${listing.sellerUsername}`}</span>
    </Link>
  );
}

function ListingDetailsDialog({
  listing,
  open,
  onOpenChange,
  buying,
  buyError,
  onBuy,
  mine,
  usingMine,
  useMineFailed,
  onUseMine,
}: {
  listing: MarketplaceListingView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  buying: boolean;
  buyError?: string;
  onBuy: () => void;
  mine: boolean;
  usingMine?: boolean;
  useMineFailed?: boolean;
  onUseMine?: () => void;
}) {
  const description = listing.description?.trim();
  const actionFailed = mine ? useMineFailed : Boolean(buyError);
  const actionError = mine ? texts.marketplace.useMineError : buyError;
  const actionDisabled = mine ? Boolean(usingMine) : buying;
  const actionLabel = mine
    ? usingMine
      ? texts.marketplace.usingMine
      : texts.marketplace.useMine
    : buying
      ? texts.marketplace.buying
      : texts.marketplace.buy;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-medium text-primary-text">
            {MARKETPLACE_KIND_LABELS[listing.itemKind]}
          </span>

          <DialogTitle className="break-words text-left text-xl">{listing.title}</DialogTitle>

          <DialogDescription className="text-left">
            {texts.marketplace.soldBy} <SellerLine listing={listing} />
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 space-y-4">
          <div className="aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border-soft">
            <ListingCover listing={listing} />
          </div>

          {listing.itemKind === "THEME" ? (
            <p className="text-xs leading-relaxed text-text-subtle">
              {texts.marketplace.previewHint}
            </p>
          ) : null}

          <section className="space-y-1">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-text-subtle">
              {texts.marketplace.detail.preview}
            </h3>
            {description ? (
              <p className="whitespace-pre-line break-words text-sm leading-relaxed text-text-strong">
                {description}
              </p>
            ) : (
              <p className="text-sm text-text-subtle">{texts.marketplace.noDescription}</p>
            )}
          </section>

          <div className="grid gap-3 sm:grid-cols-2">
            <section className="rounded-2xl border border-border-soft bg-surface-1 p-4 text-xs leading-relaxed text-text-subtle">
              <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-text-strong">
                <FileText className="h-4 w-4 text-primary" aria-hidden />

                <>{texts.marketplace.detail.included}</>
              </h3>

              <p>
                {listing.itemKind === "THEME"
                  ? texts.marketplace.detail.includedTheme
                  : texts.marketplace.detail.includedContent(
                      MARKETPLACE_KIND_LABELS[listing.itemKind],
                    )}
              </p>
            </section>

            <section className="rounded-2xl border border-border-soft bg-surface-1 p-4 text-xs leading-relaxed text-text-subtle">
              <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-text-strong">
                <BadgeCheck className="h-4 w-4 text-primary" aria-hidden />

                <>{texts.marketplace.detail.conditions}</>
              </h3>

              <p>{texts.marketplace.detail.conditionEscrow}</p>

              <p className="mt-1">{texts.marketplace.detail.conditionRefund}</p>
            </section>
          </div>

          <section className="rounded-2xl border border-border-soft bg-surface-1 p-4 text-xs leading-relaxed text-text-subtle">
            <h3 className="mb-1.5 text-sm font-semibold text-text-strong">
              {texts.marketplace.detail.licensing}
            </h3>

            <p>{texts.marketplace.detail.licensingText}</p>
          </section>

          <div className="rounded-2xl border border-border-soft bg-surface-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xl font-semibold text-primary">
                <Sparkles className="h-4 w-4" aria-hidden />
                {formatFaisca(listing.price)}
              </span>

              <span className="text-xs text-text-subtle">
                {mine ? texts.marketplace.mineHint : texts.marketplace.escrowHint}
              </span>
            </div>

            {actionFailed ? (
              <p role="alert" className="mt-2 text-xs text-destructive">
                {actionError}
              </p>
            ) : null}

            <Button
              className="mt-3 w-full rounded-full"
              disabled={actionDisabled}
              onClick={mine ? onUseMine : onBuy}
            >
              {actionLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ListingCard({
  listing,
  onBought,
}: {
  listing: MarketplaceListingView;
  onBought: (purchaseId: string) => void;
}) {
  const theme = useListingTheme(listing);
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();
  const setThemeCollection = usePreferencesStore((state) => state.setThemeCollection);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const mine = Boolean(user && user.id === listing.sellerId);

  const buy = useMutation({
    mutationFn: () => marketplaceApi.buy(listing.id),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["marketplace"] });
      setDetailsOpen(false);
      onBought(result.purchaseId);
    },
  });
  const useMine = useMutation({
    mutationFn: async () => {
      await marketplaceApi.ownerDownload(listing.id);
      return themesApi.get(listing.itemId);
    },
    onSuccess: (listed) => {
      const collection = registerGalleryCollection({
        id: listed.id,
        name: listed.name,
        description: "",
        packageJson: listed.packageJson,
        modeDefault: listed.modeDefault,
      });
      setThemeCollection(collection.id);
      toast(texts.marketplace.themeApplied, "success");
      setDetailsOpen(false);
    },
  });
  const actionPending = mine ? useMine.isPending : buy.isPending;
  const actionLabel = mine
    ? useMine.isPending
      ? texts.marketplace.usingMine
      : texts.marketplace.useMine
    : buy.isPending
      ? texts.marketplace.buying
      : texts.marketplace.buy;
  const description = listing.description?.trim();

  return (
    <li className="surface-card flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border-soft">
      <button
        type="button"
        onClick={() => setDetailsOpen(true)}
        aria-label={`${texts.marketplace.details}: ${listing.title}`}
        className="relative aspect-[16/9] w-full overflow-hidden bg-surface-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ListingCover listing={listing} compact />
      </button>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex w-fit rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-medium text-primary-text">
            {MARKETPLACE_KIND_LABELS[listing.itemKind]}
          </span>
        </div>

        <div className="min-w-0 space-y-1">
          <h3 className="break-words text-base font-semibold leading-snug text-text-strong">
            <button
              type="button"
              onClick={() => setDetailsOpen(true)}
              className="break-words text-left hover:underline"
            >
              {listing.title}
            </button>
          </h3>
          {theme.data?.name && theme.data.name !== listing.title ? (
            <p className="break-words text-xs text-text-subtle">{theme.data.name}</p>
          ) : null}
          <div className="flex items-start gap-1.5">
            <span className="shrink-0 text-[11px] font-medium uppercase tracking-wide text-text-subtle">
              {texts.marketplace.soldBy}
            </span>

            <SellerLine listing={listing} />
          </div>
        </div>

        {description ? (
          <p className="line-clamp-3 break-words text-sm leading-relaxed text-text-subtle">
            {description}
          </p>
        ) : null}

        <div className="mt-auto space-y-2.5 pt-1">
          <span className="flex items-center gap-1.5 text-lg font-semibold text-primary">
            <Sparkles className="h-4 w-4" aria-hidden />
            {formatFaisca(listing.price)}
          </span>

          <div className="grid grid-cols-2 gap-2">
            <Button
              size="sm"
              variant="outline"
              className="w-full rounded-full"
              onClick={() => setDetailsOpen(true)}
            >
              {texts.marketplace.details}
            </Button>

            <Button
              size="sm"
              className="w-full rounded-full"
              disabled={actionPending}
              onClick={() => (mine ? useMine.mutate() : buy.mutate())}
            >
              {actionLabel}
            </Button>
          </div>
        </div>
      </div>

      <ListingDetailsDialog
        listing={listing}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        buying={buy.isPending}
        buyError={buy.isError ? buyErrorMessage(buy.error) : undefined}
        onBuy={() => buy.mutate()}
        mine={mine}
        usingMine={useMine.isPending}
        useMineFailed={useMine.isError}
        onUseMine={() => useMine.mutate()}
      />
    </li>
  );
}

function StateChip({ state }: { state: string }) {
  const map: Record<string, string> = {
    HELD: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    RELEASED: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    REFUNDED: "bg-surface-2 text-text-subtle",
  };
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", map[state] ?? map.HELD)}>
      {texts.marketplace.stateLabels[state] ?? state}
    </span>
  );
}

function MyPurchases({
  purchases,
  onOpenContent,
}: {
  purchases: MarketplacePurchase[];
  onOpenContent: (purchase: MarketplacePurchase) => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const setThemeCollection = usePreferencesStore((state) => state.setThemeCollection);

  const confirm = useMutation({
    mutationFn: (id: string) => marketplaceApi.confirm(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["marketplace"] }),
  });
  const refund = useMutation({
    mutationFn: (id: string) => marketplaceApi.refund(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["marketplace"] }),
  });
  const applyTheme = useMutation({
    mutationFn: (itemId: string) => themesApi.get(itemId),
    onSuccess: (theme) => {
      const collection = registerGalleryCollection({
        id: theme.id,
        name: theme.name,
        description: "",
        packageJson: theme.packageJson,
        modeDefault: theme.modeDefault,
      });
      setThemeCollection(collection.id);
      toast(texts.marketplace.themeApplied, "success");
    },
    onError: () => toast(texts.marketplace.themeApplyError, "error"),
  });

  const groups = new Map<string, MarketplacePurchase[]>();
  for (const purchase of purchases) {
    const key = purchase.itemKind ?? "THEME";
    groups.set(key, [...(groups.get(key) ?? []), purchase]);
  }

  return (
    <section className="space-y-4 rounded-2xl border border-border-soft bg-surface-card p-4 sm:p-5">
      <h2 className="text-base font-semibold text-text-strong">{texts.marketplace.myPurchases}</h2>

      {[...groups.entries()].map(([kind, list]) => (
        <div key={kind} className="space-y-2">
          <h3 className="text-xs font-medium uppercase tracking-wide text-text-subtle">
            {MARKETPLACE_KIND_LABELS[kind as keyof typeof MARKETPLACE_KIND_LABELS] ?? kind}
          </h3>

          <ul className="space-y-2">
            {list.map((purchase) => (
              <li
                key={purchase.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-border-soft bg-surface-1 p-3"
              >
                <span className="min-w-0 flex-1 space-y-0.5 text-sm">
                  <span className="block break-words font-medium text-text-strong">
                    {purchase.title ?? texts.marketplace.purchaseFallbackTitle}
                  </span>

                  <span className="block text-xs text-text-subtle">
                    {formatFaisca(purchase.price)} ·{" "}
                    {texts.marketplace.purchaseStateText[purchase.state] ?? purchase.state}
                  </span>
                </span>

                <StateChip state={purchase.state} />

                {purchase.state !== "REFUNDED" &&
                purchase.itemKind === "THEME" &&
                purchase.itemId ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-full"
                    disabled={applyTheme.isPending}
                    onClick={() => applyTheme.mutate(purchase.itemId!)}
                  >
                    {texts.marketplace.applyTheme}
                  </Button>
                ) : null}

                {purchase.state !== "REFUNDED" &&
                purchase.itemKind &&
                purchase.itemKind !== "THEME" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-full"
                    onClick={() => onOpenContent(purchase)}
                  >
                    {texts.marketplace.openContent}
                  </Button>
                ) : null}

                {purchase.state === "HELD" ? (
                  <>
                    <Button
                      size="sm"
                      className="rounded-full gap-1"
                      disabled={confirm.isPending}
                      onClick={() => confirm.mutate(purchase.id)}
                    >
                      <BadgeCheck className="h-4 w-4" aria-hidden />

                      <>{texts.marketplace.confirmReceipt}</>
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-full gap-1"
                      disabled={refund.isPending}
                      onClick={() => refund.mutate(purchase.id)}
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden />

                      <>{texts.marketplace.refundAction}</>
                    </Button>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function MySales({ sales }: { sales: Awaited<ReturnType<typeof marketplaceApi.sales>> }) {
  return (
    <section className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4 sm:p-5">
      <h2 className="text-base font-semibold text-text-strong">{texts.marketplace.mySales}</h2>

      <ul className="space-y-2">
        {sales.map((sale) => (
          <li
            key={sale.id}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-border-soft bg-surface-1 p-3 text-sm"
          >
            <span className="min-w-0 flex-1 break-words">
              {texts.marketplace.saleOf(formatFaisca(sale.price))}
            </span>

            <StateChip state={sale.state} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function PublishButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="rounded-full gap-1.5"
        onClick={() => setOpen(true)}
      >
        <Sparkles className="h-4 w-4" aria-hidden />

        <>{texts.marketplace.publishTheme}</>
      </Button>

      <ThemeSellDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

function SellContentButton({ onClick }: { onClick: () => void }) {
  return (
    <Button size="sm" className="rounded-full gap-1.5" onClick={onClick}>
      <Store className="h-4 w-4" aria-hidden />

      <>{texts.marketplace.publishContent}</>
    </Button>
  );
}

/** Container + view do Marketplace: vitrine própria, com prévias reais e hierarquia clara. */
export function MarketplaceSection() {
  const authenticated = useIsAuthenticated();
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<string | null>(null);
  const [sellContentOpen, setSellContentOpen] = useState(false);
  const [contentPurchase, setContentPurchase] = useState<MarketplacePurchase | null>(null);
  const [bought, setBought] = useState<{ title: string; price: number; purchaseId: string } | null>(
    null,
  );

  useEffect(() => {
    const timer = setTimeout(() => setSearch(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);

  const catalog = useQuery({
    queryKey: ["marketplace", "catalog", search, kind],
    queryFn: () => marketplaceApi.catalog(60, search || undefined, kind || undefined),
  });
  const purchases = useQuery({
    queryKey: ["marketplace", "purchases"],
    queryFn: () => marketplaceApi.purchases(),
    enabled: authenticated,
  });
  const sales = useQuery({
    queryKey: ["marketplace", "sales"],
    queryFn: () => marketplaceApi.sales(),
    enabled: authenticated,
  });
  const listings = catalog.data ?? [];

  return (
    <section className="mx-auto w-full min-w-0 max-w-5xl space-y-5 border-t border-border-soft pt-8">
      <header className="surface-card relative overflow-hidden rounded-3xl border border-border-soft p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 max-w-2xl space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary-text">
                <Store className="h-5 w-5" aria-hidden />
              </span>

              <h2 className="text-2xl font-semibold tracking-tight text-text-strong">
                {texts.marketplace.title}
              </h2>
            </div>

            <p className="text-sm leading-relaxed text-text-subtle">
              {texts.marketplace.description}
            </p>
          </div>

          {authenticated ? (
            <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-stretch">
              <SellContentButton onClick={() => setSellContentOpen(true)} />
              <PublishButton />
            </div>
          ) : null}
        </div>
      </header>

      <div className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-subtle"
            aria-hidden
          />
          <Input
            aria-label={texts.marketplace.searchLabel}
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder={texts.marketplace.searchPlaceholder}
            className="pl-9"
          />
        </div>

        <div
          role="group"
          aria-label={texts.marketplace.categoriesLabel}
          className="flex flex-wrap gap-1.5"
        >
          <button
            type="button"
            onClick={() => setKind(null)}
            aria-pressed={kind === null}
            className={cn(
              "min-h-9 rounded-full border px-3 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              kind === null
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border-soft bg-surface-1 text-text-subtle hover:border-primary/50 hover:text-text-strong",
            )}
          >
            {texts.marketplace.allCategories}
          </button>
          {MARKETPLACE_KINDS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setKind(kind === value ? null : value)}
              aria-pressed={kind === value}
              className={cn(
                "min-h-9 rounded-full border px-3 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                kind === value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border-soft bg-surface-1 text-text-subtle hover:border-primary/50 hover:text-text-strong",
              )}
            >
              {MARKETPLACE_KIND_LABELS[value]}
            </button>
          ))}
        </div>

        {catalog.data ? (
          <p className="text-xs text-text-subtle">{texts.marketplace.results(listings.length)}</p>
        ) : null}
      </div>

      {purchases.data && purchases.data.length > 0 ? (
        <MyPurchases
          purchases={purchases.data}
          onOpenContent={(purchase) => setContentPurchase(purchase)}
        />
      ) : null}
      {sales.data && sales.data.length > 0 ? <MySales sales={sales.data} /> : null}

      {catalog.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="surface-card h-80 animate-pulse rounded-2xl border border-border-soft"
            />
          ))}
        </div>
      ) : catalog.isError ? (
        <p className="rounded-2xl border border-border-soft bg-surface-card p-8 text-center text-sm text-text-subtle">
          {texts.marketplace.loadError}
        </p>
      ) : listings.length === 0 ? (
        <div className="surface-card rounded-2xl border border-border-soft p-8 text-center">
          <Store className="mx-auto h-10 w-10 text-primary" aria-hidden />

          <p className="mt-3 text-sm font-medium text-text-strong">
            {texts.marketplace.emptyTitle}
          </p>

          <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-text-subtle">
            {texts.marketplace.emptyHint}
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {listings.map((listing) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              onBought={(purchaseId) =>
                setBought({ title: listing.title, price: listing.price, purchaseId })
              }
            />
          ))}
        </ul>
      )}

      <Dialog open={bought !== null} onOpenChange={(open) => !open && setBought(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-normal">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-primary-soft text-primary">
                <Check className="h-5 w-5" aria-hidden />
              </span>

              <>{texts.marketplace.purchaseConfirmed}</>
            </DialogTitle>
          </DialogHeader>

          {bought ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-border-soft bg-surface-1 p-4">
                <p className="break-words text-sm font-semibold text-text-strong">{bought.title}</p>

                <p className="mt-1 flex items-center gap-1.5 text-lg font-semibold text-primary">
                  <Sparkles className="h-4 w-4" aria-hidden />
                  {formatFaisca(bought.price)}
                </p>

                <p className="mt-2 text-xs leading-relaxed text-text-subtle">
                  {texts.marketplace.purchaseHeld}
                </p>
              </div>

              <div className="flex justify-end">
                <Button className="rounded-full" onClick={() => setBought(null)}>
                  {texts.marketplace.keepShopping}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {contentPurchase ? (
        <MarketplaceContentDialog
          purchaseId={contentPurchase.id}
          title={contentPurchase.title}
          onClose={() => setContentPurchase(null)}
        />
      ) : null}

      <MarketplaceSellDialog open={sellContentOpen} onOpenChange={setSellContentOpen} />
    </section>
  );
}
