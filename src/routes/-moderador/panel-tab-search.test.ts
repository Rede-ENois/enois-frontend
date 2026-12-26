import { describe, expect, it } from "vitest";

import { panelTabFromSearch, parsePanelTab } from "./panel-tab-search";

/**
 * A aba do painel na URL: `?tab=identityRelease` volta para a mesma seção depois de atualizar,
 * e um valor desconhecido ou de admin (para quem não é admin) não quebra a resolução.
 */
describe("painel de moderador: aba na URL", () => {
  it("aceita uma aba conhecida", () => {
    expect(parsePanelTab("reports")).toEqual({ tab: "reports" });
    expect(parsePanelTab("identityRelease")).toEqual({ tab: "identityRelease" });
  });

  it("ignora valor ausente, não-string ou desconhecido", () => {
    expect(parsePanelTab(undefined)).toEqual({});
    expect(parsePanelTab(42)).toEqual({});
    expect(parsePanelTab("nao-existe")).toEqual({});
  });

  it("sem aba na URL cai em denúncias", () => {
    expect(panelTabFromSearch({}, false)).toBe("reports");
    expect(panelTabFromSearch({}, true)).toBe("reports");
  });

  it("aba de admin para quem não é admin volta para denúncias", () => {
    expect(panelTabFromSearch({ tab: "disputes" }, false)).toBe("reports");
    expect(panelTabFromSearch({ tab: "disputes" }, true)).toBe("disputes");
    expect(panelTabFromSearch({ tab: "identityRelease" }, false)).toBe("reports");
    expect(panelTabFromSearch({ tab: "identityRelease" }, true)).toBe("identityRelease");
  });
});
