import type { PortfolioShowcaseSummary } from "@/types/application/portfolio/portfolio-showcase-summary";
import { describe, expect, it } from "vitest";

import { filterVitrines, normalizeTerm, vitrineMatches } from "./vitrine-search";

const showcase = (extra: Partial<PortfolioShowcaseSummary> = {}): PortfolioShowcaseSummary => ({
  username: "bia",
  name: "Bia Nunes",
  avatarUrl: null,
  version: 1,
  publishedAt: "2026-11-21T12:00:00Z",
  title: "Ilustração e cerâmica",
  ...extra,
});

describe("busca de vitrines", () => {
  it("ignora acentos e caixa", () => {
    expect(normalizeTerm("  Cerâmica ")).toBe("ceramica");
    expect(vitrineMatches(showcase(), "CERAMICA")).toBe(true);
  });

  it("acha pelo nome de quem publicou e pelo username", () => {
    expect(vitrineMatches(showcase(), "nunes")).toBe(true);
    expect(vitrineMatches(showcase(), "bia")).toBe(true);
    expect(vitrineMatches(showcase(), "caio")).toBe(false);
  });

  it("o título chega como texto do servidor, com entidades: a busca fala a mesma língua do card", () => {
    expect(vitrineMatches(showcase({ title: "Arte &amp; Ofício" }), "arte & oficio")).toBe(true);
  });

  it("termo vazio devolve todo mundo, na ordem do servidor", () => {
    const lista = [showcase(), showcase({ username: "caio", name: "Caio", title: null })];
    expect(filterVitrines(lista, "   ")).toEqual(lista);
    expect(filterVitrines(lista, "caio")).toEqual([lista[1]]);
  });
});
