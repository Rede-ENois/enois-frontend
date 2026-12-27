import type { LojaCatalogCollection } from "@/types/components/wallet/loja-catalog-collection";
import type { LojaCatalogItem } from "@/types/components/wallet/loja-catalog-item";
import { describe, expect, it } from "vitest";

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
} from "./store-catalog";

function item(overrides: Partial<LojaCatalogItem> = {}): LojaCatalogItem {
  return {
    id: "moldura-ambar",
    kind: "FRAME",
    collection: null,
    name: "Âmbar",
    description: "Clássica, o ano inteiro",
    priceLabel: "20 faíscas",
    priceMf: 20_000,
    releaseOrder: 1,
    available: true,
    purchasable: true,
    ...overrides,
  };
}

const catalog: LojaCatalogItem[] = [
  item(),
  item({
    id: "moldura-redemoinho",
    collection: "saci",
    name: "Redemoinho",
    description: "Do Dia do Saci",
    priceMf: 30_000,
    releaseOrder: 2,
  }),
  item({
    id: "emblema-abobora",
    kind: "BADGE",
    collection: "halloween",
    name: "Abóbora",
    description: "Brasa do Halloween",
    priceMf: 15_000,
    releaseOrder: 3,
    available: false,
  }),
  item({
    id: "tema-noite",
    kind: "CARD_THEME",
    collection: "natal",
    name: "Noite de Natal",
    description: "Verde e dourado",
    priceMf: 40_000,
    releaseOrder: 4,
    owned: true,
  }),
  item({
    id: "jardim-cerrado",
    kind: "GARDEN",
    name: "Cerrado",
    description: "Ipê do quintal",
    priceMf: 10_000,
    releaseOrder: 5,
  }),
];

const collections: LojaCatalogCollection[] = [
  { id: "saci", name: "Dia do Saci", available: true, looks: [] },
  { id: "halloween", name: "Halloween", available: false, looks: [] },
  { id: "natal", name: "Natal", available: true, looks: [] },
];

const catalogOnSale = onSale(catalog);

const filters = {
  query: "",
  kind: "ALL" as const,
  collection: ALL_COLLECTION,
  sort: "relevance" as const,
};

describe("itemStatus", () => {
  it("distingue equipado, adquirido, disponível, indisponível e prêmio", () => {
    expect(itemStatus(item({ owned: true, equipped: true }))).toBe("equipped");
    expect(itemStatus(item({ owned: true }))).toBe("owned");
    expect(itemStatus(item())).toBe("available");
    expect(itemStatus(item({ available: false }))).toBe("unavailable");
    expect(itemStatus(item({ purchasable: false }))).toBe("reward");
  });

  it("indisponível ou prêmio não viram compra mesmo com available e purchasable", () => {
    expect(itemStatus(item({ purchasable: false, available: false }))).toBe("reward");
    expect(itemStatus(item({ owned: true, purchasable: false }))).toBe("owned");
  });
});

describe("onSale", () => {
  it("mantém o que está à venda e o que já é seu, e esconde o resto", () => {
    expect(onSale(catalog).map((entry) => entry.id)).toEqual([
      "moldura-ambar",
      "moldura-redemoinho",
      "tema-noite",
      "jardim-cerrado",
    ]);
    expect(
      onSale([...catalog, item({ id: "emblema-abobora", owned: true, available: false })]).some(
        (entry) => entry.id === "emblema-abobora",
      ),
    ).toBe(true);
  });
});

describe("coleções", () => {
  it("só as coleções da temporada entram nas opções", () => {
    expect(availableCollections(collections).map((collection) => collection.id)).toEqual([
      "saci",
      "natal",
    ]);
  });

  it("Clássicos só existe quando há item sem coleção", () => {
    expect(collectionOptions(collections, catalog)).toEqual([
      { id: "saci", name: "Dia do Saci" },
      { id: "natal", name: "Natal" },
      { id: CLASSICS_COLLECTION, name: "Clássicos" },
    ]);
    expect(
      collectionOptions(
        collections,
        catalog.filter((entry) => entry.collection !== null),
      ).map((option) => option.id),
    ).toEqual(["saci", "natal"]);
  });

  it("resolve o nome da coleção e cai em Clássicos para item avulso", () => {
    expect(collectionName(collections, null)).toBe("Clássicos");
    expect(collectionName(collections, "natal")).toBe("Natal");
    expect(collectionName(collections, "desconhecida")).toBe("");
  });
});

describe("filterItems", () => {
  it("sem filtro nenhum devolve o catálogo na ordem original", () => {
    expect(filterItems(catalogOnSale, collections, filters).map((entry) => entry.id)).toEqual([
      "moldura-ambar",
      "moldura-redemoinho",
      "tema-noite",
      "jardim-cerrado",
    ]);
  });

  it("filtra por categoria", () => {
    expect(
      filterItems(catalogOnSale, collections, { ...filters, kind: "FRAME" }).map(
        (entry) => entry.id,
      ),
    ).toEqual(["moldura-ambar", "moldura-redemoinho"]);
  });

  it("filtra por coleção e por Clássicos", () => {
    expect(
      filterItems(catalogOnSale, collections, { ...filters, collection: "saci" }).map(
        (entry) => entry.id,
      ),
    ).toEqual(["moldura-redemoinho"]);
    expect(
      filterItems(catalogOnSale, collections, { ...filters, collection: CLASSICS_COLLECTION }).map(
        (entry) => entry.id,
      ),
    ).toEqual(["moldura-ambar", "jardim-cerrado"]);
  });

  it("a busca olha nome, descrição e nome da coleção, sem diferenciar maiúsculas", () => {
    expect(
      filterItems(catalogOnSale, collections, { ...filters, query: "REDEMOINHO" }).map(
        (entry) => entry.id,
      ),
    ).toEqual(["moldura-redemoinho"]);
    expect(
      filterItems(catalogOnSale, collections, { ...filters, query: "ipê" }).map(
        (entry) => entry.id,
      ),
    ).toEqual(["jardim-cerrado"]);
    expect(
      filterItems(catalogOnSale, collections, { ...filters, query: "dia do saci" }).map(
        (entry) => entry.id,
      ),
    ).toEqual(["moldura-redemoinho"]);
  });

  it("combina busca, categoria e coleção", () => {
    expect(
      filterItems(catalogOnSale, collections, {
        ...filters,
        query: "saci",
        kind: "FRAME",
        collection: "saci",
      }).map((entry) => entry.id),
    ).toEqual(["moldura-redemoinho"]);
    expect(
      filterItems(catalogOnSale, collections, {
        ...filters,
        query: "saci",
        kind: "BADGE",
      }),
    ).toEqual([]);
  });

  it("busca não acha o que está fora da loja", () => {
    expect(filterItems(catalogOnSale, collections, { ...filters, query: "abóbora" })).toEqual([]);
  });

  it("ordena por nome, preço e novidade sem mutar a lista original", () => {
    const list = [...catalogOnSale];
    expect(sortItems(list, "name").map((entry) => entry.name)).toEqual([
      "Âmbar",
      "Cerrado",
      "Noite de Natal",
      "Redemoinho",
    ]);
    expect(sortItems(list, "price-asc").map((entry) => entry.priceMf)).toEqual([
      10_000, 20_000, 30_000, 40_000,
    ]);
    expect(sortItems(list, "price-desc").map((entry) => entry.priceMf)).toEqual([
      40_000, 30_000, 20_000, 10_000,
    ]);
    expect(sortItems(list, "newest").map((entry) => entry.releaseOrder)).toEqual([5, 4, 2, 1]);
    expect(list.map((entry) => entry.id)).toEqual(catalogOnSale.map((entry) => entry.id));
  });

  it("item sem preço ou sem data real conta como zero na ordenação", () => {
    const withoutPrice = [
      item({ id: "sem-preco", priceMf: undefined, releaseOrder: undefined }),
      item({ id: "com-preco", priceMf: 5_000, releaseOrder: 2 }),
    ];
    expect(sortItems(withoutPrice, "price-desc").map((entry) => entry.id)).toEqual([
      "com-preco",
      "sem-preco",
    ]);
    expect(sortItems(withoutPrice, "newest").map((entry) => entry.id)).toEqual([
      "com-preco",
      "sem-preco",
    ]);
  });

  it("aplica a ordenação escolhida junto dos filtros", () => {
    expect(
      filterItems(catalogOnSale, collections, {
        ...filters,
        kind: "FRAME",
        sort: "price-desc",
      }).map((entry) => entry.id),
    ).toEqual(["moldura-redemoinho", "moldura-ambar"]);
  });
});

describe("countItemsByKind", () => {
  it("conta cada tipo e o total, incluindo zeros", () => {
    expect(countItemsByKind(catalogOnSale)).toMatchObject({
      ALL: 4,
      FRAME: 2,
      BADGE: 0,
      CARD_THEME: 1,
      GARDEN: 1,
      BANNER: 0,
    });
  });
});

describe("hasPreviewArt e itemPriceMf", () => {
  it("tema só tem arte quando o id é um tema conhecido", () => {
    expect(hasPreviewArt(item({ kind: "CARD_THEME", id: "tema-natal" }))).toBe(true);
    expect(hasPreviewArt(item({ kind: "CARD_THEME", id: "tema-que-nao-existe" }))).toBe(false);
    expect(hasPreviewArt(item({ kind: "FRAME" }))).toBe(true);
  });

  it("lê o preço em milésimos só quando é número", () => {
    expect(itemPriceMf(item({ priceMf: 20_000 }))).toBe(20_000);
    expect(itemPriceMf(item({ priceMf: undefined }))).toBeUndefined();
  });
});

describe("lookGroups e lookCostSummary", () => {
  const baseItemsById = new Map(catalog.map((entry) => [entry.id, entry]));
  const itemsById = new Map(
    [...catalog, item({ id: "emblema-abobora", kind: "BADGE", owned: true })].map((entry) => [
      entry.id,
      entry,
    ]),
  );
  const look = {
    id: "look-saci",
    title: "Saci-pererê",
    items: ["tema-noite", "moldura-redemoinho", "moldura-desconhecida"],
  };

  it("agrupa as peças por tipo, na ordem do catálogo, ignorando ids sem item", () => {
    expect(lookGroups(look, itemsById).map((group) => [group.kind, group.items.length])).toEqual([
      ["CARD_THEME", 1],
      ["FRAME", 1],
    ]);
  });

  it("só calcula economia quando todas as peças têm preço real", () => {
    const complete = {
      ...look,
      items: ["tema-noite", "moldura-redemoinho", "emblema-abobora"],
      priceLabel: "30 faíscas",
      priceMf: 30_000,
    };
    // Peças que faltam: Redemoinho (30) + Abóbora (15) = 45; look por 30 → economia de 15.
    expect(lookCostSummary(complete, baseItemsById)).toEqual({
      pieces: 3,
      owned: 1,
      missing: 2,
      priceMf: 30_000,
      missingCostMf: 45_000,
      economyMf: 15_000,
    });
  });

  it("sem preço em alguma peça não inventa custo nem economia", () => {
    expect(lookCostSummary({ ...look, priceMf: 30_000 }, baseItemsById)).toMatchObject({
      pieces: 2,
      owned: 1,
      missing: 2,
      missingCostMf: undefined,
      economyMf: undefined,
    });
  });

  it("não mostra economia quando o look não é mais barato que as peças", () => {
    const pricey = {
      ...look,
      items: ["tema-noite", "moldura-redemoinho"],
      priceMf: 40_000,
    };
    expect(lookCostSummary(pricey, baseItemsById).economyMf).toBeUndefined();
  });

  it("look que já é meu não tem peça faltando nem economia", () => {
    const mine = {
      ...look,
      items: ["tema-noite", "moldura-redemoinho"],
      priceMf: 30_000,
      owned: true,
    };
    expect(lookCostSummary(mine, baseItemsById)).toMatchObject({
      owned: 2,
      missing: 0,
      economyMf: undefined,
    });
  });
});
