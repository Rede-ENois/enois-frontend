// @vitest-environment jsdom
import { act } from "react";

import { texts } from "@/texts";
import type { LojaCatalogCollection } from "@/types/components/wallet/loja-catalog-collection";
import type { LojaCatalogItem } from "@/types/components/wallet/loja-catalog-item";
import type { LojaCatalogLook } from "@/types/components/wallet/loja-catalog-look";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { formatFaisca } from "@/lib/faisca";

import { CosmeticCatalog } from "./cosmetic-catalog";

const frameSpies = vi.hoisted(() => ({ props: [] as Record<string, unknown>[] }));
vi.mock("@/components/post/sandboxed-html-frame", () => ({
  SandboxedHtmlFrame: (props: Record<string, unknown>) => {
    frameSpies.props.push(props);
    return null;
  },
}));

const storeTexts = texts.frameShop.store;
const productTexts = storeTexts.product;
const purchaseTexts = storeTexts.purchase;

/** Um item de cada canto do catálogo: clássicos, sazonais e um de fora de temporada. */
const shopItems: LojaCatalogItem[] = [
  {
    id: "moldura-ambar",
    kind: "FRAME",
    collection: null,
    name: "Âmbar",
    description: "Clássica, o ano inteiro",
    priceLabel: "20",
    priceMf: 20_000,
    releaseOrder: 1,
    available: true,
    purchasable: true,
  },
  {
    id: "moldura-redemoinho",
    kind: "FRAME",
    collection: "saci",
    name: "Redemoinho",
    description: "Do Dia do Saci",
    priceLabel: "30",
    priceMf: 30_000,
    releaseOrder: 2,
    available: true,
    purchasable: true,
  },
  {
    id: "emblema-abobora",
    kind: "BADGE",
    collection: "halloween",
    name: "Abóbora",
    description: "Brasa do Halloween",
    priceLabel: "15",
    priceMf: 15_000,
    releaseOrder: 3,
    available: false,
    purchasable: true,
  },
  {
    id: "tema-noite",
    kind: "CARD_THEME",
    collection: "natal",
    name: "Noite de Natal",
    description: "Verde e dourado",
    priceLabel: "40",
    priceMf: 40_000,
    releaseOrder: 4,
    available: true,
    purchasable: true,
    owned: true,
  },
  {
    id: "jardim-cerrado",
    kind: "GARDEN",
    collection: null,
    name: "Cerrado",
    description: "Ipê do quintal",
    priceLabel: "10",
    priceMf: 10_000,
    releaseOrder: 5,
    available: true,
    purchasable: true,
  },
];

const shopCollections: LojaCatalogCollection[] = [
  { id: "saci", name: "Dia do Saci", available: true, looks: [] },
  { id: "halloween", name: "Halloween", available: false, looks: [] },
  { id: "natal", name: "Natal", available: true, looks: [] },
];

/** Um look com peça à venda, peça já comprada e peça fora da loja hoje. */
const lookCollections: LojaCatalogCollection[] = [
  {
    id: "saci",
    name: "Dia do Saci",
    available: true,
    looks: [
      {
        id: "look-saci",
        title: "Saci-pererê",
        items: ["tema-noite", "moldura-redemoinho", "emblema-abobora"],
        priceLabel: "30",
        priceMf: 30_000,
      },
    ],
  },
];

/** Look com todas as peças precificadas: dá para mostrar custo e economia reais. */
const economyCollections: LojaCatalogCollection[] = [
  {
    id: "saci",
    name: "Dia do Saci",
    available: true,
    looks: [
      {
        id: "look-saci",
        title: "Saci-pererê",
        items: ["tema-noite", "moldura-redemoinho", "jardim-cerrado"],
        priceLabel: "30",
        priceMf: 30_000,
      },
    ],
  },
];

const user = { name: "Ana" };

describe("Catálogo da loja", () => {
  let root: Root;
  let host: HTMLDivElement;
  const actions = {
    onRetry: vi.fn(),
    onBuy: vi.fn(),
    onBuyLook: vi.fn(),
    onEquip: vi.fn(),
    onUnequip: vi.fn(),
    onEquipLook: vi.fn(),
    onUnequipLook: vi.fn(),
  };

  function render(props: {
    items?: LojaCatalogItem[];
    collections?: LojaCatalogCollection[];
    lookPending?: string | null;
    bannerHtml?: { html: string; allowSoundCloudPlayer: boolean };
    balanceMf?: number | null;
    actionPending?: boolean;
  }) {
    const node = (
      <CosmeticCatalog
        items={props.items ?? shopItems}
        collections={props.collections ?? shopCollections}
        user={user}
        actionPending={props.actionPending ?? false}
        {...actions}
        {...(props.lookPending === undefined ? {} : { lookPending: props.lookPending })}
        {...(props.bannerHtml === undefined ? {} : { bannerHtml: props.bannerHtml })}
        {...(props.balanceMf === undefined ? {} : { balanceMf: props.balanceMf })}
      />
    );
    return act(async () => root.render(node));
  }

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    frameSpies.props.length = 0;
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await render({});
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  const cards = (): HTMLElement[] => [...host.querySelectorAll<HTMLElement>(".loja-item")];

  const names = (): (string | null)[] =>
    cards().map((element) => element.querySelector("h3")?.textContent ?? null);

  const card = (name: string): HTMLElement =>
    cards().find((element) => element.querySelector("h3")?.textContent === name)!;

  const buttonIn = (scope: ParentNode, label: string): HTMLButtonElement =>
    [...scope.querySelectorAll<HTMLButtonElement>("button")].find(
      (element) => element.textContent?.trim() === label,
    )!;

  const section = (label: string): HTMLButtonElement =>
    buttonIn(
      host.querySelector(`[role="group"][aria-label="${storeTexts.sectionsLabel}"]`)!,
      label,
    );

  const select = (label: string): HTMLSelectElement =>
    host.querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)!;

  const dialog = (): HTMLElement | null => document.querySelector<HTMLElement>("[role=dialog]");

  async function click(element: HTMLElement) {
    await act(async () => element.click());
  }

  async function openSection(label: string) {
    await click(section(label));
  }

  /** Escolhe uma opção de <select> pelo value como o navegador faria. */
  async function choose(element: HTMLSelectElement, value: string) {
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
      setter.call(element, value);
      element.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  async function search(text: string) {
    const input = host.querySelector<HTMLInputElement>("input[type=search]")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  const optionsOf = (element: HTMLSelectElement): { value: string; label: string }[] =>
    [...element.options].map((option) => ({
      value: option.value,
      label: option.textContent ?? "",
    }));

  const number = (priceLabel: string): string => `${priceLabel} faíscas`;

  it("abre em Destaques com saldo, itens em destaque e a prévia do perfil", async () => {
    await render({ collections: lookCollections, balanceMf: 100_000 });

    expect(section(storeTexts.destaques).getAttribute("aria-pressed")).toBe("true");
    expect(host.textContent).toContain(texts.frameShop.title);
    expect(host.querySelector("h2")?.textContent).toBe(texts.frameShop.storeTab);
    expect(host.textContent).toContain(formatFaisca(100_000));
    expect(host.textContent).toContain(storeTexts.featuredLooks);
    expect(host.textContent).toContain(storeTexts.featuredItems);
    expect(host.textContent).toContain(storeTexts.featuredCollections);
    // O look em destaque aparece antes de tudo (o primeiro de cada coleção da temporada).
    expect(host.querySelectorAll(".loja-look")).toHaveLength(1);
    expect(names()).toEqual(["Noite de Natal", "Âmbar", "Cerrado"]);
    expect(host.textContent).toContain(storeTexts.tryOn.notTrying);
    expect(host.textContent).toContain("Dia do Saci");
  });

  it("a seção Todas abre o catálogo da temporada, sem as coleções de fora", async () => {
    await openSection(storeTexts.todas);

    expect(names()).toEqual(["Âmbar", "Redemoinho", "Noite de Natal", "Cerrado"]);
    expect(host.textContent).toContain(texts.cosmetics.shop.allTitle);
    expect(host.textContent).not.toContain("Abóbora");
    expect(optionsOf(select(storeTexts.filters.collection))).toEqual([
      { value: "ALL", label: storeTexts.filters.all },
      { value: "saci", label: "Dia do Saci" },
      { value: "natal", label: "Natal" },
      { value: "CLASSICS", label: storeTexts.classics },
    ]);
    expect(select(storeTexts.filters.collection).getAttribute("aria-label")).toBe(
      storeTexts.filters.collection,
    );
  });

  it("os contadores de categoria somam só o que está na loja", async () => {
    await openSection(storeTexts.todas);
    const category = select(productTexts.category);
    const byValue = Object.fromEntries(
      optionsOf(category).map((option) => [option.value, option.label]),
    );

    // Abóbora está fora da temporada: fica de fora da contagem.
    expect(byValue).toMatchObject({
      ALL: "Tudo (4)",
      FRAME: "Molduras (2)",
      BADGE: "Emblemas (0)",
      CARD_THEME: "Temas (1)",
      GARDEN: "Jardins (1)",
      BANNER: "Banners (0)",
    });
  });

  it("filtra por coleção, mostra o álbum só dentro dela e volta para todas", async () => {
    await openSection(storeTexts.todas);
    const collection = select(storeTexts.filters.collection);

    await choose(collection, "saci");
    expect(names()).toEqual(["Redemoinho"]);
    expect(host.querySelector(".loja-album")).not.toBeNull();
    expect(host.textContent).toContain("Álbum");
    expect(host.textContent).toContain(storeTexts.collectionOwned(0, 1));
    // O Halloween está fora da temporada: nem vira opção de filtro.
    expect(optionsOf(collection).map((option) => option.label)).not.toContain("Halloween");

    await choose(collection, "ALL");
    expect(names()).toEqual(["Âmbar", "Redemoinho", "Noite de Natal", "Cerrado"]);
    expect(host.querySelector(".loja-album")).toBeNull();
  });

  it("a busca varre nome, descrição e coleção, e não acha o que não está à venda", async () => {
    await openSection(storeTexts.todas);

    await search("abóbora");
    expect(names()).toEqual([]);
    expect(host.textContent).toContain("0 resultados");
    expect(host.textContent).toContain('Nada encontrado pra "abóbora"');

    await search("redemoinho");
    expect(names()).toEqual(["Redemoinho"]);
    expect(host.textContent).toContain("1 resultado");

    await search("ipê");
    expect(names()).toEqual(["Cerrado"]);

    await search("dia do saci");
    expect(names()).toEqual(["Redemoinho"]);
  });

  it("combina filtros, ordena e limpa tudo de uma vez", async () => {
    await openSection(storeTexts.todas);

    await choose(select(storeTexts.filters.sort), "price-desc");
    expect(names()).toEqual(["Noite de Natal", "Redemoinho", "Âmbar", "Cerrado"]);
    expect(host.textContent).toContain(storeTexts.filters.active(1));

    await choose(select(productTexts.category), "FRAME");
    expect(names()).toEqual(["Redemoinho", "Âmbar"]);
    expect(host.textContent).toContain(storeTexts.filters.active(2));

    await choose(select(storeTexts.filters.collection), "CLASSICS");
    expect(names()).toEqual(["Âmbar"]);
    expect(host.textContent).toContain(storeTexts.filters.active(3));

    await click(buttonIn(host, storeTexts.filters.clear));
    expect(names()).toEqual(["Âmbar", "Redemoinho", "Noite de Natal", "Cerrado"]);
    expect(host.textContent).not.toContain("filtros ativos");
    expect(host.textContent).not.toContain("filtro ativo");
    expect(select(storeTexts.filters.collection).value).toBe("ALL");
    expect(select(productTexts.category).value).toBe("ALL");
    expect(select(storeTexts.filters.sort).value).toBe("relevance");
  });

  it("ordena por nome e por preço crescente", async () => {
    await openSection(storeTexts.todas);
    const sort = select(storeTexts.filters.sort);

    await choose(sort, "name");
    expect(names()).toEqual(["Âmbar", "Cerrado", "Noite de Natal", "Redemoinho"]);

    await choose(sort, "price-asc");
    expect(names()).toEqual(["Cerrado", "Âmbar", "Redemoinho", "Noite de Natal"]);
  });

  it("pagina o catálogo em blocos de 24", async () => {
    const many: LojaCatalogItem[] = Array.from({ length: 30 }, (_, index) => ({
      ...shopItems[0],
      id: `moldura-${index}`,
      name: `Moldura ${index}`,
      priceLabel: "5",
      priceMf: 5_000,
      releaseOrder: index,
    }));
    await render({ items: many, collections: [] });
    await openSection(storeTexts.todas);

    expect(cards()).toHaveLength(24);
    expect(host.textContent).toContain("Mostrando 24 de 30");
    await click(buttonIn(host, "Mostrar mais"));
    expect(cards()).toHaveLength(30);
    expect(host.textContent).toContain("Mostrando 30 de 30");
    expect(
      [...host.querySelectorAll("button")].some(
        (element) => element.textContent?.trim() === "Mostrar mais",
      ),
    ).toBe(false);
  });

  it("compra e equipa direto do cartão", async () => {
    await render({ balanceMf: 50_000 });
    await openSection(storeTexts.todas);

    await click(buttonIn(card("Âmbar"), productTexts.buy));
    const confirmation = dialog()!;
    expect(confirmation.textContent).toContain(purchaseTexts.title);
    expect(confirmation.textContent).toContain("Âmbar");
    expect(confirmation.textContent).toContain(number("20"));
    expect(confirmation.textContent).toContain(formatFaisca(50_000));
    expect(confirmation.textContent).toContain(formatFaisca(30_000));
    expect(actions.onBuy).not.toHaveBeenCalled();

    await click(buttonIn(confirmation, purchaseTexts.confirm));
    expect(actions.onBuy).toHaveBeenCalledWith("moldura-ambar");
    expect(actions.onBuyLook).not.toHaveBeenCalled();
    expect(dialog()).toBeNull();

    await click(buttonIn(card("Noite de Natal"), productTexts.equip));
    expect(actions.onEquip).toHaveBeenCalledWith("tema-noite");
    expect(actions.onBuy).toHaveBeenCalledTimes(1);
  });

  it("saldo insuficiente bloqueia a confirmação e cancelar não compra", async () => {
    await render({ balanceMf: 5_000 });
    await openSection(storeTexts.todas);
    await click(buttonIn(card("Âmbar"), productTexts.buy));

    const confirmation = dialog()!;
    expect(confirmation.textContent).toContain(purchaseTexts.insufficient);
    expect(confirmation.textContent).toContain(formatFaisca(0));
    const confirm = buttonIn(confirmation, purchaseTexts.confirm);
    expect(confirm.disabled).toBe(true);
    await click(confirm);
    expect(actions.onBuy).not.toHaveBeenCalled();

    await click(buttonIn(confirmation, purchaseTexts.cancel));
    expect(dialog()).toBeNull();
    expect(actions.onBuy).not.toHaveBeenCalled();
  });

  it("a peça que já é sua continua na loja depois da temporada, pronta para equipar", async () => {
    await render({
      items: shopItems.map((item) =>
        item.id === "emblema-abobora" ? { ...item, owned: true } : item,
      ),
    });
    await openSection(storeTexts.todas);

    const owned = card("Abóbora");
    expect(owned.textContent).toContain(productTexts.owned);
    expect(owned.textContent).not.toContain(productTexts.buy);
    await click(buttonIn(owned, productTexts.equip));
    expect(actions.onEquip).toHaveBeenCalledWith("emblema-abobora");
    expect(
      optionsOf(select(storeTexts.filters.collection)).map((option) => option.label),
    ).not.toContain("Halloween");
  });

  it("sem coleções cadastradas, a loja continua mostrando tudo o que está à venda", async () => {
    await render({ collections: [] });
    await openSection(storeTexts.todas);
    expect(names()).toEqual(["Âmbar", "Redemoinho", "Noite de Natal", "Cerrado"]);
    expect(optionsOf(select(storeTexts.filters.collection))).toEqual([
      { value: "ALL", label: storeTexts.filters.all },
      { value: "CLASSICS", label: storeTexts.classics },
    ]);
  });

  it("abre os detalhes do produto com estado, preço e prova no perfil", async () => {
    await openSection(storeTexts.todas);
    await click(buttonIn(card("Âmbar"), productTexts.details));

    let details = dialog()!;
    expect(details.textContent).toContain("Âmbar");
    expect(details.textContent).toContain("Clássica, o ano inteiro");
    expect(details.textContent).toContain("Molduras");
    expect(details.textContent).toContain(storeTexts.classics);
    expect(details.textContent).toContain(number("20"));
    expect(details.textContent).toContain(productTexts.status.available);

    const tryOn = buttonIn(details, productTexts.tryOn);
    expect(tryOn.getAttribute("aria-pressed")).toBe("false");
    await click(tryOn);
    details = dialog()!;
    expect(buttonIn(details, productTexts.stopTrying).getAttribute("aria-pressed")).toBe("true");

    await click(buttonIn(details, productTexts.buyWithPrice(number("20"))));
    expect(document.body.textContent).toContain(purchaseTexts.title);
    expect(document.body.textContent).not.toContain(productTexts.status.available);
    await click(buttonIn(dialog()!, purchaseTexts.confirm));
    expect(actions.onBuy).toHaveBeenCalledWith("moldura-ambar");
    expect(dialog()).toBeNull();
  });

  it("nos detalhes, o item já meu se equipa sem passar pela compra", async () => {
    await openSection(storeTexts.todas);
    await click(buttonIn(card("Noite de Natal"), productTexts.details));

    const details = dialog()!;
    expect(details.textContent).toContain(productTexts.status.owned);
    expect(details.textContent).not.toContain(productTexts.buyWithPrice(number("40")));
    await click(buttonIn(details, productTexts.equip));
    expect(actions.onEquip).toHaveBeenCalledWith("tema-noite");
    expect(actions.onBuy).not.toHaveBeenCalled();
  });

  it("mostra o look com as peças agrupadas por tipo e compra peça por peça", async () => {
    await render({ collections: lookCollections, balanceMf: 200_000 });
    await openSection(storeTexts.looks);
    const lookCard = host.querySelector<HTMLElement>(".loja-look")!;
    await click(buttonIn(lookCard, productTexts.details));

    const details = dialog()!;
    expect(details.textContent).toContain("Saci-pererê");
    expect(details.textContent).toContain(productTexts.components);
    expect(details.textContent).toContain("Temas");
    expect(details.textContent).toContain("Molduras");
    // Fora de temporada: a Abóbora não aparece entre as peças do look.
    expect(details.textContent).not.toContain("Abóbora");

    const rows = [...details.querySelectorAll("li")];
    const themeRow = rows.find((row) => row.textContent?.includes("Noite de Natal"))!;
    const frameRow = rows.find((row) => row.textContent?.includes("Redemoinho"))!;

    // Já comprada: a peça se equipa sozinha, sem comprar o look inteiro.
    expect(themeRow.textContent).toContain(productTexts.owned);
    await click(buttonIn(themeRow, productTexts.equip));
    expect(actions.onEquip).toHaveBeenCalledWith("tema-noite");

    // À venda: o preço aparece e a compra é só da peça, com a confirmação.
    expect(frameRow.textContent).toContain(number("30"));
    const buyPiece = [...frameRow.querySelectorAll<HTMLButtonElement>("button")].find(
      (element) =>
        element.getAttribute("aria-label") === texts.cosmetics.buyPiece("Redemoinho", number("30")),
    )!;
    await click(buyPiece);
    const confirmation = dialog()!;
    expect(confirmation.textContent).toContain(purchaseTexts.title);
    expect(confirmation.textContent).toContain("Redemoinho");
    await click(buttonIn(confirmation, purchaseTexts.confirm));
    expect(actions.onBuy).toHaveBeenCalledWith("moldura-redemoinho");
    expect(actions.onBuyLook).not.toHaveBeenCalled();
  });

  it("compra o look inteiro pela página de detalhes", async () => {
    await render({ collections: lookCollections, balanceMf: 200_000 });
    await openSection(storeTexts.looks);
    await click(buttonIn(host.querySelector<HTMLElement>(".loja-look")!, productTexts.details));

    const details = dialog()!;
    expect(details.textContent).toContain(productTexts.missingPieces(2));
    await click(buttonIn(details, productTexts.buyLook(number("30"))));
    const confirmation = dialog()!;
    expect(confirmation.textContent).toContain("Saci-pererê");
    expect(confirmation.textContent).toContain(number("30"));
    await click(buttonIn(confirmation, purchaseTexts.confirm));
    expect(actions.onBuyLook).toHaveBeenCalledWith("look-saci");
    expect(actions.onBuy).not.toHaveBeenCalled();
  });

  it("mostra economia e custo das peças só quando os preços reais permitem", async () => {
    await render({ collections: economyCollections, balanceMf: 200_000 });
    await openSection(storeTexts.looks);
    await click(buttonIn(host.querySelector<HTMLElement>(".loja-look")!, productTexts.details));

    const details = dialog()!;
    // Peças que faltam: Redemoinho (30) + Cerrado (10) = 40; o look sai por 30.
    expect(details.textContent).toContain(productTexts.separatePiecesCost(formatFaisca(40_000)));
    expect(details.textContent).toContain(productTexts.economy(formatFaisca(10_000)));
    expect(details.textContent).toContain(productTexts.ownedPieces(1, 3));
  });

  it("os looks seguem a coleção escolhida e chegam em páginas de 12", async () => {
    const many: LojaCatalogCollection[] = [
      {
        id: "aparencias",
        name: "Aparências",
        available: true,
        looks: Array.from({ length: 85 }, (_, index): LojaCatalogLook => ({
          id: `look-tema-${index}`,
          title: `Tema ${index}`,
          items: ["tema-noite"],
          priceLabel: "18",
          owned: true,
        })),
      },
      ...lookCollections,
    ];
    await render({ collections: many });
    await openSection(storeTexts.looks);

    expect(host.querySelectorAll(".loja-look")).toHaveLength(12);
    expect(host.textContent).toContain("Mostrando 12 de 86");
    await click(buttonIn(host, "Mostrar mais"));
    expect(host.querySelectorAll(".loja-look")).toHaveLength(24);

    await choose(select(storeTexts.looksFilterLabel), "saci");
    expect(host.querySelectorAll(".loja-look")).toHaveLength(1);
    expect(host.querySelector(".loja-look")!.textContent).toContain("Saci-pererê");
  });

  it("o look que já é meu veste no primeiro clique e sai no segundo", async () => {
    const mine = (equipped: boolean): LojaCatalogCollection[] => [
      {
        id: "saci",
        name: "Dia do Saci",
        available: true,
        looks: [
          {
            id: "look-saci",
            title: "Saci-pererê",
            items: ["tema-noite", "moldura-redemoinho", "emblema-abobora"],
            priceLabel: "30",
            owned: true,
            equipped,
          },
        ] as LojaCatalogLook[],
      },
    ];

    // Fora do perfil: o card veste, sem comprar nada.
    await render({ collections: mine(false) });
    const stage = host.querySelector<HTMLButtonElement>(".loja-look__stage")!;
    expect(stage.getAttribute("aria-pressed")).toBe("false");
    expect(stage.getAttribute("aria-label")).toBe(texts.cosmetics.equipLook("Saci-pererê"));
    await click(stage);
    expect(actions.onEquipLook).toHaveBeenCalledWith("look-saci");
    expect(actions.onBuyLook).not.toHaveBeenCalled();
    expect(actions.onUnequipLook).not.toHaveBeenCalled();

    // No perfil: o mesmo clique tira.
    await render({ collections: mine(true) });
    const worn = host.querySelector<HTMLButtonElement>(".loja-look__stage")!;
    expect(worn.getAttribute("aria-pressed")).toBe("true");
    expect(worn.getAttribute("aria-label")).toBe(texts.cosmetics.unequipLook("Saci-pererê"));
    expect(host.querySelector(".loja-look")!.textContent).toContain(productTexts.equipped);
    await click(worn);
    expect(actions.onUnequipLook).toHaveBeenCalledWith("look-saci");
    expect(actions.onEquipLook).toHaveBeenCalledTimes(1);
  });

  it("enquanto o look veste, o card segura o segundo clique", async () => {
    await render({
      collections: [
        {
          id: "saci",
          name: "Dia do Saci",
          available: true,
          looks: [
            {
              id: "look-saci",
              title: "Saci-pererê",
              items: ["tema-noite", "moldura-redemoinho", "emblema-abobora"],
              priceLabel: "30",
              owned: true,
              equipped: false,
            },
          ] as LojaCatalogLook[],
        },
      ],
      lookPending: "look-saci",
    });
    const stage = host.querySelector<HTMLButtonElement>(".loja-look__stage")!;
    expect(stage.disabled).toBe(true);
    await click(stage);
    expect(actions.onEquipLook).not.toHaveBeenCalled();
  });

  it("o look com peça faltando continua só provando, sem comprar pelo clique", async () => {
    await render({ collections: lookCollections });
    const stage = host.querySelector<HTMLButtonElement>(".loja-look__stage")!;
    expect(stage.getAttribute("aria-label")).toBe(
      texts.cosmetics.equipLook("Saci-pererê").replace("meu ", ""),
    );
    await click(stage);
    expect(actions.onEquipLook).not.toHaveBeenCalled();
    expect(actions.onUnequipLook).not.toHaveBeenCalled();
    expect(actions.onBuyLook).not.toHaveBeenCalled();
    expect(host.textContent).toContain(storeTexts.tryOn.tryingLook("Saci-pererê"));

    // Clicar de novo tira a prova: nada fica preso no perfil.
    await click(stage);
    expect(host.textContent).toContain(storeTexts.tryOn.notTrying);
  });

  it("o look à venda compra pela confirmação do card", async () => {
    await render({ collections: lookCollections, balanceMf: 100_000 });
    const lookCard = host.querySelector<HTMLElement>(".loja-look")!;
    await click(buttonIn(lookCard, productTexts.buy));

    const confirmation = dialog()!;
    expect(confirmation.textContent).toContain("Saci-pererê");
    expect(confirmation.textContent).toContain(number("30"));
    await click(buttonIn(confirmation, purchaseTexts.confirm));
    expect(actions.onBuyLook).toHaveBeenCalledWith("look-saci");
    expect(actions.onBuy).not.toHaveBeenCalled();
  });

  it("as seções Coleções levam aos itens e aos looks da coleção", async () => {
    await render({ collections: lookCollections });
    await openSection(storeTexts.colecoes);

    expect(host.textContent).toContain(storeTexts.collectionsTitle);
    expect(host.textContent).toContain("Dia do Saci");
    expect(host.textContent).not.toContain("Halloween");
    const cards = [...host.querySelectorAll<HTMLElement>("li")].filter((element) =>
      element.textContent?.includes("Dia do Saci"),
    );
    await click(buttonIn(cards.at(-1)!, storeTexts.collectionViewLooks));

    expect(section(storeTexts.looks).getAttribute("aria-pressed")).toBe("true");
    expect(host.querySelectorAll(".loja-look")).toHaveLength(1);
  });

  it("Novidades ordena pelo lançamento real e esconde o que não está à venda", async () => {
    await render({ collections: lookCollections });
    await openSection(storeTexts.novidades);

    expect(names()).toEqual(["Cerrado", "Noite de Natal", "Redemoinho", "Âmbar"]);
    expect(host.textContent).not.toContain("Abóbora");
  });

  it("a prévia mostra a capa em HTML de quem compra", async () => {
    await render({ bannerHtml: { html: "<div>minha capa</div>", allowSoundCloudPlayer: false } });

    expect(frameSpies.props).toHaveLength(1);
    expect(frameSpies.props[0]).toMatchObject({
      html: "<div>minha capa</div>",
      allowSoundCloudPlayer: false,
      innerPadding: false,
      autoHeight: false,
    });
  });

  it("sem capa em HTML, a prévia não monta faixa nenhuma", () => {
    expect(frameSpies.props).toHaveLength(0);
  });
});
