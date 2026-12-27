// @vitest-environment jsdom
import { type ReactNode, act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { Route } from "@/routes/carteira";
import { texts } from "@/texts";
import type { LojaItem } from "@/types/application/loja/loja-item";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { formatFaisca } from "@/lib/faisca";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: { component: () => ReactNode }) => ({
    options,
    useSearch: () => ({}),
    useNavigate: () => () => {},
  }),
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));
// A vitrine do marketplace tem a própria suíte; aqui só interessa que ela vive na aba Loja.
vi.mock("@/components/marketplace/marketplace-section", () => ({
  MarketplaceSection: () => <div data-testid="marketplace" />,
}));
// Os eventos do Saci têm a própria cobertura (lib/cosmetics e lib/api/cosmetic-events).
vi.mock("@/components/events/saci-spot", () => ({ SaciSpot: () => null }));
vi.mock("@/components/events/saci-duel-panel", () => ({ SaciDuelPanel: () => null }));
vi.mock("@/lib/require-auth", () => ({ requireAuth: vi.fn() }));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/ui")>()),
  useToast: () => ({ toast: vi.fn() }),
}));
vi.mock("@/lib/current-user", () => ({ useCurrentUser: () => ({ data: undefined }) }));
vi.mock("@/lib/api", () => ({
  walletApi: { wallet: vi.fn(), cotacao: vi.fn() },
  lojaApi: {
    catalog: vi.fn(),
    collections: vi.fn(),
    buy: vi.fn(),
    buyLook: vi.fn(),
    equip: vi.fn(),
    unequip: vi.fn(),
  },
  cosmeticEventsApi: { duel: vi.fn(), hunt: vi.fn(), choose: vi.fn(), find: vi.fn() },
}));

const catalog: LojaItem[] = [
  "ambar",
  "esmeralda",
  "violeta",
  "coral",
  "aurora",
  "pulsar",
  "solar",
  "tempestade",
  "inferno",
  "buraco-negro",
  "orbita",
  "glacial",
  "toxica",
  "nebulosa",
  "supernova",
  "portal",
  "holograma",
  "galaxia",
].map((name, index) => ({
  id: `moldura-${name}`,
  kind: "FRAME",
  collection: null,
  available: true,
  purchasable: true,
  name,
  description: "Moldura de demonstração",
  priceMf: 2000,
  cssRing: "",
  releaseOrder: index + 1,
  owned: index % 2 === 0,
  equipped: false,
}));
/** Owned, but not a frame: "Meus itens" lists it with the frames. */
const ownedBadge: LojaItem = {
  ...catalog[0],
  id: "emblema-carapuca",
  kind: "BADGE",
  collection: "saci",
  name: "Carapuça",
  releaseOrder: catalog.length + 1,
  owned: true,
};
describe("Carteira, loja e meus itens", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["loja", "oldest"], [...catalog, ownedBadge]);
    client.setQueryData(
      ["loja", "newest"],
      [ownedBadge, ...[...catalog].sort((a, b) => b.releaseOrder - a.releaseOrder)],
    );
    client.setQueryData(["loja", "colecoes"], []);
    client.setQueryData(["carteira"], { balance: 0, chave: "demonstracao", entries: [] });
    client.setQueryData(["cotacao"], { brlCents: 100, brlMicros: 1_000_000, historico: [] });
    const Page = Route.options.component!;
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Page />
        </QueryClientProvider>,
      ),
    );
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    client.clear();
    vi.unstubAllGlobals();
  });

  async function openTab(value: string) {
    const tab = [...host.querySelectorAll<HTMLButtonElement>("[role=tab]")].find(
      (element) => element.textContent === value,
    )!;
    await act(async () => {
      tab.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }));
    });
  }

  /** Os itens da aba "Meus itens", na ordem em que aparecem na tela. */
  function itemIds(): string[] {
    return [...host.querySelectorAll<HTMLElement>("[data-item-id]")].map(
      (element) => element.dataset.itemId!,
    );
  }

  /** Os títulos de seção da aba, na ordem em que aparecem. */
  function headings(): string[] {
    return [...host.querySelectorAll("h2, h3")].map((element) => element.textContent ?? "");
  }

  async function click(text: string) {
    const button = [...host.querySelectorAll("button")].find(
      (element) => element.textContent === text,
    )!;
    await act(async () => button.click());
  }

  it("abre em Carteira e exibe ícones nas três abas", () => {
    const tabs = [...host.querySelectorAll("[role=tab]")];
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      texts.frameShop.walletTab,
      texts.frameShop.storeTab,
      texts.frameShop.ownedTab,
    ]);
    expect(tabs[0].textContent).toBe(texts.frameShop.walletTab);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    for (const tab of tabs.slice(1)) expect(tab.getAttribute("aria-selected")).toBe("false");
    expect(tabs[0].querySelector("svg.lucide-zap")).not.toBeNull();
    for (const tab of tabs) expect(tab.querySelector("svg[aria-hidden=true]")).not.toBeNull();
    expect(host.textContent).toContain(texts.wallet.history);
  });

  it("a lista de abas começa na esquerda: a aba ativa não sai cortada quando a lista rola", () => {
    // A lista rola (`overflow-x-auto`) e a barra de rolagem fica escondida: centralizada, a aba
    // ativa saía cortada à esquerda no celular (chamado da Loja, #1414).
    const lista = host.querySelector("[role=tablist]")!;
    expect(lista.className.split(" ")).toContain("justify-start");
  });

  it("mostra a sequência que vem com a carteira antes do histórico", async () => {
    await act(async () =>
      client.setQueryData(["carteira"], {
        balance: 0,
        chave: "demonstracao",
        entries: [],
        streak: {
          currentDays: 3,
          longestDays: 8,
          todayDone: false,
          freezesAvailable: 1,
          lastFrozenDay: null,
        },
      }),
    );
    // O react-query avisa os observadores no próximo tique.
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    const text = host.textContent ?? "";
    expect(text).toContain("Sua sequência");
    expect(text.indexOf("Sua sequência")).toBeLessThan(text.indexOf(texts.wallet.history));
  });

  it("sem a sequência na resposta, a carteira fica como era", () => {
    expect(host.textContent).not.toMatch(/sequência/i);
  });

  it("a aba Loja junta os cosméticos e o marketplace", async () => {
    await openTab(texts.frameShop.storeTab);
    expect(host.querySelector("[data-testid=marketplace]")).not.toBeNull();
    expect(host.querySelector(".loja")).not.toBeNull();
  });

  it("o endereço antigo do marketplace cai na loja", () => {
    const validate = Route.options.validateSearch as unknown as (
      search: Record<string, unknown>,
    ) => Record<string, unknown>;
    expect(validate({ tab: "marketplace" })).toEqual({ tab: "loja" });
    expect(validate({ tab: "loja" })).toEqual({ tab: "loja" });
    expect(validate({ tab: "minhas" })).toEqual({ tab: "minhas" });
    expect(validate({ tab: "nao-existe" })).toEqual({});
  });

  it("abre a loja de cosméticos na aba Loja", async () => {
    await openTab(texts.frameShop.storeTab);
    expect(host.querySelector(".loja")).not.toBeNull();
    expect(host.textContent).toContain(texts.frameShop.title);
    // Sem coleções, a loja abre em Destaques; "Todas as customizações" mostra os clássicos.
    expect(host.textContent).toContain(texts.frameShop.store.featuredItems);
    await click(texts.frameShop.store.todas);
    expect(host.querySelector(".loja-item")).not.toBeNull();
    expect(host.textContent).toContain("galaxia");
  });

  /** Troca o catálogo em cache e deixa o react-query avisar os observadores. */
  async function setCatalog(items: LojaItem[]) {
    await act(async () => {
      client.setQueryData(["loja", "oldest"], items);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  it("a aba Meus itens lista tudo o que foi comprado, não só molduras", async () => {
    await openTab(texts.frameShop.ownedTab);
    const owned = [...catalog, ownedBadge].filter((item) => item.owned);
    expect(itemIds()).toEqual(owned.map((item) => item.id));
    // O emblema comprado aparece junto das molduras, na subcategoria dele.
    const sections = headings().join(" ");
    expect(sections).toContain(texts.frameShop.myItems.kinds.BADGE);
    expect(sections).toContain(texts.frameShop.myItems.kinds.FRAME);
  });

  it("deixa os ativos no topo, antes do resto", async () => {
    const equipped = { ...catalog[1], owned: true, equipped: true };
    await setCatalog([...catalog, ownedBadge, equipped]);
    await openTab(texts.frameShop.ownedTab);
    expect(itemIds()[0]).toBe(equipped.id);
    expect(headings()[0]).toBe(texts.frameShop.myItems.ownedTitle);
    expect(headings().indexOf(texts.frameShop.myItems.activeTitle)).toBeLessThan(
      headings().indexOf(texts.frameShop.myItems.restTitle),
    );
    // O ativo não se repete na lista de baixo.
    expect(itemIds().filter((id) => id === equipped.id)).toHaveLength(1);
  });

  it("equipa e tira o item direto da lista", async () => {
    const { lojaApi, walletApi } = await import("@/lib/api");
    // A invalidação depois do equipar refaz as duas consultas: elas respondem, não `undefined`.
    vi.mocked(lojaApi.catalog).mockResolvedValue([...catalog, ownedBadge]);
    vi.mocked(walletApi.wallet).mockResolvedValue({
      balance: 0,
      escala: 1,
      cotacaoBrlCents: 100,
      cotacaoBrlMicros: 1_000_000,
      chave: "demonstracao",
      entries: [],
    });
    vi.mocked(lojaApi.equip).mockResolvedValue({ id: "moldura-ambar", equipped: true });
    vi.mocked(lojaApi.unequip).mockResolvedValue({ id: "moldura-ambar", equipped: false });
    await openTab(texts.frameShop.ownedTab);
    await click(texts.frameShop.myItems.equip);
    expect(lojaApi.equip).toHaveBeenCalledWith("moldura-ambar");
  });

  it("sem nada comprado, explica e leva para a loja", async () => {
    await setCatalog(catalog.map((item) => ({ ...item, owned: false })));
    await openTab(texts.frameShop.ownedTab);
    expect(host.textContent).toContain(texts.frameShop.myItems.empty);
    await click(texts.frameShop.myItems.emptyCta);
    expect(host.querySelector(".loja")).not.toBeNull();
  });

  it("filtra os meus itens pela categoria", async () => {
    await openTab(texts.frameShop.ownedTab);
    const group = host.querySelector(
      `[role=group][aria-label="${texts.frameShop.myItems.filterLabel}"]`,
    )!;
    const filters = [...group.querySelectorAll<HTMLButtonElement>("button")];
    expect(filters.map((element) => element.textContent)).toEqual([
      `${texts.frameShop.myItems.allFilter}${catalog.filter((item) => item.owned).length + 1}`,
      `${texts.frameShop.myItems.kinds.FRAME}${catalog.filter((item) => item.owned).length}`,
      `${texts.frameShop.myItems.kinds.BADGE}1`,
    ]);

    const badge = filters.find((element) =>
      element.textContent?.startsWith(texts.frameShop.myItems.kinds.BADGE),
    )!;
    await act(async () => badge.click());
    expect(itemIds()).toEqual(["emblema-carapuca"]);
    expect(badge.getAttribute("aria-pressed")).toBe("true");

    await act(async () => filters[0].click());
    expect(itemIds()).toHaveLength(catalog.filter((item) => item.owned).length + 1);
  });

  it("quando tudo está equipado, só a seção de ativos aparece", async () => {
    const allEquipped = [...catalog, ownedBadge].map((item) => ({
      ...item,
      owned: true,
      equipped: true,
    }));
    await setCatalog(allEquipped);
    await openTab(texts.frameShop.ownedTab);
    expect(headings()).toContain(texts.frameShop.myItems.activeTitle);
    expect(headings()).not.toContain(texts.frameShop.myItems.restTitle);
    expect(itemIds()).toHaveLength(allEquipped.length);
  });

  it("resume as movimentações reais da carteira", async () => {
    await act(async () =>
      client.setQueryData(["carteira"], {
        balance: 65_000,
        chave: "demonstracao",
        entries: [
          {
            kind: "REWARD",
            refId: null,
            message: null,
            amount: 50_000,
            createdAt: "2026-12-26T12:00:00Z",
          },
          {
            kind: "PURCHASE",
            refId: "loja-1",
            message: "Compra na loja",
            amount: -20_000,
            createdAt: "2026-12-26T12:05:00Z",
          },
          {
            kind: "TRANSFER_OUT",
            refId: "tx-1",
            message: null,
            amount: -10_000,
            createdAt: "2026-12-26T12:10:00Z",
          },
        ],
      }),
    );
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

    const stat = (label: string): string | undefined => {
      const term = [...host.querySelectorAll("dt")].find((element) =>
        element.textContent?.includes(label),
      );
      return term?.parentElement?.querySelector("dd")?.textContent ?? undefined;
    };
    expect(stat(texts.frameShop.walletSummary.credits)).toBe(formatFaisca(50_000));
    expect(stat(texts.frameShop.walletSummary.debits)).toBe(formatFaisca(30_000));
    expect(stat(texts.frameShop.walletSummary.rewards)).toBe(formatFaisca(50_000));
    expect(stat(texts.frameShop.walletSummary.purchases)).toBe(formatFaisca(20_000));
    expect(host.textContent).toContain(texts.frameShop.walletSummary.purchasedCount(1));
  });

  it("filtra o extrato por entradas, saídas, recompensas e compras", async () => {
    await act(async () =>
      client.setQueryData(["carteira"], {
        balance: 65_000,
        chave: "demonstracao",
        entries: [
          {
            kind: "REWARD",
            refId: null,
            message: null,
            amount: 50_000,
            createdAt: "2026-12-26T12:00:00Z",
          },
          {
            kind: "PURCHASE",
            refId: "loja-1",
            message: "Compra na loja",
            amount: -20_000,
            createdAt: "2026-12-26T12:05:00Z",
          },
          {
            kind: "TRANSFER_OUT",
            refId: "tx-1",
            message: null,
            amount: -10_000,
            createdAt: "2026-12-26T12:10:00Z",
          },
        ],
      }),
    );
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

    const group = host.querySelector(
      `[role=group][aria-label="${texts.frameShop.walletSummary.filterLabel}"]`,
    )!;
    const filter = (value: keyof typeof texts.frameShop.walletSummary.filters): HTMLButtonElement =>
      [...group.querySelectorAll<HTMLButtonElement>("button")].find(
        (element) => element.textContent === texts.frameShop.walletSummary.filters[value],
      )!;
    const rows = () => [...host.querySelectorAll("ul.divide-y > li")];

    expect(rows()).toHaveLength(3);
    await act(async () => filter("OUT").click());
    expect(rows()).toHaveLength(2);
    expect(
      rows()
        .map((row) => row.textContent)
        .join(" "),
    ).not.toContain("Recompensa");

    await act(async () => filter("PURCHASES").click());
    expect(rows()).toHaveLength(1);
    expect(rows()[0].textContent).toContain("Compra na loja");

    await act(async () => filter("REWARDS").click());
    expect(rows()).toHaveLength(1);

    await act(async () => filter("IN").click());
    expect(rows()).toHaveLength(1);

    await act(async () => filter("ALL").click());
    expect(rows()).toHaveLength(3);
  });

  it("avisa quando o filtro do extrato não tem movimentação", async () => {
    await act(async () =>
      client.setQueryData(["carteira"], {
        balance: 10_000,
        chave: "demonstracao",
        entries: [
          {
            kind: "REWARD",
            refId: null,
            message: null,
            amount: 10_000,
            createdAt: "2026-12-26T12:00:00Z",
          },
        ],
      }),
    );
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    const group = host.querySelector(
      `[role=group][aria-label="${texts.frameShop.walletSummary.filterLabel}"]`,
    )!;
    const purchases = [...group.querySelectorAll<HTMLButtonElement>("button")].find(
      (element) => element.textContent === texts.frameShop.walletSummary.filters.PURCHASES,
    )!;
    await act(async () => purchases.click());
    expect(host.textContent).toContain(texts.frameShop.walletSummary.filteredEmpty);
  });
});
