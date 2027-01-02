import { beforeEach, describe, expect, it, vi } from "vitest";

import { experienciasApi } from "./experiencias";

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("../api-client", () => ({ api: mocks }));

describe("experienciasApi", () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.post.mockReset();
  });

  it("busca regras, abre rodada, envia o resultado e consulta o ranking", async () => {
    mocks.get.mockResolvedValue({ games: [] });
    mocks.post.mockResolvedValue({ status: "GRANTED", lostMf: 0, bestScore: 600, rank: 1 });
    await experienciasApi.rules();
    await experienciasApi.startRun("eco");
    await experienciasApi.submitResult({
      game: "eco",
      score: 600,
      durationMs: 30000,
      mistakes: 2,
      runId: "eco-run-0001",
    });
    await experienciasApi.ranking("na_mosca");
    await experienciasApi.profile();
    await experienciasApi.achievements();
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/regras");
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/ranking?game=na_mosca");
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/perfil");
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/conquistas");
    expect(mocks.post).toHaveBeenNthCalledWith(1, "/experiencias/rodada", { game: "eco" });
    expect(mocks.post).toHaveBeenNthCalledWith(2, "/experiencias/resultado", {
      game: "eco",
      score: 600,
      durationMs: 30000,
      mistakes: 2,
      runId: "eco-run-0001",
    });
  });

  it("abre rodada e consulta ranking do Desvia", async () => {
    mocks.get.mockResolvedValue({ game: "desvia", entries: [] });
    mocks.post.mockResolvedValue({ runId: "desvia-run-0001" });
    await experienciasApi.ranking("desvia");
    await experienciasApi.startRun("desvia");
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/ranking?game=desvia");
    expect(mocks.post).toHaveBeenCalledWith("/experiencias/rodada", { game: "desvia" });
  });

  it("abre rodada e envia resultado do Pares com erros", async () => {
    mocks.post.mockResolvedValue({ runId: "pares-run-0001" });
    await experienciasApi.startRun("pares");
    await experienciasApi.submitResult({
      game: "pares",
      score: 220,
      durationMs: 12000,
      mistakes: 3,
      runId: "pares-run-0001",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(1, "/experiencias/rodada", { game: "pares" });
    expect(mocks.post).toHaveBeenNthCalledWith(2, "/experiencias/resultado", {
      game: "pares",
      score: 220,
      durationMs: 12000,
      mistakes: 3,
      runId: "pares-run-0001",
    });
  });

  it("consulta e move a Taverna Idle com a versão esperada", async () => {
    mocks.get.mockResolvedValue({ game: "taverna", version: 3 });
    mocks.post.mockResolvedValue({ game: "taverna", version: 4 });
    await experienciasApi.taverna.state();
    await experienciasApi.taverna.improve(3, "mesas");
    await experienciasApi.taverna.hire(3, "cozinheira");
    await experienciasApi.taverna.claim(3, "moedas");
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/taverna");
    expect(mocks.post).toHaveBeenNthCalledWith(1, "/experiencias/taverna/melhorar", {
      expectedVersion: 3,
      melhoriaId: "mesas",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(2, "/experiencias/taverna/contratar", {
      expectedVersion: 3,
      funcionarioId: "cozinheira",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(3, "/experiencias/taverna/resgatar", {
      expectedVersion: 3,
      objetivoId: "moedas",
    });
  });

  it("consulta catálogo, posse e compra da loja cosmética", async () => {
    mocks.get.mockResolvedValue({ items: [], owned: [] });
    mocks.post.mockResolvedValue({ item: { id: "taverna_balcao_carvalho" }, alreadyOwned: false });
    await experienciasApi.loja.catalog();
    await experienciasApi.loja.owned();
    await experienciasApi.loja.buy("taverna_balcao_carvalho");
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/loja/cosmeticos");
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/loja/cosmeticos/minhas");
    expect(mocks.post).toHaveBeenCalledWith(
      "/experiencias/loja/cosmeticos/taverna_balcao_carvalho/comprar",
    );
  });

  it("consulta e move a Mina Infinita com a versão esperada", async () => {
    mocks.get.mockResolvedValue({ game: "mina", version: 1 });
    mocks.post.mockResolvedValue({ game: "mina", version: 2 });
    await experienciasApi.mina.state();
    await experienciasApi.mina.mine(1, 5);
    await experienciasApi.mina.hitBoss(2, 3);
    await experienciasApi.mina.improve(3, "picareta");
    await experienciasApi.mina.dig(4);
    await experienciasApi.mina.claim(5, "profundidade_5");
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/mina");
    expect(mocks.post).toHaveBeenNthCalledWith(1, "/experiencias/mina/minerar", {
      expectedVersion: 1,
      cliques: 5,
    });
    expect(mocks.post).toHaveBeenNthCalledWith(2, "/experiencias/mina/golpear", {
      expectedVersion: 2,
      cliques: 3,
    });
    expect(mocks.post).toHaveBeenNthCalledWith(3, "/experiencias/mina/melhorar", {
      expectedVersion: 3,
      melhoriaId: "picareta",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(4, "/experiencias/mina/escavar", {
      expectedVersion: 4,
    });
    expect(mocks.post).toHaveBeenNthCalledWith(5, "/experiencias/mina/resgatar", {
      expectedVersion: 5,
      marcoId: "profundidade_5",
    });
  });

  it("consulta e move a Crônicas de Énóis com a versão esperada", async () => {
    mocks.get.mockResolvedValue({ game: "cronicas", version: 1 });
    mocks.post.mockResolvedValue({ game: "cronicas", version: 2 });
    await experienciasApi.cronicas.state();
    await experienciasApi.cronicas.start(1, "guerreiro");
    await experienciasApi.cronicas.spendAttribute(2, "forca");
    await experienciasApi.cronicas.startExpedition(3, "clareira", 20, true);
    await experienciasApi.cronicas.action(4, "atacar");
    await experienciasApi.cronicas.action(5, "item", "pocao_pequena");
    await experienciasApi.cronicas.rest(6);
    await experienciasApi.cronicas.equip(7, "espada_curta");
    await experienciasApi.cronicas.unequip(8, "arma");
    await experienciasApi.cronicas.buy(9, "pocao_pequena");
    await experienciasApi.cronicas.craft(10, "receita_cota_malha");
    await experienciasApi.cronicas.claimMission(11, "principal_guardiao");
    await experienciasApi.cronicas.claimAchievement(12, "conquista_guardiao");
    await experienciasApi.cronicas.claimDaily(13);
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/cronicas");
    expect(mocks.post).toHaveBeenNthCalledWith(1, "/experiencias/cronicas/iniciar", {
      expectedVersion: 1,
      classe: "guerreiro",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(2, "/experiencias/cronicas/atributo", {
      expectedVersion: 2,
      atributo: "forca",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(3, "/experiencias/cronicas/expedicao/iniciar", {
      expectedVersion: 3,
      zona: "clareira",
      apostaOuro: 20,
      confirmarRisco: true,
    });
    expect(mocks.post).toHaveBeenNthCalledWith(4, "/experiencias/cronicas/acao", {
      expectedVersion: 4,
      acao: "atacar",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(5, "/experiencias/cronicas/acao", {
      expectedVersion: 5,
      acao: "item",
      itemId: "pocao_pequena",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(6, "/experiencias/cronicas/descansar", {
      expectedVersion: 6,
    });
    expect(mocks.post).toHaveBeenNthCalledWith(7, "/experiencias/cronicas/equipar", {
      expectedVersion: 7,
      itemId: "espada_curta",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(8, "/experiencias/cronicas/desequipar", {
      expectedVersion: 8,
      slot: "arma",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(9, "/experiencias/cronicas/loja/comprar", {
      expectedVersion: 9,
      itemId: "pocao_pequena",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(10, "/experiencias/cronicas/forjar", {
      expectedVersion: 10,
      receitaId: "receita_cota_malha",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(11, "/experiencias/cronicas/missao/resgatar", {
      expectedVersion: 11,
      missaoId: "principal_guardiao",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(12, "/experiencias/cronicas/conquista/resgatar", {
      expectedVersion: 12,
      conquistaId: "conquista_guardiao",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(13, "/experiencias/cronicas/diaria/resgatar", {
      expectedVersion: 13,
    });
  });

  it("consulta e move a Última Fortaleza com partida, torres, ondas e ranking", async () => {
    mocks.get.mockResolvedValue({ game: "fortaleza", version: 1 });
    mocks.post.mockResolvedValue({ game: "fortaleza", version: 2 });
    await experienciasApi.fortaleza.state();
    await experienciasApi.fortaleza.start(1, "vau_do_rio", "normal");
    await experienciasApi.fortaleza.startChallenge(2, 1, true);
    await experienciasApi.fortaleza.startWave(3);
    await experienciasApi.fortaleza.buildTower(4, "arqueira", 1, 2);
    await experienciasApi.fortaleza.upgradeTower(5, 1);
    await experienciasApi.fortaleza.specializeTower(6, 1, "arqueira_precisa");
    await experienciasApi.fortaleza.sellTower(7, 1);
    await experienciasApi.fortaleza.abandon(8);
    await experienciasApi.fortaleza.claimAchievement(9, "conquista_onda_10");
    await experienciasApi.fortaleza.claimChallenge(10);
    await experienciasApi.fortaleza.ranking("vau_do_rio", "dificil");
    expect(mocks.get).toHaveBeenNthCalledWith(1, "/experiencias/fortaleza");
    expect(mocks.get).toHaveBeenNthCalledWith(
      2,
      "/experiencias/fortaleza/ranking?mapa=vau_do_rio&dificuldade=dificil",
    );
    expect(mocks.post).toHaveBeenNthCalledWith(1, "/experiencias/fortaleza/partida", {
      expectedVersion: 1,
      mapa: "vau_do_rio",
      dificuldade: "normal",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(2, "/experiencias/fortaleza/desafio/iniciar", {
      expectedVersion: 2,
      entradaFaiscas: 1,
      confirmarEntrada: true,
    });
    expect(mocks.post).toHaveBeenNthCalledWith(3, "/experiencias/fortaleza/onda/iniciar", {
      expectedVersion: 3,
    });
    expect(mocks.post).toHaveBeenNthCalledWith(4, "/experiencias/fortaleza/torre", {
      expectedVersion: 4,
      tipo: "arqueira",
      x: 1,
      y: 2,
    });
    expect(mocks.post).toHaveBeenNthCalledWith(5, "/experiencias/fortaleza/torre/melhorar", {
      expectedVersion: 5,
      torreId: 1,
    });
    expect(mocks.post).toHaveBeenNthCalledWith(6, "/experiencias/fortaleza/torre/especializar", {
      expectedVersion: 6,
      torreId: 1,
      especializacao: "arqueira_precisa",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(7, "/experiencias/fortaleza/torre/vender", {
      expectedVersion: 7,
      torreId: 1,
    });
    expect(mocks.post).toHaveBeenNthCalledWith(8, "/experiencias/fortaleza/abandonar", {
      expectedVersion: 8,
    });
    expect(mocks.post).toHaveBeenNthCalledWith(9, "/experiencias/fortaleza/conquista/resgatar", {
      expectedVersion: 9,
      conquistaId: "conquista_onda_10",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(10, "/experiencias/fortaleza/desafio/resgatar", {
      expectedVersion: 10,
    });
  });

  it("abre rodada e envia resultado do Gatos com fugas", async () => {
    mocks.post.mockResolvedValue({ runId: "gatos-run-0001" });
    await experienciasApi.startRun("gatos");
    await experienciasApi.submitResult({
      game: "gatos",
      score: 640,
      durationMs: 42000,
      mistakes: 2,
      runId: "gatos-run-0001",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(1, "/experiencias/rodada", { game: "gatos" });
    expect(mocks.post).toHaveBeenNthCalledWith(2, "/experiencias/resultado", {
      game: "gatos",
      score: 640,
      durationMs: 42000,
      mistakes: 2,
      runId: "gatos-run-0001",
    });
  });
});
