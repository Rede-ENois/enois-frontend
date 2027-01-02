import { type Page, expect, test } from "@playwright/test";
import type {
  CronicasState,
  FortalezaRankingEntry,
  FortalezaState,
  FortalezaTorre,
  MinaState,
  TavernaState,
} from "@rede-enois/design-system/domain";

const RULES = {
  games: [
    {
      id: "na_mosca",
      goal: 1000,
      rewardMf: 5000,
      minDurationMs: 3000,
      maxScore: 50000,
      lossPerMistakeMf: 0,
    },
    {
      id: "eco",
      goal: 600,
      rewardMf: 5000,
      minDurationMs: 2000,
      maxScore: 10000,
      lossPerMistakeMf: 2000,
    },
    {
      id: "empilha",
      goal: 800,
      rewardMf: 5000,
      minDurationMs: 1000,
      maxScore: 20000,
      lossPerMistakeMf: 1000,
    },
    {
      id: "ritmo",
      goal: 800,
      rewardMf: 5000,
      minDurationMs: 3000,
      maxScore: 10000,
      lossPerMistakeMf: 1000,
    },
    {
      id: "anzol",
      goal: 800,
      rewardMf: 5000,
      minDurationMs: 2000,
      maxScore: 10000,
      lossPerMistakeMf: 1000,
    },
    {
      id: "desvia",
      goal: 800,
      rewardMf: 5000,
      minDurationMs: 2000,
      maxScore: 10000,
      lossPerMistakeMf: 1000,
    },
    {
      id: "pares",
      goal: 600,
      rewardMf: 5000,
      minDurationMs: 1000,
      maxScore: 5000,
      lossPerMistakeMf: 1000,
    },
    {
      id: "gatos",
      goal: 600,
      rewardMf: 5000,
      minDurationMs: 3000,
      maxScore: 10000,
      lossPerMistakeMf: 1000,
    },
    {
      id: "labirinto",
      goal: 800,
      rewardMf: 5000,
      minDurationMs: 2000,
      maxScore: 10000,
      lossPerMistakeMf: 1000,
    },
    {
      id: "circuito",
      goal: 800,
      rewardMf: 5000,
      minDurationMs: 2000,
      maxScore: 10000,
      lossPerMistakeMf: 1000,
    },
    {
      id: "cesta",
      goal: 800,
      rewardMf: 5000,
      minDurationMs: 2000,
      maxScore: 10000,
      lossPerMistakeMf: 1000,
    },
    {
      id: "pula",
      goal: 800,
      rewardMf: 5000,
      minDurationMs: 2000,
      maxScore: 10000,
      lossPerMistakeMf: 1000,
    },
    {
      id: "balanca",
      goal: 800,
      rewardMf: 5000,
      minDurationMs: 2000,
      maxScore: 10000,
      lossPerMistakeMf: 1000,
    },
    {
      id: "traco",
      goal: 800,
      rewardMf: 5000,
      minDurationMs: 2000,
      maxScore: 10000,
      lossPerMistakeMf: 1000,
    },
    {
      id: "quebra_cabeca",
      goal: 800,
      rewardMf: 5000,
      minDurationMs: 2000,
      maxScore: 10000,
      lossPerMistakeMf: 1000,
    },
  ],
};

async function mockApi(
  page: Page,
  submissions: Array<{
    game: string;
    score: number;
    durationMs: number;
    mistakes?: number;
    runId?: string;
  }>,
  options: { gatosGranted?: boolean; gatosCompetitive?: boolean } = {},
) {
  let rodadaSeq = 0;
  await page.route("**/api/experiencias/rodada", async (route) => {
    rodadaSeq += 1;
    const body = route.request().postDataJSON() as { game: string };
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        runId: `00000000-0000-4000-8000-${String(rodadaSeq).padStart(12, "0")}`,
        game: body.game,
        seed: 12345,
        startedAt: Date.now(),
      }),
    });
  });
  await page.route(/\/api\/experiencias\/ranking/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        game: "na_mosca",
        entries: [
          { position: 1, username: "ana", name: "Ana Lima", score: 1500 },
          { position: 2, username: "bia", name: "Bia Souza", score: 1200 },
        ],
      }),
    }),
  );
  await page.route("**/api/experiencias/perfil", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        streakDays: 4,
        longestStreak: 9,
        playedToday: true,
        games: [
          { id: "na_mosca", bestScore: 1200, rank: 2 },
          { id: "eco", bestScore: 600, rank: 1 },
          { id: "empilha", bestScore: 800, rank: 1 },
          { id: "ritmo", bestScore: 800, rank: 1 },
          { id: "anzol", bestScore: 900, rank: 2 },
          { id: "desvia", bestScore: 700, rank: 3 },
          { id: "pares", bestScore: 620, rank: 2 },
          { id: "gatos", bestScore: 640, rank: 2 },
          { id: "labirinto", bestScore: 760, rank: 2 },
          { id: "circuito", bestScore: 780, rank: 2 },
          { id: "cesta", bestScore: 760, rank: 2 },
          { id: "pula", bestScore: 780, rank: 2 },
          { id: "balanca", bestScore: 760, rank: 2 },
          { id: "traco", bestScore: 780, rank: 2 },
          { id: "quebra_cabeca", bestScore: 760, rank: 2 },
        ],
      }),
    }),
  );
  await page.route("**/api/experiencias/regras", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(RULES) }),
  );
  await page.route("**/api/experiencias/resultado", async (route) => {
    const body = route.request().postDataJSON() as {
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    };
    submissions.push(body);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        game: body.game,
        score: body.score,
        goal: 600,
        rewardMf: 5000,
        status:
          (body.game === "pares" || body.game === "gatos") &&
          body.score < 600 &&
          !(body.game === "gatos" && options.gatosGranted)
            ? "BELOW_GOAL"
            : "GRANTED",
        lostMf:
          options.gatosCompetitive && body.game === "gatos" && (body.mistakes ?? 0) > 0
            ? 0
            : body.game === "empilha" ||
                body.game === "ritmo" ||
                body.game === "anzol" ||
                body.game === "desvia" ||
                body.game === "pares" ||
                body.game === "gatos" ||
                body.game === "labirinto" ||
                body.game === "circuito" ||
                body.game === "cesta" ||
                body.game === "pula" ||
                body.game === "balanca" ||
                body.game === "traco" ||
                body.game === "quebra_cabeca"
              ? (body.mistakes ?? 0) * 1000
              : (body.mistakes ?? 0) * 2000,
        lossWaived: Boolean(
          options.gatosCompetitive && body.game === "gatos" && (body.mistakes ?? 0) > 0,
        ),
        recordBonusMf: options.gatosCompetitive && body.game === "gatos" ? 10000 : 0,
        bestScore: body.score,
        rank: 1,
      }),
    });
  });
}

async function observeSequence(page: Page, expected: number): Promise<number[]> {
  const seen = await page.evaluate(async (length) => {
    const pads = Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="eco-pad-"]'));
    const sequence: number[] = [];
    let last: number | null = null;
    const deadline = Date.now() + 12_000;
    while (sequence.length < length && Date.now() < deadline) {
      const active = pads.find((pad) => pad.getAttribute("data-active") === "true");
      const current = active ? Number(active.getAttribute("data-pad")) : null;
      if (current !== null && current !== last) {
        sequence.push(current);
        last = current;
      }
      if (current === null) last = null;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return sequence;
  }, expected);
  expect(seen).toHaveLength(expected);
  return seen;
}

const board = (page: Page) => page.locator('[data-testid="eco-board"]');
const ecoScore = async (page: Page) =>
  Number((await page.locator('[data-testid="eco-score"]').textContent()) ?? "0");

test.describe("Eco — memória com perda de faíscas em navegador real", () => {
  test("mostra a sequência, completa o nível, erra três vezes e mostra recompensa e perda", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-eco-smoke.html");
    await expect(page.getByRole("heading", { name: "Eco", exact: true })).toBeVisible();
    const ficha = page.locator('[data-testid="experiencias-ficha"]');
    await expect(ficha).toContainText("Sobre o jogo");
    await expect(ficha).toContainText("Créditos e licenças");
    await expect(ficha).toContainText("Autoria própria");
    await expect(ficha).toContainText("Prêmio: 5 faíscas · meta 600");
    await expect(ficha).toContainText("Risco: 2 faíscas por erro");
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.getByText("2 faíscas").first()).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");
    await expect(page.locator('[data-testid="eco-lives"]')).toHaveAttribute("data-lives", "3");

    await page.locator('[data-testid="eco-start"]').click();
    await expect(board(page)).toHaveAttribute("data-phase", "show");
    const sequence = await observeSequence(page, 3);
    await expect(board(page)).toHaveAttribute("data-phase", "input");

    for (const pad of sequence) {
      await page.locator(`[data-testid="eco-pad-${pad}"]`).click();
    }
    await expect.poll(() => ecoScore(page)).toBe(100);
    await expect(board(page)).toHaveAttribute("data-phase", "show");

    const wrongPad = (sequence[0]! + 1) % 4;
    for (let error = 0; error < 3; error += 1) {
      await expect(board(page)).toHaveAttribute("data-phase", "input", { timeout: 10_000 });
      await page.locator(`[data-testid="eco-pad-${wrongPad}"]`).click();
      await expect(page.locator('[data-testid="eco-lives"]')).toHaveAttribute(
        "data-lives",
        String(2 - error),
      );
    }

    await expect(page.locator('[data-testid="eco-finish"]')).toBeVisible();
    await expect(page.locator('[data-testid="eco-final-score"]')).toHaveText("100");
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "eco", score: 100, mistakes: 3 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2000);
    expect(submissions[0]!.runId).toMatch(/^[0-9a-f-]{8,}$/);

    const reward = page.locator('[data-testid="eco-reward"]');
    await expect(reward).toHaveAttribute("data-reward-status", "granted");
    await expect(reward).toContainText("Você ganhou 5 faíscas!");
    await expect(page.locator('[data-testid="eco-loss"]')).toHaveAttribute(
      "data-loss-status",
      "charged",
    );
    await expect(page.locator('[data-testid="eco-loss"]')).toContainText("Perdeu 6 faíscas");

    await page.locator('[data-testid="eco-again"]').click();
    await expect(board(page)).toHaveAttribute("data-phase", "show");
    expect(await ecoScore(page)).toBe(0);
    await expect(page.locator('[data-testid="eco-lives"]')).toHaveAttribute("data-lives", "3");
    expect(errors).toEqual([]);
  });

  test("cabe na tela de celular e completa a primeira sequência", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-eco-smoke.html");
    await expect(page.getByRole("heading", { name: "Eco", exact: true })).toBeVisible();
    await page.locator('[data-testid="eco-start"]').click();
    const box = await board(page).boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(280);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);

    const sequence = await observeSequence(page, 3);
    await expect(board(page)).toHaveAttribute("data-phase", "input");
    for (const pad of sequence) {
      await page.locator(`[data-testid="eco-pad-${pad}"]`).click();
    }
    await expect.poll(() => ecoScore(page)).toBe(100);
  });
});

test.describe("Hub de Experiências — navegador real", () => {
  test("mostra cartões com recordes e navega para o jogo", async ({ page }) => {
    await page.setViewportSize({ width: 1180, height: 920 });
    await page.route("**/experiencias/eco", (route) =>
      route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<!doctype html><html><body><h1>destino eco</h1></body></html>",
      }),
    );
    await page.route("**/api/experiencias/conquistas", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          unlocked: 1,
          total: 2,
          items: [
            { code: "PRIMEIRA_PARTIDA", unlocked: true, achievedAt: 1767300000000 },
            { code: "PRIMEIRA_META", unlocked: false, achievedAt: null },
          ],
        }),
      }),
    );
    await page.route("**/api/carteira", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          balance: 12345,
          escala: 1000,
          cotacaoBrlCents: 10,
          cotacaoBrlMicros: 100,
          chave: "smoke",
          entries: [],
        }),
      }),
    );
    await page.route("**/api/experiencias/regras", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          games: [
            {
              id: "eco",
              goal: 600,
              rewardMf: 5000,
              minDurationMs: 2000,
              maxScore: 10000,
              lossPerMistakeMf: 2000,
            },
            {
              id: "na_mosca",
              goal: 1000,
              rewardMf: 5000,
              minDurationMs: 3000,
              maxScore: 50000,
              lossPerMistakeMf: 0,
            },
          ],
        }),
      }),
    );
    await page.goto("/e2e/fixture/experiencias-hub-smoke.html");
    await expect(page.getByRole("heading", { name: "Minigames", exact: true })).toBeVisible();
    await expect(page.getByText("Comece por aqui")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Últimas partidas" })).toBeVisible();
    const saldo = page.locator('[data-testid="experiencias-balance"]');
    await expect(saldo).toHaveAttribute("href", "/carteira");
    await expect(saldo).toContainText("Saldo");
    await expect(saldo).toContainText("12 faíscas 345 fagulhas");
    await expect(saldo).toContainText("Abrir carteira");
    await expect(page.getByRole("heading", { name: "Conquistas" })).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-achievements-progress"]')).toHaveText(
      "1 de 2",
    );
    const conquistaPrimeira = page.locator(
      '[data-testid="experiencias-achievement-PRIMEIRA_PARTIDA"]',
    );
    await expect(conquistaPrimeira).toHaveAttribute("data-unlocked", "true");
    await expect(conquistaPrimeira).toContainText("Primeira partida");
    await expect(conquistaPrimeira).toContainText("Conquistada");
    const conquistaMeta = page.locator('[data-testid="experiencias-achievement-PRIMEIRA_META"]');
    await expect(conquistaMeta).toHaveAttribute("data-unlocked", "false");
    await expect(conquistaMeta).toContainText("Bloqueada");
    const historicoEco = page.locator('[data-testid="experiencias-history-eco:1767300000000"]');
    await expect(historicoEco).toHaveAttribute("href", "/experiencias/eco");
    await expect(historicoEco).toContainText("Eco");
    await expect(historicoEco).toContainText("300 pontos");
    const palavras = page.locator('[data-testid="experiencias-highlight-palavras"]');
    const edraw = page.locator('[data-testid="experiencias-highlight-edraw"]');
    await expect(palavras).toHaveAttribute("href", "/palavras");
    await expect(palavras).toContainText("Palavras");
    await expect(palavras).toContainText("Jogar Palavras");
    await expect(edraw).toHaveAttribute("href", "/edraw");
    await expect(edraw).toContainText("Édraw");
    await expect(edraw).toContainText("Abrir Édraw");
    const mosca = page.locator('[data-testid="experiencias-card-na_mosca"]');
    const eco = page.locator('[data-testid="experiencias-card-eco"]');
    const anzol = page.locator('[data-testid="experiencias-card-anzol"]');
    const desvia = page.locator('[data-testid="experiencias-card-desvia"]');
    const pares = page.locator('[data-testid="experiencias-card-pares"]');
    const gatos = page.locator('[data-testid="experiencias-card-gatos"]');
    await expect(mosca).toHaveAttribute("href", "/experiencias/na_mosca");
    await expect(eco).toHaveAttribute("href", "/experiencias/eco");
    await expect(anzol).toHaveAttribute("href", "/experiencias/anzol");
    await expect(desvia).toHaveAttribute("href", "/experiencias/desvia");
    await expect(mosca).toContainText("Recorde: 1250");
    await expect(mosca).toContainText("Prêmio: 5 faíscas · meta 1000");
    await expect(mosca).toContainText("Sem risco de faíscas");
    await expect(eco).toContainText("Recorde: 300");
    await expect(eco).toContainText("Prêmio: 5 faíscas · meta 600");
    await expect(eco).toContainText("Risco: 2 faíscas por erro");
    await expect(eco).toContainText("2 faíscas");
    await expect(anzol).toContainText("1 faísca");
    await expect(desvia).toContainText("Recorde: 500");
    await expect(desvia).toContainText("1 faísca");
    await expect(pares).toHaveAttribute("href", "/experiencias/pares");
    await expect(pares).toContainText("Recorde: 620");
    await expect(pares).toContainText("1 faísca");
    await expect(gatos).toHaveAttribute("href", "/experiencias/gatos");
    await expect(gatos).toContainText("Recorde: 640");
    await expect(gatos).toContainText("1 faísca");
    const labirinto = page.locator('[data-testid="experiencias-card-labirinto"]');
    await expect(labirinto).toHaveAttribute("href", "/experiencias/labirinto");
    await expect(labirinto).toContainText("Labirinto");
    await expect(labirinto).toContainText("Recorde: 740");
    await expect(labirinto).toContainText("1 faísca");
    const circuitoCard = page.locator('[data-testid="experiencias-card-circuito"]');
    await expect(circuitoCard).toHaveAttribute("href", "/experiencias/circuito");
    await expect(circuitoCard).toContainText("Circuito");
    await expect(circuitoCard).toContainText("Recorde: 700");
    await expect(circuitoCard).toContainText("1 faísca");
    const cestaCard = page.locator('[data-testid="experiencias-card-cesta"]');
    await expect(cestaCard).toHaveAttribute("href", "/experiencias/cesta");
    await expect(cestaCard).toContainText("Cesta");
    await expect(cestaCard).toContainText("Recorde: 620");
    await expect(cestaCard).toContainText("1 faísca");
    const pulaCard = page.locator('[data-testid="experiencias-card-pula"]');
    await expect(pulaCard).toHaveAttribute("href", "/experiencias/pula");
    await expect(pulaCard).toContainText("Pula");
    await expect(pulaCard).toContainText("Recorde: 650");
    await expect(pulaCard).toContainText("1 faísca");
    const balancaCard = page.locator('[data-testid="experiencias-card-balanca"]');
    await expect(balancaCard).toHaveAttribute("href", "/experiencias/balanca");
    await expect(balancaCard).toContainText("Balança");
    await expect(balancaCard).toContainText("Recorde: 610");
    await expect(balancaCard).toContainText("1 faísca");
    const tracoCard = page.locator('[data-testid="experiencias-card-traco"]');
    await expect(tracoCard).toHaveAttribute("href", "/experiencias/traco");
    await expect(tracoCard).toContainText("Traço");
    await expect(tracoCard).toContainText("Recorde: 600");
    await expect(tracoCard).toContainText("1 faísca");
    const quebraCard = page.locator('[data-testid="experiencias-card-quebra_cabeca"]');
    await expect(quebraCard).toHaveAttribute("href", "/experiencias/quebra_cabeca");
    await expect(quebraCard).toContainText("Quebra-cabeça");
    await expect(quebraCard).toContainText("Recorde: 680");
    await expect(quebraCard).toContainText("1 faísca");
    const tavernaCard = page.locator('[data-testid="experiencias-card-taverna"]');
    await expect(tavernaCard).toHaveAttribute("href", "/experiencias/taverna");
    await expect(tavernaCard).toContainText("Taverna Idle");
    await expect(tavernaCard).toContainText("Gerenciamento");
    await expect(tavernaCard).toContainText("Objetivos diários · até 5 faíscas/dia");
    await expect(tavernaCard).toContainText("Sem risco de faíscas");
    const minaCard = page.locator('[data-testid="experiencias-card-mina"]');
    await expect(minaCard).toHaveAttribute("href", "/experiencias/mina");
    await expect(minaCard).toContainText("Mina Infinita");
    await expect(minaCard).toContainText("Clicker");
    await expect(minaCard).toContainText("Marcos de profundidade · até 10 faíscas");
    await expect(minaCard).toContainText("Sem risco de faíscas");
    const cronicasCard = page.locator('[data-testid="experiencias-card-cronicas"]');
    await expect(cronicasCard).toHaveAttribute("href", "/experiencias/cronicas");
    await expect(cronicasCard).toContainText("Crônicas de Énóis");
    await expect(cronicasCard).toContainText("RPG");
    await expect(cronicasCard).toContainText("Conquistas e caçada diária · até 10 faíscas/dia");
    await expect(cronicasCard).toContainText("Sem risco de faíscas");
    const fortalezaCard = page.locator('[data-testid="experiencias-card-fortaleza"]');
    await expect(fortalezaCard).toHaveAttribute("href", "/experiencias/fortaleza");
    await expect(fortalezaCard).toContainText("Última Fortaleza");
    await expect(fortalezaCard).toContainText("Estratégia");
    await expect(fortalezaCard).toContainText("Conquistas e desafio diário · até 9 faíscas/dia");
    await expect(fortalezaCard).toContainText("Risco opcional: 1 faísca no desafio diário");
    await expect(page.locator('[data-testid="experiencias-filters"]')).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-filter-all"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.getByRole("button", { name: "Raciocínio", exact: true }).click();
    await expect(page.locator('[data-testid="experiencias-card-quebra_cabeca"]')).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-card-na_mosca"]')).toHaveCount(0);
    await page.locator('[data-testid="experiencias-filter-all"]').click();
    await expect(page.locator('[data-testid="experiencias-card-na_mosca"]')).toBeVisible();
    const favoriteTraco = page.locator('[data-testid="experiencias-favorite-traco"]');
    await expect(favoriteTraco).toHaveAttribute("aria-pressed", "false");
    await expect(favoriteTraco).toHaveAttribute("aria-label", "Favoritar Traço");
    await favoriteTraco.click();
    await expect(favoriteTraco).toHaveAttribute("aria-pressed", "true");
    await expect(favoriteTraco).toHaveAttribute("aria-label", "Remover Traço dos favoritos");
    await expect(page).toHaveURL(/\/e2e\/fixture\/experiencias-hub-smoke\.html$/);
    await page.locator('[data-testid="experiencias-filter-favorites"]').click();
    await expect(page.locator('[data-testid="experiencias-card-traco"]')).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-card-na_mosca"]')).toHaveCount(0);
    await page.locator('[data-testid="experiencias-filter-all"]').click();
    await expect(page.locator('[data-testid="experiencias-card-na_mosca"]')).toBeVisible();
    await eco.click();
    await expect(page).toHaveURL(/\/experiencias\/eco$/);
    await expect(page.getByRole("heading", { name: "destino eco" })).toBeVisible();
  });
});

test.describe("Empilha — torre de timing em navegador real", () => {
  test("empilha, perde vidas ao cair fora, encerra com recompensa e perda", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-empilha-smoke.html");
    await expect(page.getByRole("heading", { name: "Empilha", exact: true })).toBeVisible();
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");

    await page.locator('[data-testid="empilha-start"]').click();
    const board = page.locator('[data-testid="empilha-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    const score = page.locator('[data-testid="empilha-score"]');
    const lives = page.locator('[data-testid="empilha-lives"]');
    await expect(lives).toHaveAttribute("data-lives", "3");

    // Primeiro bloco: solta perto da borda para a torre afinar e ficar fácil errar.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const check = () => {
            const moving = document.querySelector(
              '[data-testid="empilha-moving"]',
            ) as HTMLElement | null;
            const x = Number.parseFloat(moving?.style.getPropertyValue("--empilha-x") ?? "50");
            if (x <= 26 || x >= 74) {
              document
                .querySelector('[data-testid="empilha-board"]')!
                .dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
              resolve();
              return;
            }
            requestAnimationFrame(check);
          };
          check();
        }),
    );
    await expect.poll(async () => Number(await score.textContent())).toBeGreaterThan(0);
    expect(await board.getAttribute("data-status")).toBe("playing");

    const dropFar = () =>
      page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            const check = () => {
              const placed = document.querySelectorAll('[data-testid="empilha-block"]');
              const last = placed[placed.length - 1] as HTMLElement | undefined;
              const moving = document.querySelector(
                '[data-testid="empilha-moving"]',
              ) as HTMLElement | null;
              if (last && moving) {
                const tx = Number.parseFloat(last.style.getPropertyValue("--empilha-x"));
                const tw = Number.parseFloat(last.style.getPropertyValue("--empilha-w"));
                const mx = Number.parseFloat(moving.style.getPropertyValue("--empilha-x"));
                if (Math.abs(mx - tx) > tw + 5) {
                  document
                    .querySelector('[data-testid="empilha-board"]')!
                    .dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
                  resolve();
                  return;
                }
              }
              requestAnimationFrame(check);
            };
            check();
          }),
      );

    await dropFar();
    await expect(lives).toHaveAttribute("data-lives", "2");
    await dropFar();
    await expect(lives).toHaveAttribute("data-lives", "1");
    await page.waitForTimeout(1_100);
    await dropFar();

    await expect(page.locator('[data-testid="empilha-finish"]')).toBeVisible();
    const finalScore = Number(
      await page.locator('[data-testid="empilha-final-score"]').textContent(),
    );
    expect(finalScore).toBeGreaterThan(0);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "empilha", score: finalScore, mistakes: 3 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(1000);
    await expect(page.locator('[data-testid="empilha-reward"]')).toHaveAttribute(
      "data-reward-status",
      "granted",
    );
    await expect(page.locator('[data-testid="empilha-reward"]')).toContainText(
      "Você ganhou 5 faíscas!",
    );
    await expect(page.locator('[data-testid="empilha-loss"]')).toHaveAttribute(
      "data-loss-status",
      "charged",
    );
    await expect(page.locator('[data-testid="empilha-loss"]')).toContainText("Perdeu 3 faíscas");

    await page.locator('[data-testid="empilha-again"]').click();
    await expect(board).toHaveAttribute("data-status", "playing");
    expect(await score.textContent()).toBe("0");
    await expect(lives).toHaveAttribute("data-lives", "3");
    expect(errors).toEqual([]);
  });

  test("cabe na tela de celular e pontua no toque", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-empilha-smoke.html");
    await expect(page.getByRole("heading", { name: "Empilha", exact: true })).toBeVisible();
    await page.locator('[data-testid="empilha-start"]').click();
    const board = page.locator('[data-testid="empilha-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    const box = await board.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(280);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    await board.click();
    await expect
      .poll(async () => Number(await page.locator('[data-testid="empilha-score"]').textContent()))
      .toBeGreaterThan(0);
    await page.locator('[data-testid="empilha-finish-button"]').click();
    await expect(page.locator('[data-testid="empilha-finish"]')).toBeVisible();
  });
});

async function hookAnzolInWindow(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const deadline = Date.now() + 12_000;
        const check = () => {
          const board = document.querySelector<HTMLElement>('[data-testid="anzol-board"]');
          const entity = document.querySelector<HTMLElement>('[data-testid="anzol-entity"]');
          if (board && entity) {
            const x = Number.parseFloat(entity.style.getPropertyValue("--anzol-x"));
            const rect = board.getBoundingClientRect();
            if (
              Number.isFinite(x) &&
              rect.width > 0 &&
              Math.abs(x / 100 - 0.5) * rect.width <= 30
            ) {
              board.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
              resolve();
              return;
            }
          }
          if (Date.now() > deadline) {
            reject(new Error("O peixe não cruzou o anzol a tempo."));
            return;
          }
          requestAnimationFrame(check);
        };
        check();
      }),
  );
}

async function missAnzolThreeTimes(page: Page): Promise<void> {
  await page.evaluate(() => {
    const board = document.querySelector<HTMLElement>('[data-testid="anzol-board"]');
    if (!board) throw new Error("Arena do Anzol ausente.");
    for (let index = 0; index < 3; index += 1) {
      board.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    }
  });
}

test.describe("Anzol — fisgar no tempo certo em navegador real", () => {
  test("fisga um peixe, erra três vezes e mostra recompensa, perda e reinício", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-anzol-smoke.html");
    await expect(page.getByRole("heading", { name: "Anzol", exact: true })).toBeVisible();
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.getByText("1 faísca", { exact: false }).first()).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");
    const perfil = page.locator('[data-testid="experiencias-perfil"]');
    await expect(perfil).toContainText("4 dias seguidos");
    await expect(perfil).toContainText("Hoje já conta");
    await expect(perfil).toContainText("Anzol: 900 pts · 2º no ranking");

    const sound = page.locator('[data-testid="anzol-sound"]');
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");

    await page.locator('[data-testid="anzol-start"]').click();
    const board = page.locator('[data-testid="anzol-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    const score = page.locator('[data-testid="anzol-score"]');
    const lives = page.locator('[data-testid="anzol-lives"]');
    await expect(lives).toHaveAttribute("data-lives", "3");

    await hookAnzolInWindow(page);
    await expect.poll(async () => Number(await score.textContent())).toBeGreaterThanOrEqual(90);
    expect(await board.getAttribute("data-status")).toBe("playing");
    expect(await board.getAttribute("data-misses")).toBe("0");

    await missAnzolThreeTimes(page);
    await expect(page.locator('[data-testid="anzol-finish"]')).toBeVisible();
    const finalScore = Number(
      await page.locator('[data-testid="anzol-final-score"]').textContent(),
    );
    expect(finalScore).toBeGreaterThanOrEqual(90);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "anzol", score: finalScore, mistakes: 3 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2000);
    expect(submissions[0]!.runId).toMatch(/^[0-9a-f-]{8,}$/);
    await expect(page.locator('[data-testid="anzol-reward"]')).toHaveAttribute(
      "data-reward-status",
      "granted",
    );
    await expect(page.locator('[data-testid="anzol-reward"]')).toContainText(
      "Você ganhou 5 faíscas!",
    );
    await expect(page.locator('[data-testid="anzol-loss"]')).toHaveAttribute(
      "data-loss-status",
      "charged",
    );
    await expect(page.locator('[data-testid="anzol-loss"]')).toContainText("Perdeu 3 faíscas");

    await page.locator('[data-testid="anzol-again"]').click();
    await expect(board).toHaveAttribute("data-status", "playing");
    expect(await score.textContent()).toBe("0");
    await expect(lives).toHaveAttribute("data-lives", "3");
    expect(errors).toEqual([]);
  });

  test("cabe na tela de celular e fisga no toque", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-anzol-smoke.html");
    await expect(page.getByRole("heading", { name: "Anzol", exact: true })).toBeVisible();
    await page.locator('[data-testid="anzol-start"]').click();
    const board = page.locator('[data-testid="anzol-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    const box = await board.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(280);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    await hookAnzolInWindow(page);
    await expect
      .poll(async () => Number(await page.locator('[data-testid="anzol-score"]').textContent()))
      .toBeGreaterThanOrEqual(90);
    await page.locator('[data-testid="anzol-finish-button"]').click();
    await expect(page.locator('[data-testid="anzol-finish"]')).toBeVisible();
  });
});

test.describe("Ritmo — faixas na batida em navegador real", () => {
  test("acerta uma nota, erra três e mostra recompensa por partida e perda ao cofre", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-ritmo-smoke.html");
    await expect(page.getByRole("heading", { name: "Ritmo", exact: true })).toBeVisible();
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");

    await page.locator('[data-testid="ritmo-start"]').click();
    const board = page.locator('[data-testid="ritmo-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    const score = page.locator('[data-testid="ritmo-score"]');
    const lives = page.locator('[data-testid="ritmo-lives"]');
    await expect(lives).toHaveAttribute("data-lives", "3");

    const lane = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const check = () => {
            const notes = Array.from(
              document.querySelectorAll<HTMLElement>('[data-testid="ritmo-note"]'),
            );
            const target = notes.find((note) => {
              const y = Number.parseFloat(note.style.getPropertyValue("--ritmo-y"));
              return y >= 80 && y <= 84;
            });
            if (target) {
              const laneIndex = Number(target.getAttribute("data-lane"));
              const key = ["d", "f", "j", "k"][laneIndex] ?? "d";
              window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
              resolve(laneIndex);
              return;
            }
            requestAnimationFrame(check);
          };
          check();
        }),
    );
    expect(lane).toBeGreaterThanOrEqual(0);
    await expect.poll(async () => Number(await score.textContent())).toBeGreaterThanOrEqual(100);

    // Sem apertar mais nada, as próximas notas passam e três erros encerram (perda de 3 faíscas).
    await expect(page.locator('[data-testid="ritmo-finish"]')).toBeVisible({ timeout: 10_000 });
    const finalScore = Number(
      await page.locator('[data-testid="ritmo-final-score"]').textContent(),
    );
    expect(finalScore).toBeGreaterThanOrEqual(100);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "ritmo", score: finalScore, mistakes: 3 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(3000);
    expect(submissions[0]!.runId).toMatch(/^[0-9a-f-]{8,}$/);
    await expect(page.locator('[data-testid="ritmo-reward"]')).toHaveAttribute(
      "data-reward-status",
      "granted",
    );
    await expect(page.locator('[data-testid="ritmo-reward"]')).toContainText(
      "Você ganhou 5 faíscas!",
    );
    await expect(page.locator('[data-testid="ritmo-loss"]')).toHaveAttribute(
      "data-loss-status",
      "charged",
    );
    await expect(page.locator('[data-testid="ritmo-loss"]')).toContainText("Perdeu 3 faíscas");

    await page.locator('[data-testid="ritmo-again"]').click();
    await expect(board).toHaveAttribute("data-status", "playing");
    expect(await score.textContent()).toBe("0");
    await expect(lives).toHaveAttribute("data-lives", "3");
    expect(errors).toEqual([]);
  });

  test("cabe na tela de celular e pontua ao tocar na faixa", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-ritmo-smoke.html");
    await expect(page.getByRole("heading", { name: "Ritmo", exact: true })).toBeVisible();
    await page.locator('[data-testid="ritmo-start"]').click();
    const board = page.locator('[data-testid="ritmo-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    const box = await board.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(280);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const check = () => {
            const notes = Array.from(
              document.querySelectorAll<HTMLElement>('[data-testid="ritmo-note"]'),
            );
            const target = notes.find((note) => {
              const y = Number.parseFloat(note.style.getPropertyValue("--ritmo-y"));
              return y >= 79 && y <= 85;
            });
            const boardEl = document.querySelector(
              '[data-testid="ritmo-board"]',
            ) as HTMLElement | null;
            if (target && boardEl) {
              const lane = Number(target.getAttribute("data-lane"));
              const rect = boardEl.getBoundingClientRect();
              boardEl.dispatchEvent(
                new MouseEvent("pointerdown", {
                  bubbles: true,
                  clientX: rect.left + ((lane + 0.5) * rect.width) / 4,
                  clientY: rect.top + rect.height * 0.7,
                }),
              );
              resolve();
              return;
            }
            requestAnimationFrame(check);
          };
          check();
        }),
    );
    await expect
      .poll(async () => Number(await page.locator('[data-testid="ritmo-score"]').textContent()))
      .toBeGreaterThanOrEqual(100);
    await page.locator('[data-testid="ritmo-finish-button"]').click();
    await expect(page.locator('[data-testid="ritmo-finish"]')).toBeVisible();
  });
});

async function collectFirstStar(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const deadline = Date.now() + 10_000;
        const check = () => {
          const board = document.querySelector<HTMLElement>('[data-testid="desvia-board"]');
          if (board && Number(board.dataset.stars ?? "0") >= 1) {
            resolve();
            return;
          }
          const star = document.querySelector<HTMLElement>('[data-testid="desvia-star"]');
          if (board && star) {
            const x = Number.parseFloat(star.style.getPropertyValue("--desvia-x") || "50");
            const rect = board.getBoundingClientRect();
            board.dispatchEvent(
              new MouseEvent("pointermove", {
                bubbles: true,
                clientX: rect.left + (x / 100) * rect.width,
                clientY: rect.top + rect.height * 0.84,
              }),
            );
          }
          if (Date.now() > deadline) {
            reject(new Error("A estrela não foi coletada a tempo."));
            return;
          }
          requestAnimationFrame(check);
        };
        check();
      }),
  );
}

async function crashUntil(page: Page, mistakes: number): Promise<void> {
  await page.evaluate(
    (targetMistakes) =>
      new Promise<void>((resolve, reject) => {
        const deadline = Date.now() + 18_000;
        const check = () => {
          const board = document.querySelector<HTMLElement>('[data-testid="desvia-board"]');
          if (!board) {
            reject(new Error("Arena do Desvia ausente."));
            return;
          }
          const current = Number(board.dataset.mistakes ?? "0");
          if (current >= targetMistakes || board.dataset.status === "finished") {
            resolve();
            return;
          }
          const target = Array.from(
            document.querySelectorAll<HTMLElement>('[data-testid="desvia-meteor"]'),
          )
            .map((element) => ({
              element,
              y: Number.parseFloat(element.style.getPropertyValue("--desvia-y") || "0"),
            }))
            .filter((item) => item.y < 84)
            .sort((left, right) => right.y - left.y)[0];
          if (target) {
            const x = Number.parseFloat(
              target.element.style.getPropertyValue("--desvia-x") || "50",
            );
            const rect = board.getBoundingClientRect();
            board.dispatchEvent(
              new MouseEvent("pointermove", {
                bubbles: true,
                clientX: rect.left + (x / 100) * rect.width,
                clientY: rect.top + rect.height * 0.84,
              }),
            );
          }
          if (Date.now() > deadline) {
            reject(new Error("O Desvia não registrou as batidas a tempo."));
            return;
          }
          requestAnimationFrame(check);
        };
        check();
      }),
    mistakes,
  );
}

test.describe("Desvia — desviar de meteoros em navegador real", () => {
  test("pega estrela, bate três vezes e mostra recompensa, perda e reinício", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-desvia-smoke.html");
    await expect(page.getByRole("heading", { name: "Desvia", exact: true })).toBeVisible();
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.getByText("1 faísca", { exact: false }).first()).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");
    const perfil = page.locator('[data-testid="experiencias-perfil"]');
    await expect(perfil).toContainText("4 dias seguidos");
    await expect(perfil).toContainText("Hoje já conta");
    await expect(perfil).toContainText("Desvia: 700 pts · 3º no ranking");

    const sound = page.locator('[data-testid="desvia-sound"]');
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");

    await page.locator('[data-testid="desvia-start"]').click();
    const board = page.locator('[data-testid="desvia-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    const score = page.locator('[data-testid="desvia-score"]');
    const lives = page.locator('[data-testid="desvia-lives"]');
    await expect(lives).toHaveAttribute("data-lives", "3");

    const beforeKey = Number(await board.getAttribute("data-ship-x"));
    await page.keyboard.down("ArrowRight");
    await page.waitForTimeout(160);
    await page.keyboard.up("ArrowRight");
    await expect
      .poll(async () => Number(await board.getAttribute("data-ship-x")))
      .toBeGreaterThan(beforeKey);

    const box = await board.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width * 0.2, box!.y + box!.height * 0.5);
    await expect
      .poll(async () => Number(await board.getAttribute("data-ship-x")))
      .toBeLessThan(0.32);

    await collectFirstStar(page);
    await expect(board).toHaveAttribute("data-stars", "1");
    await expect.poll(async () => Number(await score.textContent())).toBeGreaterThanOrEqual(60);

    await crashUntil(page, 3);
    await expect(page.locator('[data-testid="desvia-finish"]')).toBeVisible();
    await expect(board).toHaveAttribute("data-status", "finished");
    await expect(board).toHaveAttribute("data-finish-reason", "mistakes");
    const finalScore = Number(
      await page.locator('[data-testid="desvia-final-score"]').textContent(),
    );
    expect(finalScore).toBeGreaterThanOrEqual(60);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "desvia", score: finalScore, mistakes: 3 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2000);
    expect(submissions[0]!.runId).toMatch(/^[0-9a-f-]{8,}$/);

    const reward = page.locator('[data-testid="desvia-reward"]');
    await expect(reward).toHaveAttribute("data-reward-status", "granted");
    await expect(reward).toContainText("Você ganhou 5 faíscas!");
    await expect(page.locator('[data-testid="desvia-loss"]')).toHaveAttribute(
      "data-loss-status",
      "charged",
    );
    await expect(page.locator('[data-testid="desvia-loss"]')).toContainText("Perdeu 3 faíscas");

    await page.locator('[data-testid="desvia-again"]').click();
    await expect(board).toHaveAttribute("data-status", "playing");
    expect(await score.textContent()).toBe("0");
    await expect(lives).toHaveAttribute("data-lives", "3");
    expect(errors).toEqual([]);
  });

  test("cabe na tela de celular e pontua movendo o dedo", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-desvia-smoke.html");
    await expect(page.getByRole("heading", { name: "Desvia", exact: true })).toBeVisible();
    await page.locator('[data-testid="desvia-start"]').click();
    const board = page.locator('[data-testid="desvia-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    const box = await board.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(280);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    const before = Number(await board.getAttribute("data-ship-x"));
    await page.mouse.move(box!.x + box!.width * 0.72, box!.y + box!.height * 0.5);
    await expect
      .poll(async () => Number(await board.getAttribute("data-ship-x")))
      .toBeGreaterThan(before);
    await expect
      .poll(async () => Number(await page.locator('[data-testid="desvia-score"]').textContent()))
      .toBeGreaterThan(0);
    await page.waitForTimeout(2_100);
    await page.locator('[data-testid="desvia-finish-button"]').click();
    await expect(page.locator('[data-testid="desvia-finish"]')).toBeVisible();
    const finalScore = Number(
      await page.locator('[data-testid="desvia-final-score"]').textContent(),
    );
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "desvia", score: finalScore });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2000);
    await expect(page.locator('[data-testid="desvia-reward"]')).toHaveAttribute(
      "data-reward-status",
      "granted",
    );
  });
});

async function paresSymbols(page: Page): Promise<string[]> {
  return page
    .locator('[data-testid="pares-card"]')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("data-symbol") ?? ""),
    );
}

async function matchParesPair(page: Page, symbol: string) {
  const cards = page.locator('[data-testid="pares-card"]');
  const symbols = await paresSymbols(page);
  const indexes = symbols
    .map((value, index) => (value === symbol ? index : -1))
    .filter((index) => index >= 0);
  expect(indexes).toHaveLength(2);
  await cards.nth(indexes[0]!).click();
  await cards.nth(indexes[1]!).click();
}

test.describe("Pares — memória 4×4 em navegador real", () => {
  test("encontra pares, erra três vezes e mostra recompensa, perda e reinício", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], {
      origin: "http://127.0.0.1:4173",
    });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-pares-smoke.html");
    await expect(page.getByRole("heading", { name: "Pares", exact: true })).toBeVisible();
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.getByText("1 faísca", { exact: false }).first()).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");
    const perfil = page.locator('[data-testid="experiencias-perfil"]');
    await expect(perfil).toContainText("4 dias seguidos");
    await expect(perfil).toContainText("Pares: 620 pts · 2º no ranking");

    const sound = page.locator('[data-testid="pares-sound"]');
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");

    await page.locator('[data-testid="pares-start"]').click();
    const board = page.locator('[data-testid="pares-board"]');
    const cards = page.locator('[data-testid="pares-card"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    await expect(cards).toHaveCount(16);
    const lives = page.locator('[data-testid="pares-lives"]');
    await expect(lives).toHaveAttribute("data-lives", "3");
    const score = page.locator('[data-testid="pares-score"]');

    // Prévia de 5 s: todas as cartas abertas, clique bloqueado e contagem visível.
    await expect(board).toHaveAttribute("data-preview", "true");
    await expect(page.locator('[data-testid="pares-preview"]')).toContainText("Memorize as cartas");
    await expect(cards.first()).toHaveAttribute("data-state", "flipped");
    await expect(cards.first()).toBeDisabled();
    await expect(board).toHaveAttribute("data-preview", "false", { timeout: 7_000 });
    await expect(cards.first()).toHaveAttribute("data-state", "hidden");
    await expect(page.locator('[data-testid="pares-preview"]')).toHaveCount(0);

    const symbols = await paresSymbols(page);
    const distinct = symbols.filter((symbol, index) => symbols.indexOf(symbol) === index);
    expect(distinct).toHaveLength(8);

    await matchParesPair(page, distinct[0]!);
    await expect(score).toHaveText("100");
    await matchParesPair(page, distinct[1]!);
    await expect(score).toHaveText("220");
    await expect(page.locator('[data-testid="pares-combo"]')).toContainText("Combo ×2");

    const mismatch = async (leftSymbol: string, rightSymbol: string) => {
      const current = await paresSymbols(page);
      const left = current.indexOf(leftSymbol);
      const right = current.indexOf(rightSymbol);
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeGreaterThanOrEqual(0);
      await cards.nth(left).click();
      await cards.nth(right).click();
    };
    await mismatch(distinct[2]!, distinct[3]!);
    await expect(lives).toHaveAttribute("data-lives", "2");
    await expect(cards.nth(symbols.indexOf(distinct[3]!))).toHaveAttribute("data-state", "hidden");
    await mismatch(distinct[2]!, distinct[4]!);
    await expect(lives).toHaveAttribute("data-lives", "1");
    await expect(cards.nth(symbols.indexOf(distinct[4]!))).toHaveAttribute("data-state", "hidden");
    await mismatch(distinct[2]!, distinct[5]!);

    await expect(page.locator('[data-testid="pares-finish"]')).toBeVisible();
    await expect(board).toHaveAttribute("data-status", "finished");
    await expect(board).toHaveAttribute("data-mistakes", "3");
    expect(await page.locator('[data-testid="pares-final-score"]').textContent()).toBe("220");
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "pares", score: 220, mistakes: 3 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(1000);
    expect(submissions[0]!.runId).toMatch(/^[0-9a-f-]{8,}$/);

    const reward = page.locator('[data-testid="pares-reward"]');
    await expect(reward).toHaveAttribute("data-reward-status", "below_goal");
    await expect(reward).toContainText("Faltaram 380 pontos para a meta de 600.");
    const loss = page.locator('[data-testid="pares-loss"]');
    await expect(loss).toHaveAttribute("data-loss-status", "charged");
    await expect(loss).toContainText("Perdeu 3 faíscas: voltaram para o cofre.");

    await page.locator('[data-testid="pares-share"]').click();
    await expect(page.locator('[data-testid="pares-share-status"]')).toContainText(
      /Resultado (copiado|compartilhado)!/,
    );

    await page.locator('[data-testid="pares-again"]').click();
    await expect(board).toHaveAttribute("data-status", "playing");
    await expect(board).toHaveAttribute("data-preview", "true");
    await expect(score).toHaveText("0");
    await expect(lives).toHaveAttribute("data-lives", "3");
    await expect(cards).toHaveCount(16);
    expect(errors).toEqual([]);
  });

  test("cabe no celular, completa os oito pares e ganha a faísca", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-pares-smoke.html");
    await expect(page.getByRole("heading", { name: "Pares", exact: true })).toBeVisible();
    await page.locator('[data-testid="pares-start"]').click();
    const board = page.locator('[data-testid="pares-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    await expect(board).toHaveAttribute("data-preview", "true");
    await expect(page.locator('[data-testid="pares-preview"]')).toContainText("Memorize as cartas");
    const box = await board.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(280);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);

    await expect(board).toHaveAttribute("data-preview", "false", { timeout: 7_000 });
    await expect(
      page.locator('[data-testid="pares-cards"], [data-testid="pares-preview"]'),
    ).toHaveCount(0);
    const symbols = await paresSymbols(page);
    const distinct = symbols.filter((symbol, index) => symbols.indexOf(symbol) === index);
    expect(distinct).toHaveLength(8);
    for (const symbol of distinct) {
      await matchParesPair(page, symbol);
    }

    await expect(page.locator('[data-testid="pares-finish"]')).toBeVisible();
    await expect(board).toHaveAttribute("data-status", "finished");
    expect(await page.locator('[data-testid="pares-final-score"]').textContent()).toBe("1560");
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "pares", score: 1560, mistakes: 0 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(1000);

    const reward = page.locator('[data-testid="pares-reward"]');
    await expect(reward).toHaveAttribute("data-reward-status", "granted");
    await expect(reward).toContainText("Você ganhou 5 faíscas!");
    const loss = page.locator('[data-testid="pares-loss"]');
    await expect(loss).toHaveAttribute("data-loss-status", "idle");
    await expect(loss).toContainText("Nenhuma faísca perdida: zero erros.");
    await expect(page.locator('[data-testid="pares-best"]')).toContainText("Recorde: 1560");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);

    await page.locator('[data-testid="pares-again"]').click();
    await expect(board).toHaveAttribute("data-status", "playing");
    await expect(page.locator('[data-testid="pares-score"]')).toHaveText("0");
  });
});

test.describe("Gatos — peças-gato em navegador real", () => {
  test("pontua, solta fala, pausa, erra três fugas e mostra recompensa, perda e reinício", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], {
      origin: "http://127.0.0.1:4173",
    });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-gatos-smoke.html");
    await expect(page.getByRole("heading", { name: "Gatos", exact: true })).toBeVisible();
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.getByText("1 faísca", { exact: false }).first()).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");
    const perfil = page.locator('[data-testid="experiencias-perfil"]');
    await expect(perfil).toContainText("4 dias seguidos");
    await expect(perfil).toContainText("Gatos: 640 pts · 2º no ranking");
    await expect(page.locator('[data-testid="gatos-start-overlay"] svg.gatos-cat')).toHaveCount(7);

    const sound = page.locator('[data-testid="gatos-sound"]');
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");

    await page.locator('[data-testid="gatos-start"]').click();
    const board = page.locator('[data-testid="gatos-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    const lives = page.locator('[data-testid="gatos-lives"]');
    await expect(lives).toHaveAttribute("data-lives", "3");
    await expect(page.locator('[data-testid="gatos-cell"]')).toHaveCount(150);
    await expect(page.locator('[data-testid="gatos-cell"][data-active="true"]')).toHaveCount(4);
    const initialCat = await board.getAttribute("data-active-cat");
    const initialX = Number(await board.getAttribute("data-active-x"));
    const initialName = (await page.locator('[data-testid="gatos-cat-name"]').textContent()) ?? "";
    expect(initialName.length).toBeGreaterThan(1);

    // Espera o mínimo de 3 s da rodada enquanto a gravidade trabalha.
    await page.waitForTimeout(3_100);
    await expect(board).toHaveAttribute("data-active-cat", initialCat ?? "");

    await page.locator('[data-testid="gatos-left"]').click();
    await expect(board).toHaveAttribute("data-active-x", String(initialX - 1));
    await page.locator('[data-testid="gatos-right"]').click();
    await expect(board).toHaveAttribute("data-active-x", String(initialX));
    await page.locator('[data-testid="gatos-rotate"]').click();
    await expect(board).toHaveAttribute("data-active-rotation", "1");

    await expect(board).toHaveAttribute("data-active-mirrored", "false");
    await page.locator('[data-testid="gatos-mirror"]').click();
    await expect(board).toHaveAttribute("data-active-mirrored", "true");
    await page.keyboard.press("m");
    await expect(board).toHaveAttribute("data-active-mirrored", "false");
    await page.locator('[data-testid="gatos-mirror"]').click();
    await expect(board).toHaveAttribute("data-active-mirrored", "true");

    await page.keyboard.press("Space");
    const score = page.locator('[data-testid="gatos-score"]');
    await expect(score).toHaveText("10");
    const bubble = page.locator('[data-testid="gatos-bubble"]');
    await expect(bubble).toBeVisible();
    await expect(bubble).toHaveAttribute("data-kind", "cat");
    await expect(bubble).toHaveAttribute("data-cat", initialCat ?? "");
    await expect(bubble).toContainText(initialName);
    expect(((await bubble.textContent()) ?? "").length).toBeGreaterThan(initialName.length + 2);

    await page.locator('[data-testid="gatos-pause"]').click();
    await expect(page.locator('[data-testid="gatos-pause-overlay"]')).toBeVisible();
    await expect(board).toHaveAttribute("data-paused", "true");
    await page.keyboard.press("Space");
    await expect(score).toHaveText("10");
    await page.locator('[data-testid="gatos-resume"]').click();
    await expect(page.locator('[data-testid="gatos-pause-overlay"]')).toBeHidden();
    await expect(board).toHaveAttribute("data-paused", "false");

    for (let guard = 0; guard < 140; guard += 1) {
      if ((await board.getAttribute("data-status")) !== "playing") break;
      await page.keyboard.press("Space");
    }
    await expect(page.locator('[data-testid="gatos-finish"]')).toBeVisible();
    await expect(board).toHaveAttribute("data-status", "finished");
    await expect(board).toHaveAttribute("data-mistakes", "3");
    const finalScore = Number(
      await page.locator('[data-testid="gatos-final-score"]').textContent(),
    );
    expect(finalScore).toBeGreaterThanOrEqual(10);
    expect(finalScore).toBeLessThan(600);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "gatos", score: finalScore, mistakes: 3 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(3000);
    expect(submissions[0]!.runId).toMatch(/^[0-9a-f-]{8,}$/);

    await expect(page.locator('[data-testid="gatos-finish"]')).toContainText(
      "Três gatos fugiram pelo topo.",
    );
    const reward = page.locator('[data-testid="gatos-reward"]');
    await expect(reward).toHaveAttribute("data-reward-status", "below_goal");
    await expect(reward).toContainText(`Faltaram ${600 - finalScore} pontos para a meta de 600.`);
    const loss = page.locator('[data-testid="gatos-loss"]');
    await expect(loss).toHaveAttribute("data-loss-status", "charged");
    await expect(loss).toContainText("Perdeu 3 faíscas: voltaram para o cofre.");

    await page.locator('[data-testid="gatos-share"]').click();
    await expect(page.locator('[data-testid="gatos-share-status"]')).toContainText(
      /Resultado (copiado|compartilhado)!/,
    );

    await page.locator('[data-testid="gatos-again"]').click();
    await expect(board).toHaveAttribute("data-status", "playing");
    await expect(score).toHaveText("0");
    await expect(lives).toHaveAttribute("data-lives", "3");
    await expect(page.locator('[data-testid="gatos-finish"]')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("cabe no celular, responde aos botões e encerra com recompensa", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions, { gatosGranted: true });
    await page.goto("/e2e/fixture/experiencias-gatos-smoke.html");
    await expect(page.getByRole("heading", { name: "Gatos", exact: true })).toBeVisible();
    await page.locator('[data-testid="gatos-start"]').click();
    const board = page.locator('[data-testid="gatos-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    const box = await board.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThanOrEqual(230);
    const controlsBox = await page.locator('[data-testid="gatos-hard-drop"]').boundingBox();
    expect(controlsBox).not.toBeNull();
    expect(controlsBox!.y + controlsBox!.height).toBeLessThanOrEqual(844);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);

    const initialX = Number(await board.getAttribute("data-active-x"));
    await page.locator('[data-testid="gatos-left"]').click();
    await expect(board).toHaveAttribute("data-active-x", String(initialX - 1));
    await page.locator('[data-testid="gatos-right"]').click();
    await expect(board).toHaveAttribute("data-active-x", String(initialX));
    await page.locator('[data-testid="gatos-rotate"]').click();
    await expect(board).toHaveAttribute("data-active-rotation", "1");
    await expect(board).toHaveAttribute("data-active-mirrored", "false");
    await page.locator('[data-testid="gatos-mirror"]').click();
    await expect(board).toHaveAttribute("data-active-mirrored", "true");
    for (const testId of [
      "gatos-left",
      "gatos-rotate",
      "gatos-mirror",
      "gatos-right",
      "gatos-hard-drop",
    ]) {
      await expect(page.locator(`[data-testid="${testId}"]`)).toBeVisible();
    }
    await page.locator('[data-testid="gatos-hard-drop"]').click();
    const score = page.locator('[data-testid="gatos-score"]');
    await expect(score).toHaveText("10");
    await expect(page.locator('[data-testid="gatos-bubble"]')).toBeVisible();

    await page.waitForTimeout(3_100);
    await page.locator('[data-testid="gatos-hard-drop"]').click();
    await page.locator('[data-testid="gatos-finish-button"]').click();
    await expect(page.locator('[data-testid="gatos-finish"]')).toBeVisible();
    await expect(board).toHaveAttribute("data-status", "finished");
    const finalScore = Number(
      await page.locator('[data-testid="gatos-final-score"]').textContent(),
    );
    expect(finalScore).toBeGreaterThanOrEqual(20);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "gatos", score: finalScore, mistakes: 0 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(3000);
    await expect(page.locator('[data-testid="gatos-finish"]')).toContainText(
      "Você encerrou a partida.",
    );
    const reward = page.locator('[data-testid="gatos-reward"]');
    await expect(reward).toHaveAttribute("data-reward-status", "granted");
    await expect(reward).toContainText("Você ganhou 5 faíscas!");
    const loss = page.locator('[data-testid="gatos-loss"]');
    await expect(loss).toHaveAttribute("data-loss-status", "idle");
    await expect(loss).toContainText("Nenhuma faísca perdida: zero fugas.");
    await expect(page.locator('[data-testid="gatos-best"]')).toContainText(
      `Recorde: ${finalScore}`,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);

    await page.locator('[data-testid="gatos-again"]').click();
    await expect(board).toHaveAttribute("data-status", "playing");
    await expect(score).toHaveText("0");
  });
});

test.describe("Gatos — envio assíncrono do resultado", () => {
  test("não trava a tela final enquanto envia, mostra erro em falha e recupera no retry com o mesmo runId", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions, { gatosGranted: true });

    let releaseFirst: (() => void) | null = null;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let resultCalls = 0;
    let firstRunId = "";
    await page.route("**/api/experiencias/resultado", async (route) => {
      resultCalls += 1;
      if (resultCalls === 1) {
        const body = route.request().postDataJSON() as { runId?: string };
        firstRunId = body.runId ?? "";
        await firstGate;
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ code: "INDISPONIVEL", message: "Resultado indisponível agora." }),
        });
        return;
      }
      await route.fallback();
    });

    await page.goto("/e2e/fixture/experiencias-gatos-smoke.html");
    await expect(page.getByRole("heading", { name: "Gatos", exact: true })).toBeVisible();
    await page.locator('[data-testid="gatos-start"]').click();
    const board = page.locator('[data-testid="gatos-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    await page.waitForTimeout(3_100);
    await page.locator('[data-testid="gatos-finish-button"]').click();

    const finish = page.locator('[data-testid="gatos-finish"]');
    await expect(finish).toBeVisible();
    await expect(board).toHaveAttribute("data-status", "finished");
    const reward = page.locator('[data-testid="gatos-reward"]');
    const loss = page.locator('[data-testid="gatos-loss"]');
    // O envio fica pendente na rede, mas a tela final aparece e os controles seguem livres.
    await expect(reward).toHaveAttribute("data-reward-status", "pending");
    await expect(reward).toContainText("Registrando sua partida…");
    await expect(loss).toHaveAttribute("data-loss-status", "idle");
    await expect(page.locator('[data-testid="gatos-again"]')).toBeEnabled();
    await expect(page.locator('[data-testid="gatos-share"]')).toBeEnabled();
    await expect.poll(() => resultCalls).toBe(1);
    expect(resultCalls).toBe(1);
    expect(firstRunId).toMatch(/^[0-9a-f-]{8,}$/);
    expect(submissions).toHaveLength(0);

    // Libera a resposta 503: o estado vira erro explícito com botão de tentar de novo.
    releaseFirst?.();
    await expect(reward).toHaveAttribute("data-reward-status", "error");
    await expect(reward).toContainText("Não foi possível registrar o resultado agora.");
    await expect(loss).toHaveAttribute("data-loss-status", "error");
    await expect(page.locator('[data-testid="gatos-reward-retry"]')).toBeVisible();

    // Retry reenvia o mesmo runId idempotente e recupera a recompensa.
    await page.locator('[data-testid="gatos-reward-retry"]').click();
    await expect(reward).toHaveAttribute("data-reward-status", "granted");
    await expect(reward).toContainText("Você ganhou 5 faíscas!");
    await expect(loss).toHaveAttribute("data-loss-status", "idle");
    await expect.poll(() => submissions.length).toBe(1);
    expect(resultCalls).toBe(2);
    expect(submissions[0]).toMatchObject({ game: "gatos", runId: firstRunId, mistakes: 0 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(3_000);
    expect(errors).toEqual([]);
  });
});

test.describe("Gatos — competitividade em navegador real", () => {
  test("mostra perda perdoada e bônus de recorde quando o servidor devolve competitividade", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions, { gatosGranted: true, gatosCompetitive: true });
    await page.goto("/e2e/fixture/experiencias-gatos-smoke.html");
    await expect(page.getByRole("heading", { name: "Gatos", exact: true })).toBeVisible();
    await page.locator('[data-testid="gatos-start"]').click();
    const board = page.locator('[data-testid="gatos-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    for (let guard = 0; guard < 140; guard += 1) {
      if ((await board.getAttribute("data-status")) !== "playing") break;
      await page.locator('[data-testid="gatos-hard-drop"]').click();
    }
    await expect(page.locator('[data-testid="gatos-finish"]')).toBeVisible();
    await expect(board).toHaveAttribute("data-mistakes", "3");
    const reward = page.locator('[data-testid="gatos-reward"]');
    await expect(reward).toHaveAttribute("data-reward-status", "granted");
    await expect(reward).toContainText("Você ganhou 5 faíscas!");
    await expect(reward).toContainText("Bônus de recorde: 10 faíscas!");
    const loss = page.locator('[data-testid="gatos-loss"]');
    await expect(loss).toHaveAttribute("data-loss-status", "waived");
    await expect(loss).toContainText(
      "Perda perdoada: você bateu a meta ou o recorde antes de cair.",
    );
    const bonus = page.locator('[data-testid="gatos-record-bonus"]');
    await expect(bonus).toBeVisible();
    await expect(bonus).toContainText("Bônus de recorde: 10 faíscas!");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
  });
});

test.describe("Palavras — tela própria em navegador real", () => {
  test("mostra só o jogo de Palavras, sem Édraw/Labirinto/Blocos, e inicia o desafio", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 390, height: 844 });
    let starts = 0;
    const state = {
      date: "2026-10-30",
      status: "NOT_STARTED",
      guesses: [],
      streak: 0,
    };
    await page.route("**/api/daily-games/words/**", async (route) => {
      const request = route.request();
      const url = request.url();
      if (request.method() === "POST" && url.includes("/today/start")) {
        starts += 1;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ ...state, status: "IN_PROGRESS" }),
        });
        return;
      }
      if (url.includes("/leaderboard")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ items: [] }),
        });
        return;
      }
      if (request.method() === "GET" && url.includes("/today")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state),
        });
        return;
      }
      await route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
    });

    await page.goto("/e2e/fixture/palavras-smoke.html");
    const back = page.locator('[data-testid="minigames-back-link"]');
    await expect(back).toBeVisible();
    await expect(back).toHaveAttribute("href", "/experiencias");
    await expect(back).toContainText("Todas as brincadeiras");
    await expect(page.getByRole("heading", { name: "Palavras", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Começar desafio" })).toBeVisible();
    await expect(page.getByText("Labirinto", { exact: false })).toHaveCount(0);
    await expect(page.getByText("Édraw", { exact: false })).toHaveCount(0);
    await expect(page.getByText("Blocos", { exact: false })).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);

    await page.getByRole("button", { name: "Começar desafio" }).click();
    expect(starts).toBe(1);
    await expect(page.getByRole("button", { name: "Começar desafio" })).toHaveCount(0);
    await expect(page.getByRole("grid", { name: "Grade de palpites" })).toBeVisible();

    // Teclado nativo disponível no mobile sem esconder o teclado virtual.
    const nativeInput = page.locator('[data-testid="daily-word-native-input"]');
    await expect(nativeInput).toBeVisible();
    await expect(page.getByRole("group", { name: "Teclado virtual" })).toBeVisible();
    await nativeInput.focus();
    await nativeInput.fill("TE");
    await expect(page.getByRole("grid", { name: "Grade de palpites" })).toContainText("TE");
    await nativeInput.press("Backspace");
    await expect(page.getByRole("grid", { name: "Grade de palpites" })).toContainText("T");
    await expect(page.getByText("Labirinto", { exact: false })).toHaveCount(0);
    await expect(page.getByText("Édraw", { exact: false })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("Ache Fácil: inicia, digita 7 letras no teclado nativo e mostra as 4 respostas", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 390, height: 844 });
    const date = "2026-10-30";
    const wonMain = {
      date,
      status: "WON",
      guesses: [{ word: "TERMO", marks: ["CORRECT", "CORRECT", "CORRECT", "CORRECT", "CORRECT"] }],
      streak: 1,
      answer: "TERMO",
    };
    const acheNotStarted = {
      date,
      status: "NOT_STARTED",
      guesses: [],
      attempts: 0,
      maxAttempts: 10,
      canStart: true,
      answerA: null,
      answerB: null,
      answerC: null,
      answerD: null,
    };
    let acheStarts = 0;
    const guesses: Array<{ guess: string; requestId: string }> = [];
    await page.route("**/api/daily-games/words/**", async (route) => {
      const request = route.request();
      const url = request.url();
      const method = request.method();
      if (url.includes("/ache-facil/today/start") && method === "POST") {
        acheStarts += 1;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ ...acheNotStarted, status: "IN_PROGRESS", canStart: false }),
        });
        return;
      }
      if (url.includes("/ache-facil/today/guesses") && method === "POST") {
        const body = request.postDataJSON() as { guess: string; requestId: string };
        guesses.push(body);
        const correct = Array.from({ length: 7 }, () => "CORRECT");
        const wrong = Array.from({ length: 7 }, () => "ABSENT");
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            ...acheNotStarted,
            status: "WON",
            canStart: false,
            attempts: 1,
            guesses: [
              { word: body.guess, marksA: correct, marksB: wrong, marksC: wrong, marksD: wrong },
            ],
            answerA: "ESTAMOS",
            answerB: "PESSOAS",
            answerC: "VERDADE",
            answerD: "PRECISO",
          }),
        });
        return;
      }
      if (url.includes("/ache-facil/today") && method === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(acheNotStarted),
        });
        return;
      }
      if (url.includes("/double/today")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            date,
            status: "NOT_STARTED",
            guesses: [],
            attempts: 0,
            canStart: false,
            answerA: null,
            answerB: null,
          }),
        });
        return;
      }
      if (url.includes("/leaderboard")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ items: [] }),
        });
        return;
      }
      if (url.includes("/today") && method === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            url.includes("?date=") ? { ...wonMain, date: "2026-10-29" } : wonMain,
          ),
        });
        return;
      }
      await route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
    });

    await page.goto("/e2e/fixture/palavras-smoke.html");
    await expect(page.getByRole("heading", { name: "Palavras", exact: true })).toBeVisible();
    await expect(page.getByTestId("ache-facil")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ache Fácil" })).toBeVisible();
    await expect(page.getByText("quatro palavras de 7 letras", { exact: false })).toBeVisible();
    await page.getByTestId("ache-facil-start").click();
    expect(acheStarts).toBe(1);
    await expect(page.getByTestId("ache-facil-attempts")).toContainText("1/10");
    await expect(page.getByTestId("ache-facil-board-a")).toBeVisible();
    await expect(page.getByTestId("ache-facil-board-d")).toBeVisible();
    await expect(page.getByRole("group", { name: "Teclado do Ache Fácil" })).toBeVisible();
    const nativeInput = page.getByTestId("ache-facil-native-input");
    await expect(nativeInput).toBeVisible();
    await nativeInput.focus();
    await nativeInput.fill("ESTAMOS");
    await nativeInput.press("Enter");
    expect(guesses).toHaveLength(1);
    expect(guesses[0]!.guess).toBe("ESTAMOS");
    await expect(page.getByTestId("ache-facil-result")).toBeVisible();
    await expect(page.getByTestId("ache-facil-result")).toContainText(
      "Ache Fácil vencido! Prêmio quadruplicado.",
    );
    for (const answer of ["ESTAMOS", "PESSOAS", "VERDADE", "PRECISO"]) {
      await expect(page.getByTestId("ache-facil-result")).toContainText(answer);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    expect(errors).toEqual([]);
  });
});

async function steerLabirinto(
  page: Page,
  targetKind: "hole" | "star" | "exit",
  expected = 1,
): Promise<void> {
  await page.evaluate(
    ({ kind, goal }) =>
      new Promise<void>((resolve, reject) => {
        const deadline = Date.now() + 22_000;
        const board = document.querySelector<HTMLElement>('[data-testid="labirinto-board"]');
        if (!board) {
          reject(new Error("Tabuleiro do Labirinto ausente."));
          return;
        }
        const rect = board.getBoundingClientRect();
        const cols = 9;
        const rows = 13;
        let waypoints: Array<{ col: number; row: number }> = [];
        let lastKey = "";
        const prev = { x: 0, y: 0, t: 0, vx: 0, vy: 0 };
        let frame = 0;
        let progressFrame = 0;
        let progressX = 0;
        let progressY = 0;
        let started = false;
        let escapeUntil = 0;
        let escapeStep = 0;
        const dispatchTilt = (tx: number, ty: number) => {
          const px = rect.left + rect.width * (0.5 + tx * 0.36);
          const py = rect.top + rect.height * (0.5 + ty * 0.36);
          board.dispatchEvent(
            new MouseEvent("pointermove", { bubbles: true, clientX: px, clientY: py }),
          );
        };
        const readOpen = () => {
          const open = new Set<string>();
          const holes: Array<{ col: number; row: number }> = [];
          const exits: Array<{ col: number; row: number }> = [];
          board.querySelectorAll<HTMLElement>(".labirinto-cell").forEach((element) => {
            const col = Number(element.style.getPropertyValue("--labirinto-col"));
            const row = Number(element.style.getPropertyValue("--labirinto-row"));
            if (Number.isNaN(col) || Number.isNaN(row)) return;
            open.add(`${col},${row}`);
            if (element.classList.contains("labirinto-cell-hole")) holes.push({ col, row });
            if (element.classList.contains("labirinto-cell-exit")) exits.push({ col, row });
          });
          const stars = Array.from(
            board.querySelectorAll<HTMLElement>('[data-testid="labirinto-star"]'),
          ).map((element) => ({
            col: Math.floor(
              (Number.parseFloat(element.style.getPropertyValue("--labirinto-x")) / 100) * cols,
            ),
            row: Math.floor(
              (Number.parseFloat(element.style.getPropertyValue("--labirinto-y")) / 100) * rows,
            ),
          }));
          return { open, holes, exits, stars };
        };
        const bfs = (
          open: Set<string>,
          holesBlocked: Set<string>,
          from: { col: number; row: number },
          to: { col: number; row: number },
        ): Array<{ col: number; row: number }> | null => {
          const queue: Array<{ col: number; row: number }> = [from];
          const previous = new Map<string, string | null>();
          previous.set(`${from.col},${from.row}`, null);
          const targetKey = `${to.col},${to.row}`;
          let head = 0;
          let found = false;
          while (head < queue.length) {
            const current = queue[head++]!;
            if (current.col === to.col && current.row === to.row) {
              found = true;
              break;
            }
            for (const [dx, dy] of [
              [0, -1],
              [1, 0],
              [0, 1],
              [-1, 0],
            ] as const) {
              const next = { col: current.col + dx, row: current.row + dy };
              const key = `${next.col},${next.row}`;
              if (!open.has(key) || previous.has(key)) continue;
              if (holesBlocked.has(key) && key !== targetKey) continue;
              previous.set(key, `${current.col},${current.row}`);
              queue.push(next);
            }
          }
          if (!found) return null;
          const path: Array<{ col: number; row: number }> = [];
          let cursor: string | null = `${to.col},${to.row}`;
          const startKey = `${from.col},${from.row}`;
          while (cursor && cursor !== startKey) {
            const [col, row] = cursor.split(",").map(Number);
            path.unshift({ col: col!, row: row! });
            cursor = previous.get(cursor) ?? null;
          }
          return path;
        };
        const tick = () => {
          if (Date.now() > deadline) {
            reject(
              new Error(
                `O Labirinto não concluiu ${kind} (${goal}) a tempo: stars=${board.dataset.stars} rooms=${board.dataset.rooms} mistakes=${board.dataset.mistakes} status=${board.dataset.status}`,
              ),
            );
            return;
          }
          if (kind === "hole" && Number(board.dataset.mistakes ?? "0") >= goal) {
            resolve();
            return;
          }
          if (kind === "star" && Number(board.dataset.stars ?? "0") >= goal) {
            resolve();
            return;
          }
          if (board.dataset.status !== "playing") {
            if (kind === "exit") resolve();
            else reject(new Error("A partida terminou antes do objetivo."));
            return;
          }
          const bx = Number(board.dataset.ballX);
          const by = Number(board.dataset.ballY);
          frame += 1;
          if (!started) {
            started = true;
            progressFrame = frame;
            progressX = bx;
            progressY = by;
          }
          if (escapeUntil > 0) {
            if (frame < escapeUntil) {
              const dirs = [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
              ] as const;
              const [ex, ey] = dirs[escapeStep % 4]!;
              dispatchTilt(ex * 0.55, ey * 0.55);
              requestAnimationFrame(tick);
              return;
            }
            escapeUntil = 0;
            lastKey = "";
            waypoints = [];
            prev.t = 0;
            progressFrame = frame;
            progressX = bx;
            progressY = by;
          }
          if (board.dataset.respawning === "true") {
            progressFrame = frame;
            progressX = bx;
            progressY = by;
          } else if (frame - progressFrame >= 60) {
            if (Math.hypot(bx - progressX, by - progressY) < 0.04) {
              escapeStep += 1;
              escapeUntil = frame + 12;
              progressFrame = frame;
              progressX = bx;
              progressY = by;
              requestAnimationFrame(tick);
              return;
            }
            progressFrame = frame;
            progressX = bx;
            progressY = by;
          }
          const from = { col: Math.floor(bx), row: Math.floor(by) };
          const { open, holes, exits, stars } = readOpen();
          const blocked = new Set(holes.map((hole) => `${hole.col},${hole.row}`));
          // Para estrela ou buraco, não atravessar a saída: a bola completaria a sala antes do alvo.
          if (kind !== "exit") {
            for (const exitCell of exits) {
              blocked.add(`${exitCell.col},${exitCell.row}`);
            }
          }
          const candidates = kind === "hole" ? holes : kind === "star" ? stars : exits;
          let target = candidates[0];
          let bestLength = Number.POSITIVE_INFINITY;
          for (const candidate of candidates) {
            const candidatePath = bfs(open, blocked, from, candidate);
            if (candidatePath && candidatePath.length < bestLength) {
              bestLength = candidatePath.length;
              target = candidate;
            }
          }
          if (bestLength === Number.POSITIVE_INFINITY && kind !== "exit" && exits[0]) {
            // Nesta sala o alvo só fica atrás da saída: cruza a saída e tenta na próxima sala.
            target = exits[0];
          }
          if (!target) {
            requestAnimationFrame(tick);
            return;
          }
          const key = `${target.col},${target.row}|${from.col},${from.row}`;
          if (key !== lastKey || waypoints.length === 0) {
            lastKey = key;
            const path = bfs(open, blocked, from, target);
            waypoints = path ? [...path] : [];
          }
          while (waypoints.length > 1) {
            const wp = waypoints[0]!;
            if (Math.hypot(bx - (wp.col + 0.5), by - (wp.row + 0.5)) < 0.34) waypoints.shift();
            else break;
          }
          const wp = waypoints[0] ?? target;
          const dx = wp.col + 0.5 - bx;
          const dy = wp.row + 0.5 - by;
          const frameNow = performance.now();
          if (prev.t > 0 && frameNow > prev.t) {
            const dt = (frameNow - prev.t) / 1000;
            prev.vx = (bx - prev.x) / dt;
            prev.vy = (by - prev.y) / dt;
          }
          prev.x = bx;
          prev.y = by;
          prev.t = frameNow;
          const clamp = (value: number, min: number, max: number) =>
            Math.min(max, Math.max(min, value));
          const desiredVx = clamp(dx * 5.5, -3, 3);
          const desiredVy = clamp(dy * 5.5, -3, 3);
          let tiltX = clamp((desiredVx - prev.vx) * 0.85, -1, 1);
          let tiltY = clamp((desiredVy - prev.vy) * 0.85, -1, 1);
          const tiltLength = Math.hypot(tiltX, tiltY);
          if (tiltLength > 1) {
            tiltX /= tiltLength;
            tiltY /= tiltLength;
          }
          dispatchTilt(tiltX, tiltY);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    { kind: targetKind, goal: expected },
  );
}

test.describe("Labirinto — inclinar o tabuleiro em navegador real", () => {
  test("rola até estrela e buraco, termina por quedas e mostra recompensa, perda e reinício", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-labirinto-smoke.html");
    await expect(page.getByRole("heading", { name: "Labirinto", exact: true })).toBeVisible();
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.getByText("1 faísca", { exact: false }).first()).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");
    const perfil = page.locator('[data-testid="experiencias-perfil"]');
    await expect(perfil).toContainText("4 dias seguidos");
    await expect(perfil).toContainText("Hoje já conta");
    await expect(perfil).toContainText("Labirinto: 760 pts · 2º no ranking");

    const sound = page.locator('[data-testid="labirinto-sound"]');
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");

    await page.locator('[data-testid="labirinto-start"]').click();
    const board = page.locator('[data-testid="labirinto-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    const score = page.locator('[data-testid="labirinto-score"]');
    const lives = page.locator('[data-testid="labirinto-lives"]');
    await expect(lives).toHaveAttribute("data-lives", "3");
    await expect(board.locator('[data-testid="labirinto-exit"]')).toHaveCount(1);
    await expect(board.locator('[data-testid="labirinto-hole"]')).not.toHaveCount(0);

    const beforeKey = Number(await board.getAttribute("data-ball-x"));
    await page.keyboard.down("ArrowRight");
    await page.waitForTimeout(180);
    await page.keyboard.up("ArrowRight");
    expect(Number(await board.getAttribute("data-ball-x"))).not.toBe(beforeKey);

    await steerLabirinto(page, "star", 1);
    await expect(board).toHaveAttribute("data-stars", "1");
    await expect.poll(async () => Number(await score.textContent())).toBeGreaterThanOrEqual(100);

    for (let fall = 1; fall <= 3; fall++) {
      await steerLabirinto(page, "hole", fall);
      await expect(board).toHaveAttribute("data-mistakes", String(fall));
    }
    await expect(page.locator('[data-testid="labirinto-finish"]')).toBeVisible();
    await expect(board).toHaveAttribute("data-status", "finished");
    await expect(board).toHaveAttribute("data-finish-reason", "mistakes");
    const finalScore = Number(
      await page.locator('[data-testid="labirinto-final-score"]').textContent(),
    );
    expect(finalScore).toBeGreaterThanOrEqual(100);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "labirinto", score: finalScore, mistakes: 3 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2000);
    expect(submissions[0]!.runId).toMatch(/^[0-9a-f-]{8,}$/);

    const reward = page.locator('[data-testid="labirinto-reward"]');
    await expect(reward).toHaveAttribute("data-reward-status", "granted");
    await expect(reward).toContainText("Você ganhou 5 faíscas!");
    await expect(page.locator('[data-testid="labirinto-loss"]')).toHaveAttribute(
      "data-loss-status",
      "charged",
    );
    await expect(page.locator('[data-testid="labirinto-loss"]')).toContainText("Perdeu 3 faíscas");

    await page.locator('[data-testid="labirinto-again"]').click();
    await expect(board).toHaveAttribute("data-status", "playing");
    expect(await score.textContent()).toBe("0");
    await expect(lives).toHaveAttribute("data-lives", "3");
    expect(errors).toEqual([]);
  });

  test("cabe na tela de celular e pontua inclinando com o dedo", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-labirinto-smoke.html");
    await expect(page.getByRole("heading", { name: "Labirinto", exact: true })).toBeVisible();
    await page.locator('[data-testid="labirinto-start"]').click();
    const board = page.locator('[data-testid="labirinto-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    const box = await board.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(240);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    await expect(page.locator('[data-testid="labirinto-finish-button"]')).toBeVisible();

    await steerLabirinto(page, "star", 1);
    await expect
      .poll(async () => Number(await page.locator('[data-testid="labirinto-score"]').textContent()))
      .toBeGreaterThanOrEqual(100);
    await page.waitForTimeout(2_000);
    await page.locator('[data-testid="labirinto-finish-button"]').click();
    await expect(page.locator('[data-testid="labirinto-finish"]')).toBeVisible();
    const finalScore = Number(
      await page.locator('[data-testid="labirinto-final-score"]').textContent(),
    );
    expect(finalScore).toBeGreaterThanOrEqual(100);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "labirinto", score: finalScore });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2000);
    await expect(page.locator('[data-testid="labirinto-reward"]')).toHaveAttribute(
      "data-reward-status",
      "granted",
    );
  });
});

async function solveCircuitoBoard(page: Page): Promise<void> {
  for (let index = 0; index < 16; index++) {
    const tile = page.locator(`[data-testid="circuito-tile-${index}"]`);
    const rotation = Number(await tile.getAttribute("data-rotation"));
    const clicks = (4 - (rotation % 4)) % 4;
    for (let click = 0; click < clicks; click++) {
      await tile.click();
    }
  }
  await expect
    .poll(async () =>
      page
        .locator('[data-testid="circuito-tile-0"]')
        .evaluateAll((elements) => (elements[0]?.getAttribute("data-rotation") ?? "") === "0"),
    )
    .toBe(true);
}

test.describe("Circuito — girar tubos e ligar a luz em navegador real", () => {
  test("gira tubos, toma curto, resolve quadro, termina e mostra recompensa, perda e reinício", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-circuito-smoke.html");
    await expect(page.getByRole("heading", { name: "Circuito", exact: true })).toBeVisible();
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.getByText("1 faísca", { exact: false }).first()).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");
    const perfil = page.locator('[data-testid="experiencias-perfil"]');
    await expect(perfil).toContainText("4 dias seguidos");
    await expect(perfil).toContainText("Hoje já conta");
    await expect(perfil).toContainText("Circuito: 780 pts · 2º no ranking");

    const sound = page.locator('[data-testid="circuito-sound"]');
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");

    await page.locator('[data-testid="circuito-start"]').click();
    const board = page.locator('[data-testid="circuito-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    const score = page.locator('[data-testid="circuito-score"]');
    const lives = page.locator('[data-testid="circuito-lives"]');
    await expect(lives).toHaveAttribute("data-lives", "3");
    await expect(board.locator('[data-lamp="true"]')).toHaveCount(2);
    await expect(board.locator('[data-testid^="circuito-tile-"]')).toHaveCount(16);

    const tile0 = page.locator('[data-testid="circuito-tile-0"]');
    const beforeRotation = Number(await tile0.getAttribute("data-rotation"));
    await tile0.click();
    await expect(tile0).toHaveAttribute("data-rotation", String((beforeRotation + 1) % 4));

    await page.keyboard.press("ArrowRight");
    await expect(board).toHaveAttribute("data-cursor", "1");
    await page.keyboard.press("ArrowDown");
    await expect(board).toHaveAttribute("data-cursor", "5");
    const tile5 = page.locator('[data-testid="circuito-tile-5"]');
    const beforeTile5 = Number(await tile5.getAttribute("data-rotation"));
    await page.keyboard.press("Space");
    await expect(tile5).toHaveAttribute("data-rotation", String((beforeTile5 + 1) % 4));

    // Ligar com o quadro apagado é curto-circuito: custa uma vida e não muda o placar.
    await page.locator('[data-testid="circuito-energize"]').click();
    await expect(board).toHaveAttribute("data-mistakes", "1");
    await expect(lives).toHaveAttribute("data-lives", "2");
    await expect(score).toHaveText("0");
    await page.waitForTimeout(500);

    // Gira cada tubo até a rotação 0 (solução) e liga: quadro aceso vale 200.
    await solveCircuitoBoard(page);
    await page.locator('[data-testid="circuito-energize"]').click();
    await expect(score).toHaveText("200");
    await expect(board).toHaveAttribute("data-boards", "1");
    await expect(board.locator('[data-testid="circuito-tile-0"]')).toBeVisible();
    await expect(lives).toHaveAttribute("data-lives", "2");
    // Garante que a partida passe do mínimo de 2 s do contrato antes de encerrar.
    await page.waitForTimeout(600);

    await page.locator('[data-testid="circuito-finish-button"]').click();
    await expect(page.locator('[data-testid="circuito-finish"]')).toBeVisible();
    await expect(board).toHaveAttribute("data-status", "finished");
    await expect(board).toHaveAttribute("data-finish-reason", "manual");
    const finalScore = Number(
      await page.locator('[data-testid="circuito-final-score"]').textContent(),
    );
    expect(finalScore).toBe(200);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "circuito", score: 200, mistakes: 1 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2000);
    expect(submissions[0]!.runId).toMatch(/^[0-9a-f-]{8,}$/);

    const reward = page.locator('[data-testid="circuito-reward"]');
    await expect(reward).toHaveAttribute("data-reward-status", "granted");
    await expect(reward).toContainText("Você ganhou 5 faíscas!");
    await expect(page.locator('[data-testid="circuito-loss"]')).toHaveAttribute(
      "data-loss-status",
      "charged",
    );
    await expect(page.locator('[data-testid="circuito-loss"]')).toContainText("Perdeu 1 faísca");

    await page.locator('[data-testid="circuito-again"]').click();
    await expect(board).toHaveAttribute("data-status", "playing");
    await expect(score).toHaveText("0");
    await expect(lives).toHaveAttribute("data-lives", "3");
    expect(errors).toEqual([]);
  });

  test("cabe na tela de celular, resolve o primeiro quadro tocando e recebe a faísca", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-circuito-smoke.html");
    await expect(page.getByRole("heading", { name: "Circuito", exact: true })).toBeVisible();
    await page.locator('[data-testid="circuito-start"]').click();
    const board = page.locator('[data-testid="circuito-board"]');
    await expect(board).toHaveAttribute("data-status", "playing");
    const box = await board.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(260);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    const energize = page.locator('[data-testid="circuito-energize"]');
    await expect(energize).toBeVisible();
    const energizeBox = await energize.boundingBox();
    expect(energizeBox).not.toBeNull();
    expect(energizeBox!.y + energizeBox!.height).toBeLessThanOrEqual(844);

    const tile0 = page.locator('[data-testid="circuito-tile-0"]');
    const before = Number(await tile0.getAttribute("data-rotation"));
    await tile0.click();
    await expect(tile0).toHaveAttribute("data-rotation", String((before + 1) % 4));

    await solveCircuitoBoard(page);
    await energize.click();
    await expect(page.locator('[data-testid="circuito-score"]')).toHaveText("200");
    await expect(board).toHaveAttribute("data-boards", "1");
    await page.waitForTimeout(2_000);
    await page.locator('[data-testid="circuito-finish-button"]').click();
    await expect(page.locator('[data-testid="circuito-finish"]')).toBeVisible();
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "circuito", score: 200, mistakes: 0 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2000);
    await expect(page.locator('[data-testid="circuito-reward"]')).toHaveAttribute(
      "data-reward-status",
      "granted",
    );
    await expect(page.locator('[data-testid="circuito-loss"]')).toHaveAttribute(
      "data-loss-status",
      "idle",
    );
  });
});

async function shootCestaDefault(page: Page): Promise<void> {
  const arena = page.locator('[data-testid="cesta-arena"]');
  const box = await arena.boundingBox();
  expect(box).not.toBeNull();
  // Bola em (0,24; 0,78) da quadra; arrasto para trás na mira padrão (70°, força 0,293).
  const ballX = box!.x + box!.width * 0.24;
  const ballY = box!.y + box!.height * 0.78;
  const targetX = box!.x + box!.width * (0.24 - 0.0451);
  const targetY = box!.y + box!.height * (0.78 + 0.1239);
  await page.mouse.move(ballX, ballY);
  await page.mouse.down();
  await page.mouse.move(targetX, targetY, { steps: 6 });
  await page.mouse.up();
}

test.describe("Cesta — arremessar na cesta em navegador real", () => {
  test("encesta com arrasto, erra pelo teclado, encerra e mostra recompensa, perda e reinício", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-cesta-smoke.html");
    await expect(page.getByRole("heading", { name: "Cesta", exact: true })).toBeVisible();
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.getByText("1 faísca", { exact: false }).first()).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");
    const perfil = page.locator('[data-testid="experiencias-perfil"]');
    await expect(perfil).toContainText("4 dias seguidos");
    await expect(perfil).toContainText("Hoje já conta");
    await expect(perfil).toContainText("Cesta: 760 pts · 2º no ranking");

    const sound = page.locator('[data-testid="cesta-sound"]');
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");

    await page.locator('[data-testid="cesta-start"]').click();
    const arena = page.locator('[data-testid="cesta-arena"]');
    await expect(arena).toHaveAttribute("data-status", "playing");
    const score = page.locator('[data-testid="cesta-score"]');
    const lives = page.locator('[data-testid="cesta-lives"]');
    await expect(lives).toHaveAttribute("data-lives", "3");
    await expect(arena.locator('[data-testid="cesta-rim"]')).toHaveCount(1);
    await expect(arena.locator('[data-testid="cesta-aim-dot"]')).not.toHaveCount(0);
    const hoopX = Number(await arena.getAttribute("data-hoop-x"));
    expect(hoopX).toBeGreaterThanOrEqual(0.789);
    expect(hoopX).toBeLessThanOrEqual(0.851);

    await shootCestaDefault(page);
    await expect(arena).toHaveAttribute("data-baskets", "1", { timeout: 5_000 });
    const scored = Number(await score.textContent());
    expect(scored).toBeGreaterThanOrEqual(150);
    expect(scored).toBeLessThanOrEqual(200);
    await expect(arena).toHaveAttribute("data-flying", "false");
    await expect(lives).toHaveAttribute("data-lives", "3");

    // Teclado: baixa a força até o mínimo e arremessa fraco com Espaço: a bola cai e perde uma vida.
    for (let press = 0; press < 6; press += 1) {
      await page.keyboard.press("ArrowDown");
    }
    await expect
      .poll(async () => Number(await arena.getAttribute("data-aim-power")))
      .toBeLessThanOrEqual(0.1);
    await page.keyboard.press("Space");
    await expect(arena).toHaveAttribute("data-mistakes", "1", { timeout: 5_000 });
    await expect(lives).toHaveAttribute("data-lives", "2");
    await expect(score).toHaveText(String(scored));
    await page.waitForTimeout(1_300);

    await page.locator('[data-testid="cesta-finish-button"]').click();
    await expect(page.locator('[data-testid="cesta-finish"]')).toBeVisible();
    await expect(arena).toHaveAttribute("data-status", "finished");
    await expect(arena).toHaveAttribute("data-finish-reason", "manual");
    const finalScore = Number(
      await page.locator('[data-testid="cesta-final-score"]').textContent(),
    );
    expect(finalScore).toBe(scored);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({
      game: "cesta",
      score: finalScore,
      mistakes: 1,
    });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2_000);
    expect(submissions[0]!.runId).toMatch(/^[0-9a-f-]{8,}$/);

    const reward = page.locator('[data-testid="cesta-reward"]');
    await expect(reward).toHaveAttribute("data-reward-status", "granted");
    await expect(reward).toContainText("Você ganhou 5 faíscas!");
    await expect(page.locator('[data-testid="cesta-loss"]')).toHaveAttribute(
      "data-loss-status",
      "charged",
    );
    await expect(page.locator('[data-testid="cesta-loss"]')).toContainText("Perdeu 1 faísca");

    await page.locator('[data-testid="cesta-again"]').click();
    await expect(arena).toHaveAttribute("data-status", "playing");
    await expect(score).toHaveText("0");
    await expect(lives).toHaveAttribute("data-lives", "3");
    expect(errors).toEqual([]);
  });

  test("cabe na tela de celular, encesta arrastando o dedo e recebe a faísca", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-cesta-smoke.html");
    await expect(page.getByRole("heading", { name: "Cesta", exact: true })).toBeVisible();
    await page.locator('[data-testid="cesta-start"]').click();
    const arena = page.locator('[data-testid="cesta-arena"]');
    await expect(arena).toHaveAttribute("data-status", "playing");
    const box = await arena.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(260);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    await expect(page.locator('[data-testid="cesta-finish-button"]')).toBeVisible();

    await shootCestaDefault(page);
    await expect(arena).toHaveAttribute("data-baskets", "1", { timeout: 5_000 });
    const scored = Number(await page.locator('[data-testid="cesta-score"]').textContent());
    expect(scored).toBeGreaterThanOrEqual(150);
    await page.waitForTimeout(2_000);
    await page.locator('[data-testid="cesta-finish-button"]').click();
    await expect(page.locator('[data-testid="cesta-finish"]')).toBeVisible();
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "cesta", score: scored, mistakes: 0 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2_000);
    await expect(page.locator('[data-testid="cesta-reward"]')).toHaveAttribute(
      "data-reward-status",
      "granted",
    );
    await expect(page.locator('[data-testid="cesta-loss"]')).toHaveAttribute(
      "data-loss-status",
      "idle",
    );
  });
});

test.describe("Pula — saltar obstáculos em navegador real", () => {
  test("pula por toque e teclado, tropeça três vezes e mostra recompensa, perda e reinício", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-pula-smoke.html");
    await expect(page.getByRole("heading", { name: "Pula", exact: true })).toBeVisible();
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.getByText("1 faísca", { exact: false }).first()).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");
    const perfil = page.locator('[data-testid="experiencias-perfil"]');
    await expect(perfil).toContainText("4 dias seguidos");
    await expect(perfil).toContainText("Hoje já conta");
    await expect(perfil).toContainText("Pula: 780 pts · 2º no ranking");

    const sound = page.locator('[data-testid="pula-sound"]');
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");

    await page.locator('[data-testid="pula-start"]').click();
    const arena = page.locator('[data-testid="pula-arena"]');
    await expect(arena).toHaveAttribute("data-status", "playing");
    const score = page.locator('[data-testid="pula-score"]');
    const lives = page.locator('[data-testid="pula-lives"]');
    await expect(lives).toHaveAttribute("data-lives", "3");
    await expect(arena).toHaveAttribute("data-grounded", "true");
    await expect(arena.locator('[data-testid="pula-player"]')).toBeVisible();

    // Toque/clique na pista faz o primeiro pulo; o corredor sobe e volta ao chão.
    const box = await arena.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + box!.width * 0.5, box!.y + box!.height * 0.5);
    await expect(arena).toHaveAttribute("data-grounded", "false");
    await expect(arena).toHaveAttribute("data-grounded", "true", { timeout: 3_000 });

    // Teclado: Espaço também pula.
    await page.keyboard.press("Space");
    await expect(arena).toHaveAttribute("data-grounded", "false");
    await expect(arena).toHaveAttribute("data-grounded", "true", { timeout: 3_000 });

    // Sem pular mais, os obstáculos do chão derrubam o corredor três vezes.
    await expect(arena).toHaveAttribute("data-mistakes", "1", { timeout: 8_000 });
    await expect(lives).toHaveAttribute("data-lives", "2");
    await expect(arena).toHaveAttribute("data-mistakes", "2", { timeout: 8_000 });
    await expect(lives).toHaveAttribute("data-lives", "1");
    await expect(arena).toHaveAttribute("data-mistakes", "3", { timeout: 8_000 });
    await expect(page.locator('[data-testid="pula-finish"]')).toBeVisible();
    await expect(arena).toHaveAttribute("data-status", "finished");
    await expect(arena).toHaveAttribute("data-finish-reason", "mistakes");
    const finalScore = Number(await page.locator('[data-testid="pula-final-score"]').textContent());
    // Distância rende 10 pts/s e o 3º tropeço pode chegar perto dos 5,5 s conforme o RNG dos
    // obstáculos; o piso folgado prova que a pontuação acumulou sem depender do sorteio.
    expect(finalScore).toBeGreaterThanOrEqual(40);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "pula", score: finalScore, mistakes: 3 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2_000);
    expect(submissions[0]!.runId).toMatch(/^[0-9a-f-]{8,}$/);

    const reward = page.locator('[data-testid="pula-reward"]');
    await expect(reward).toHaveAttribute("data-reward-status", "granted");
    await expect(reward).toContainText("Você ganhou 5 faíscas!");
    await expect(page.locator('[data-testid="pula-loss"]')).toHaveAttribute(
      "data-loss-status",
      "charged",
    );
    await expect(page.locator('[data-testid="pula-loss"]')).toContainText("Perdeu 3 faíscas");

    await page.locator('[data-testid="pula-again"]').click();
    await expect(arena).toHaveAttribute("data-status", "playing");
    await expect(score).toHaveText("0");
    await expect(lives).toHaveAttribute("data-lives", "3");
    await expect(arena).toHaveAttribute("data-grounded", "true");
    expect(errors).toEqual([]);
  });

  test("cabe na tela de celular, pula tocando e encerra recebendo a faísca", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-pula-smoke.html");
    await expect(page.getByRole("heading", { name: "Pula", exact: true })).toBeVisible();
    await page.locator('[data-testid="pula-start"]').click();
    const arena = page.locator('[data-testid="pula-arena"]');
    await expect(arena).toHaveAttribute("data-status", "playing");
    const box = await arena.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(260);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    await expect(page.locator('[data-testid="pula-finish-button"]')).toBeVisible();

    await page.mouse.click(box!.x + box!.width * 0.5, box!.y + box!.height * 0.5);
    await expect(arena).toHaveAttribute("data-grounded", "false");
    await expect(arena).toHaveAttribute("data-grounded", "true", { timeout: 3_000 });
    await page.waitForTimeout(1_800);
    await page.locator('[data-testid="pula-finish-button"]').click();
    await expect(page.locator('[data-testid="pula-finish"]')).toBeVisible();
    const finalScore = Number(await page.locator('[data-testid="pula-final-score"]').textContent());
    expect(finalScore).toBeGreaterThanOrEqual(20);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "pula", score: finalScore, mistakes: 0 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2_000);
    await expect(page.locator('[data-testid="pula-reward"]')).toHaveAttribute(
      "data-reward-status",
      "granted",
    );
    await expect(page.locator('[data-testid="pula-loss"]')).toHaveAttribute(
      "data-loss-status",
      "idle",
    );
  });
});

async function startBalancaAuto(page: Page, mode: "balance" | "sabotage"): Promise<void> {
  await page.evaluate((controlMode) => {
    document.documentElement.dataset.balancaAuto = controlMode;
    const tick = () => {
      const arena = document.querySelector<HTMLElement>('[data-testid="balanca-arena"]');
      if (document.documentElement.dataset.balancaAuto !== controlMode) return;
      if (!arena || arena.dataset.status !== "playing") {
        requestAnimationFrame(tick);
        return;
      }
      const rect = arena.getBoundingClientRect();
      const weights = Array.from(
        arena.querySelectorAll<HTMLElement>('[data-testid="balanca-weight"]'),
      ).map((element) => ({
        x: Number(element.dataset.x ?? "0"),
        w: Number(element.dataset.weight ?? "0"),
        landed: element.dataset.landed === "true",
      }));
      let fulcrum: number;
      if (controlMode === "sabotage") {
        const total = weights.reduce((sum, item) => sum + item.w, 0);
        const com = total > 0 ? weights.reduce((sum, item) => sum + item.w * item.x, 0) / total : 0;
        fulcrum = com >= 0 ? -0.7 : 0.7;
      } else {
        const landed = weights.filter((item) => item.landed);
        const falling = weights.filter((item) => !item.landed);
        const wl = landed.reduce((sum, item) => sum + item.w, 0);
        const a = landed.reduce((sum, item) => sum + item.w * item.x, 0);
        if (wl === 0) {
          fulcrum = falling.length > 0 ? falling[0]!.x : 0;
        } else if (falling.length === 0) {
          fulcrum = a / wl;
        } else {
          // Minimax: iguala em módulo o torque atual (pesos pousados) e o torque logo após o
          // pouso do próximo peso, mantendo os dois longe do limite de 1,25.
          const next = falling[0]!;
          fulcrum = (2 * a + next.w * next.x) / (2 * wl + next.w);
        }
        fulcrum = Math.max(-0.7, Math.min(0.7, fulcrum));
      }
      const clientX = rect.left + rect.width * ((fulcrum / 0.7 + 1) / 2);
      arena.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX }));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, mode);
}

test.describe("Balança — equilibrar pesos em navegador real", () => {
  test("equilibra até somar 50, encerra, desequilibra 3 vezes e mostra recompensa, perda e reinício", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-balanca-smoke.html");
    await expect(page.getByRole("heading", { name: "Balança", exact: true })).toBeVisible();
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.getByText("1 faísca", { exact: false }).first()).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");
    const perfil = page.locator('[data-testid="experiencias-perfil"]');
    await expect(perfil).toContainText("4 dias seguidos");
    await expect(perfil).toContainText("Hoje já conta");
    await expect(perfil).toContainText("Balança: 760 pts · 2º no ranking");

    const sound = page.locator('[data-testid="balanca-sound"]');
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");

    // Pesos determinísticos no centro (x=0, massa 2): evita configurações em que a remoção de
    // dois pesos pesados afastados deixa um torque impossível de equilibrar.
    await page.evaluate(() => {
      Math.random = () => 0.5;
    });
    await startBalancaAuto(page, "balance");
    await page.locator('[data-testid="balanca-start"]').click();
    const arena = page.locator('[data-testid="balanca-arena"]');
    await expect(arena).toHaveAttribute("data-status", "playing");
    const score = page.locator('[data-testid="balanca-score"]');
    const lives = page.locator('[data-testid="balanca-lives"]');
    await expect(lives).toHaveAttribute("data-lives", "3");
    await expect(arena.locator('[data-testid="balanca-weight"]')).not.toHaveCount(0);
    await expect(page.getByText("Arraste na tábua", { exact: false })).toBeVisible();

    // Mantém o apoio sob o centro de massa dos pesos (loop em background desde antes de Jogar):
    // o primeiro peso estabiliza (+50) e a tábua continua equilibrada até encerrarmos.
    await expect
      .poll(async () => Number(await arena.getAttribute("data-settled-count")), { timeout: 10_000 })
      .toBeGreaterThanOrEqual(1);
    await expect(arena).toHaveAttribute("data-mistakes", "0");
    const firstScore = Number(await score.textContent());
    expect(firstScore).toBeGreaterThanOrEqual(50);

    await page.locator('[data-testid="balanca-finish-button"]').click();
    await expect(page.locator('[data-testid="balanca-finish"]')).toBeVisible();
    await expect(arena).toHaveAttribute("data-status", "finished");
    await expect(arena).toHaveAttribute("data-finish-reason", "manual");
    const finalScore = Number(
      await page.locator('[data-testid="balanca-final-score"]').textContent(),
    );
    expect(finalScore).toBeGreaterThanOrEqual(50);
    expect(finalScore).toBeGreaterThanOrEqual(firstScore);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "balanca", score: finalScore, mistakes: 0 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2_000);
    expect(submissions[0]!.runId).toMatch(/^[0-9a-f-]{8,}$/);
    await expect(page.locator('[data-testid="balanca-reward"]')).toHaveAttribute(
      "data-reward-status",
      "granted",
    );
    await expect(page.locator('[data-testid="balanca-reward"]')).toContainText(
      "Você ganhou 5 faíscas!",
    );
    await expect(page.locator('[data-testid="balanca-loss"]')).toHaveAttribute(
      "data-loss-status",
      "idle",
    );

    // Joga de novo e sabota o apoio (sempre oposto ao centro de massa): 3 desequilíbrios encerram.
    await startBalancaAuto(page, "sabotage");
    await page.locator('[data-testid="balanca-again"]').click();
    await expect(arena).toHaveAttribute("data-status", "playing");
    await expect(lives).toHaveAttribute("data-lives", "3");
    await expect(arena).toHaveAttribute("data-status", "finished", { timeout: 20_000 });
    await expect(arena).toHaveAttribute("data-finish-reason", "mistakes");
    await expect(arena).toHaveAttribute("data-mistakes", "3");
    await expect(lives).toHaveAttribute("data-lives", "0");
    await expect(page.locator('[data-testid="balanca-finish"]')).toContainText(
      "Desequilibrou demais!",
    );
    expect(submissions).toHaveLength(2);
    expect(submissions[1]).toMatchObject({ game: "balanca", mistakes: 3 });
    expect(submissions[1]!.durationMs).toBeGreaterThanOrEqual(2_000);
    await expect(page.locator('[data-testid="balanca-reward"]')).toHaveAttribute(
      "data-reward-status",
      "granted",
    );
    await expect(page.locator('[data-testid="balanca-loss"]')).toHaveAttribute(
      "data-loss-status",
      "charged",
    );
    await expect(page.locator('[data-testid="balanca-loss"]')).toContainText("Perdeu 3 faíscas");
    expect(errors).toEqual([]);
  });

  test("cabe na tela de celular, equilibra um peso e recebe a faísca", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-balanca-smoke.html");
    await expect(page.getByRole("heading", { name: "Balança", exact: true })).toBeVisible();
    await page.evaluate(() => {
      Math.random = () => 0.5;
    });
    await startBalancaAuto(page, "balance");
    await page.locator('[data-testid="balanca-start"]').click();
    const arena = page.locator('[data-testid="balanca-arena"]');
    await expect(arena).toHaveAttribute("data-status", "playing");
    const box = await arena.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(260);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    await expect(page.locator('[data-testid="balanca-finish-button"]')).toBeVisible();

    await expect
      .poll(async () => Number(await arena.getAttribute("data-settled-count")), { timeout: 10_000 })
      .toBeGreaterThanOrEqual(1);
    await expect(arena).toHaveAttribute("data-mistakes", "0");
    const scored = Number(await page.locator('[data-testid="balanca-score"]').textContent());
    expect(scored).toBeGreaterThanOrEqual(50);
    await page.locator('[data-testid="balanca-finish-button"]').click();
    await expect(page.locator('[data-testid="balanca-finish"]')).toBeVisible();
    const finalScore = Number(
      await page.locator('[data-testid="balanca-final-score"]').textContent(),
    );
    expect(finalScore).toBeGreaterThanOrEqual(scored);
    expect(finalScore).toBeGreaterThanOrEqual(50);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "balanca", score: finalScore, mistakes: 0 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2_000);
    await expect(page.locator('[data-testid="balanca-reward"]')).toHaveAttribute(
      "data-reward-status",
      "granted",
    );
    await expect(page.locator('[data-testid="balanca-loss"]')).toHaveAttribute(
      "data-loss-status",
      "idle",
    );
  });
});

async function drawTracoRamp(page: Page): Promise<void> {
  const arena = page.locator('[data-testid="traco-arena"]');
  const box = await arena.boundingBox();
  expect(box).not.toBeNull();
  const startX = Number(await arena.getAttribute("data-start-x"));
  const startY = Number(await arena.getAttribute("data-start-y"));
  const cupX = Number(await arena.getAttribute("data-cup-x"));
  const cupY = Number(await arena.getAttribute("data-cup-y"));
  await page.mouse.move(
    box!.x + (startX - 0.025) * box!.width,
    box!.y + (startY + 0.045) * box!.height,
  );
  await page.mouse.down();
  await page.mouse.move(
    box!.x + (cupX - 0.035) * box!.width,
    box!.y + (cupY - 0.03) * box!.height,
    { steps: 10 },
  );
  await page.mouse.up();
}

async function drawTracoTinyLine(page: Page): Promise<void> {
  const arena = page.locator('[data-testid="traco-arena"]');
  const box = await arena.boundingBox();
  expect(box).not.toBeNull();
  const startX = Number(await arena.getAttribute("data-start-x"));
  const startY = Number(await arena.getAttribute("data-start-y"));
  await page.mouse.move(box!.x + startX * box!.width, box!.y + (startY + 0.04) * box!.height);
  await page.mouse.down();
  await page.mouse.move(
    box!.x + (startX + 0.04) * box!.width,
    box!.y + (startY + 0.04) * box!.height,
    { steps: 4 },
  );
  await page.mouse.up();
}

test.describe("Traço — desenhar rampa e guiar a bola em navegador real", () => {
  test("desenha rampa, encesta, erra a segunda bola pelo teclado, encerra e mostra recompensa, perda e reinício", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-traco-smoke.html");
    await expect(page.getByRole("heading", { name: "Traço", exact: true })).toBeVisible();
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.getByText("1 faísca", { exact: false }).first()).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");
    const perfil = page.locator('[data-testid="experiencias-perfil"]');
    await expect(perfil).toContainText("4 dias seguidos");
    await expect(perfil).toContainText("Hoje já conta");
    await expect(perfil).toContainText("Traço: 780 pts · 2º no ranking");

    const sound = page.locator('[data-testid="traco-sound"]');
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");

    await page.locator('[data-testid="traco-start"]').click();
    const arena = page.locator('[data-testid="traco-arena"]');
    await expect(arena).toHaveAttribute("data-status", "playing");
    const score = page.locator('[data-testid="traco-score"]');
    const lives = page.locator('[data-testid="traco-lives"]');
    await expect(lives).toHaveAttribute("data-lives", "3");
    await expect(page.locator('[data-testid="traco-room"]')).toContainText("Sala 1");
    await expect(page.locator('[data-testid="traco-launch"]')).toBeDisabled();
    await expect(arena.locator('[data-testid="traco-cup"]')).toBeVisible();

    await drawTracoRamp(page);
    await expect
      .poll(async () => Number(await arena.getAttribute("data-stroke-points")))
      .toBeGreaterThanOrEqual(2);
    await expect(arena.locator('[data-testid="traco-stroke"]')).toBeVisible();
    await expect(page.locator('[data-testid="traco-launch"]')).toBeEnabled();
    await page.locator('[data-testid="traco-launch"]').click();
    await expect(arena).toHaveAttribute("data-rooms", "1", { timeout: 5_000 });
    await expect(score).toHaveText("200");
    await expect(arena).toHaveAttribute("data-flying", "false");
    await expect(arena).toHaveAttribute("data-stroke-points", "0");
    await expect(page.locator('[data-testid="traco-room"]')).toContainText("Sala 2");

    // Desenha um traço curto e solta com Espaço: a bola para fora da cesta e perde uma vida.
    await drawTracoTinyLine(page);
    await expect
      .poll(async () => Number(await arena.getAttribute("data-stroke-points")))
      .toBeGreaterThanOrEqual(2);
    await page.keyboard.press("Space");
    await expect(arena).toHaveAttribute("data-mistakes", "1", { timeout: 5_000 });
    await expect(lives).toHaveAttribute("data-lives", "2");
    await expect(score).toHaveText("200");
    await page.waitForTimeout(400);

    await page.locator('[data-testid="traco-finish-button"]').click();
    await expect(page.locator('[data-testid="traco-finish"]')).toBeVisible();
    await expect(arena).toHaveAttribute("data-status", "finished");
    await expect(arena).toHaveAttribute("data-finish-reason", "manual");
    const finalScore = Number(
      await page.locator('[data-testid="traco-final-score"]').textContent(),
    );
    expect(finalScore).toBe(200);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "traco", score: 200, mistakes: 1 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2_000);
    expect(submissions[0]!.runId).toMatch(/^[0-9a-f-]{8,}$/);

    const reward = page.locator('[data-testid="traco-reward"]');
    await expect(reward).toHaveAttribute("data-reward-status", "granted");
    await expect(reward).toContainText("Você ganhou 5 faíscas!");
    await expect(page.locator('[data-testid="traco-loss"]')).toHaveAttribute(
      "data-loss-status",
      "charged",
    );
    await expect(page.locator('[data-testid="traco-loss"]')).toContainText("Perdeu 1 faísca");

    await page.locator('[data-testid="traco-again"]').click();
    await expect(arena).toHaveAttribute("data-status", "playing");
    await expect(score).toHaveText("0");
    await expect(lives).toHaveAttribute("data-lives", "3");
    expect(errors).toEqual([]);
  });

  test("cabe na tela de celular, desenha a rampa com o dedo e recebe a faísca", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-traco-smoke.html");
    await expect(page.getByRole("heading", { name: "Traço", exact: true })).toBeVisible();
    await page.locator('[data-testid="traco-start"]').click();
    const arena = page.locator('[data-testid="traco-arena"]');
    await expect(arena).toHaveAttribute("data-status", "playing");
    const box = await arena.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(260);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    await expect(page.locator('[data-testid="traco-finish-button"]')).toBeVisible();
    await expect(page.locator('[data-testid="traco-launch"]')).toBeVisible();

    await drawTracoRamp(page);
    await expect(page.locator('[data-testid="traco-launch"]')).toBeEnabled();
    await page.locator('[data-testid="traco-launch"]').click();
    await expect(arena).toHaveAttribute("data-rooms", "1", { timeout: 5_000 });
    await expect(page.locator('[data-testid="traco-score"]')).toHaveText("200");
    await page.waitForTimeout(2_000);
    await page.locator('[data-testid="traco-finish-button"]').click();
    await expect(page.locator('[data-testid="traco-finish"]')).toBeVisible();
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "traco", score: 200, mistakes: 0 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2_000);
    await expect(page.locator('[data-testid="traco-reward"]')).toHaveAttribute(
      "data-reward-status",
      "granted",
    );
    await expect(page.locator('[data-testid="traco-loss"]')).toHaveAttribute(
      "data-loss-status",
      "idle",
    );
  });
});

/**
 * Reproduz o embaralhamento do motor com Math.random fixo em 0,5 (definido no teste antes de
 * jogar). O caminho de solução é o inverso exato das jogadas válidas do embaralhamento.
 */
function planQuebraBoard(boardIndex: number): { size: 3 | 4; solveClicks: number[] } {
  const size: 3 | 4 = boardIndex >= 2 ? 4 : 3;
  const cells = size * size;
  const tiles = Array.from({ length: cells }, (_, index) => (index === cells - 1 ? 0 : index + 1));
  let empty = cells - 1;
  let previousEmpty = -1;
  const shuffleClicks: number[] = [];
  const shuffle = (depth: number, allowPrevious: boolean) => {
    for (let step = 0; step < depth; step++) {
      const row = Math.floor(empty / size);
      const col = empty % size;
      const neighbors: number[] = [];
      if (row > 0) neighbors.push(empty - size);
      if (row < size - 1) neighbors.push(empty + size);
      if (col > 0) neighbors.push(empty - 1);
      if (col < size - 1) neighbors.push(empty + 1);
      const options = allowPrevious
        ? neighbors
        : neighbors.filter((candidate) => candidate !== previousEmpty);
      const pick = options[Math.floor(0.5 * options.length)]!;
      shuffleClicks.push(empty);
      tiles[empty] = tiles[pick]!;
      tiles[pick] = 0;
      previousEmpty = empty;
      empty = pick;
    }
  };
  const depth =
    boardIndex === 0
      ? 8 + Math.floor(0.5 * 5)
      : boardIndex === 1
        ? 12 + Math.floor(0.5 * 5)
        : boardIndex === 2
          ? 10 + Math.floor(0.5 * 5)
          : 14 + Math.floor(0.5 * 7);
  shuffle(depth, false);
  const solved = tiles.every((tile, index) => tile === (index === cells - 1 ? 0 : index + 1));
  if (solved) shuffle(1, true);
  return { size, solveClicks: shuffleClicks.slice().reverse() };
}

async function playQuebraBoard(
  page: Page,
  boardIndex: number,
): Promise<{ size: 3 | 4; solveClicks: number[] }> {
  const plan = planQuebraBoard(boardIndex);
  for (const index of plan.solveClicks) {
    await page.locator(`[data-testid="quebra-tile"][data-index="${index}"]`).click();
  }
  return plan;
}

async function failQuebraBoard(page: Page): Promise<void> {
  const arena = page.locator('[data-testid="quebra-arena"]');
  const empty = Number(await arena.getAttribute("data-empty"));
  const row = Math.floor(empty / 3);
  const neighbor = row > 0 ? empty - 3 : empty + 3;
  for (let move = 0; move < 32; move += 1) {
    const index = move % 2 === 0 ? neighbor : empty;
    await page.locator(`[data-testid="quebra-tile"][data-index="${index}"]`).click();
  }
}

test.describe("Quebra-cabeça — deslizar peças em navegador real", () => {
  test("resolve 3x3 e 4x4 até a meta, encerra, erra no reinício e mostra recompensa, perda e reinício", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-quebra-smoke.html");
    await expect(page.getByRole("heading", { name: "Quebra-cabeça", exact: true })).toBeVisible();
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.getByText("1 faísca", { exact: false }).first()).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");
    const perfil = page.locator('[data-testid="experiencias-perfil"]');
    await expect(perfil).toContainText("4 dias seguidos");
    await expect(perfil).toContainText("Hoje já conta");
    await expect(perfil).toContainText("Quebra-cabeça: 760 pts · 2º no ranking");

    const sound = page.locator('[data-testid="quebra-sound"]');
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");

    // Tabuleiro determinístico para o teste: todas as chamadas de Math.random devolvem 0,5.
    await page.evaluate(() => {
      Math.random = () => 0.5;
    });
    await page.locator('[data-testid="quebra-start"]').click();
    const arena = page.locator('[data-testid="quebra-arena"]');
    await expect(arena).toHaveAttribute("data-status", "playing");
    await expect(arena).toHaveAttribute("data-size", "3");
    await expect(arena).toHaveAttribute("data-moves", "0");
    await expect(arena).toHaveAttribute("data-move-limit", "32");
    await expect(page.locator('[data-testid="quebra-lives"]')).toHaveAttribute("data-lives", "3");
    await expect(page.locator('[data-testid="quebra-board"]')).toContainText("Quadro 1");
    await expect(page.locator('[data-testid="quebra-size"]')).toContainText("Tabuleiro 3×3");
    await expect(page.locator('[data-testid="quebra-tile"]')).toHaveCount(8);
    await expect(page.locator('[data-testid="quebra-hole"]')).toHaveCount(1);

    // Teclado: seta desce a peça acima e a seta oposta restaura o tabuleiro.
    const empty = Number(await arena.getAttribute("data-empty"));
    const row = Math.floor(empty / 3);
    await page.keyboard.press(row > 0 ? "ArrowDown" : "ArrowUp");
    await expect(arena).toHaveAttribute("data-moves", "1");
    await page.keyboard.press(row > 0 ? "ArrowUp" : "ArrowDown");
    await expect(arena).toHaveAttribute("data-moves", "2");

    await playQuebraBoard(page, 0);
    await expect(arena).toHaveAttribute("data-boards", "1");
    await expect(arena).toHaveAttribute("data-moves", "0");
    await expect(arena).toHaveAttribute("data-score", "200");
    await expect(page.locator('[data-testid="quebra-score"]')).toHaveText("200");
    await expect(page.locator('[data-testid="quebra-board"]')).toContainText("Quadro 2");
    await expect(page.locator('[data-testid="quebra-size"]')).toContainText("Tabuleiro 3×3");

    await playQuebraBoard(page, 1);
    await expect(arena).toHaveAttribute("data-boards", "2");
    await expect(page.locator('[data-testid="quebra-score"]')).toHaveText("400");
    await expect(page.locator('[data-testid="quebra-board"]')).toContainText("Quadro 3");
    await expect(arena).toHaveAttribute("data-size", "4");
    await expect(arena).toHaveAttribute("data-move-limit", "64");
    await expect(page.locator('[data-testid="quebra-size"]')).toContainText("Tabuleiro 4×4");
    await expect(page.locator('[data-testid="quebra-tile"]')).toHaveCount(15);
    await expect(page.locator('[data-testid="quebra-hole"]')).toHaveCount(1);

    await playQuebraBoard(page, 2);
    await expect(arena).toHaveAttribute("data-boards", "3");
    await expect(page.locator('[data-testid="quebra-score"]')).toHaveText("800");
    await expect(page.getByText("Meta batida!")).toBeVisible();
    await expect(page.locator('[data-testid="quebra-board"]')).toContainText("Quadro 4");
    await page.waitForTimeout(2_100);

    await page.locator('[data-testid="quebra-finish-button"]').click();
    await expect(page.locator('[data-testid="quebra-finish"]')).toBeVisible();
    await expect(arena).toHaveAttribute("data-status", "finished");
    await expect(arena).toHaveAttribute("data-finish-reason", "manual");
    await expect(page.locator('[data-testid="quebra-final-score"]')).toHaveText("800");
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "quebra_cabeca", score: 800, mistakes: 0 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2_000);
    expect(submissions[0]!.runId).toMatch(/^[0-9a-f-]{8,}$/);
    await expect(page.locator('[data-testid="quebra-reward"]')).toHaveAttribute(
      "data-reward-status",
      "granted",
    );
    await expect(page.locator('[data-testid="quebra-reward"]')).toContainText(
      "Você ganhou 5 faíscas!",
    );
    await expect(page.locator('[data-testid="quebra-loss"]')).toHaveAttribute(
      "data-loss-status",
      "idle",
    );
    await expect(page.locator('[data-testid="quebra-loss"]')).toContainText(
      "Nenhuma faísca perdida",
    );

    // Reinício: zera placar e vidas e permite errar um quadro por limite de jogadas.
    await page.locator('[data-testid="quebra-again"]').click();
    await expect(arena).toHaveAttribute("data-status", "playing");
    await expect(arena).toHaveAttribute("data-score", "0");
    await expect(arena).toHaveAttribute("data-boards", "0");
    await expect(page.locator('[data-testid="quebra-score"]')).toHaveText("0");
    await expect(page.locator('[data-testid="quebra-lives"]')).toHaveAttribute("data-lives", "3");
    await failQuebraBoard(page);
    await expect(arena).toHaveAttribute("data-mistakes", "1");
    await expect(arena).toHaveAttribute("data-moves", "0");
    await expect(arena).toHaveAttribute("data-boards", "0");
    await expect(page.locator('[data-testid="quebra-lives"]')).toHaveAttribute("data-lives", "2");
    await expect(arena).toHaveAttribute("data-status", "playing");
    await page.waitForTimeout(2_100);
    await page.locator('[data-testid="quebra-finish-button"]').click();
    await expect(page.locator('[data-testid="quebra-finish"]')).toBeVisible();
    expect(submissions).toHaveLength(2);
    expect(submissions[1]).toMatchObject({ game: "quebra_cabeca", score: 0, mistakes: 1 });
    expect(submissions[1]!.durationMs).toBeGreaterThanOrEqual(2_000);
    await expect(page.locator('[data-testid="quebra-loss"]')).toHaveAttribute(
      "data-loss-status",
      "charged",
    );
    await expect(page.locator('[data-testid="quebra-loss"]')).toContainText("Perdeu 1 faísca");
    expect(errors).toEqual([]);
  });

  test("cabe na tela de celular, resolve os três quadros até 800 e recebe a faísca", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions: Array<{
      game: string;
      score: number;
      durationMs: number;
      mistakes?: number;
      runId?: string;
    }> = [];
    await mockApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-quebra-smoke.html");
    await expect(page.getByRole("heading", { name: "Quebra-cabeça", exact: true })).toBeVisible();
    await page.evaluate(() => {
      Math.random = () => 0.5;
    });
    await page.locator('[data-testid="quebra-start"]').click();
    const arena = page.locator('[data-testid="quebra-arena"]');
    await expect(arena).toHaveAttribute("data-status", "playing");
    const box = await arena.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(260);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    await expect(page.locator('[data-testid="quebra-finish-button"]')).toBeVisible();
    await expect(page.locator('[data-testid="quebra-moves"]')).toBeVisible();

    await playQuebraBoard(page, 0);
    await expect(page.locator('[data-testid="quebra-score"]')).toHaveText("200");
    await playQuebraBoard(page, 1);
    await expect(page.locator('[data-testid="quebra-score"]')).toHaveText("400");
    await expect(page.locator('[data-testid="quebra-size"]')).toContainText("Tabuleiro 4×4");
    await playQuebraBoard(page, 2);
    await expect(page.locator('[data-testid="quebra-score"]')).toHaveText("800");
    await expect(arena).toHaveAttribute("data-boards", "3");
    await page.waitForTimeout(2_100);
    await page.locator('[data-testid="quebra-finish-button"]').click();
    await expect(page.locator('[data-testid="quebra-finish"]')).toBeVisible();
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "quebra_cabeca", score: 800, mistakes: 0 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(2_000);
    await expect(page.locator('[data-testid="quebra-reward"]')).toHaveAttribute(
      "data-reward-status",
      "granted",
    );
    await expect(page.locator('[data-testid="quebra-loss"]')).toHaveAttribute(
      "data-loss-status",
      "idle",
    );
  });
});

test.describe("Taverna Idle — gerenciamento persistente em navegador real", () => {
  const BASE_STATE: TavernaState = {
    game: "taverna",
    version: 1,
    servidorEm: 1_700_000_000_000,
    ultimaSincronizacao: 1_700_000_000_000,
    moedas: 500,
    moedasPorHora: 236,
    reputacao: 12,
    reputacaoPorHora: 12,
    producaoLimitadaOffline: false,
    melhorias: [
      { id: "mesas", nivel: 2, nivelMax: 25, proximoCusto: 24, producaoPorHora: 120 },
      { id: "cozinha", nivel: 2, nivelMax: 20, proximoCusto: 116, producaoPorHora: 90 },
      { id: "adega", nivel: 20, nivelMax: 20, proximoCusto: null, producaoPorHora: 600 },
    ],
    funcionarios: [
      {
        id: "criado",
        contratado: false,
        custo: 120,
        requisitoMelhoria: null,
        requisitoNivel: null,
        bonusProducaoPercentual: 15,
        bonusReputacaoPorHora: 0,
      },
      {
        id: "cozinheira",
        contratado: false,
        custo: 260,
        requisitoMelhoria: "cozinha",
        requisitoNivel: 2,
        bonusProducaoPercentual: 25,
        bonusReputacaoPorHora: 0,
      },
      {
        id: "bardo",
        contratado: false,
        custo: 600,
        requisitoMelhoria: "mesas",
        requisitoNivel: 3,
        bonusProducaoPercentual: 10,
        bonusReputacaoPorHora: 2,
      },
    ],
    receitas: [
      { id: "sopa_raizes", desbloqueada: true, requisitoCozinha: 1, bonusProducaoPercentual: 5 },
      {
        id: "ensopado_viajante",
        desbloqueada: false,
        requisitoCozinha: 3,
        bonusProducaoPercentual: 5,
      },
      { id: "assado_casa", desbloqueada: false, requisitoCozinha: 5, bonusProducaoPercentual: 5 },
    ],
    dia: "2027-01-02",
    objetivos: [
      {
        id: "melhorias",
        progresso: 1,
        alvo: 2,
        recompensaMf: 2000,
        concluido: false,
        resgatado: false,
      },
      {
        id: "moedas",
        progresso: 300,
        alvo: 300,
        recompensaMf: 2000,
        concluido: true,
        resgatado: false,
      },
      {
        id: "reputacao",
        progresso: 4,
        alvo: 4,
        recompensaMf: 1000,
        concluido: true,
        resgatado: true,
      },
    ],
  };

  test("melhora, contrata, resgata objetivo e atualiza a carteira", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const posted: Array<{ path: string; body: unknown }> = [];
    const shopPurchases: string[] = [];
    let shopOwned: string[] = [];
    let walletBalance = 50000;
    let state: TavernaState = BASE_STATE;

    await page.route("**/api/experiencias/loja/cosmeticos", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            {
              id: "taverna_balcao_carvalho",
              game: "taverna",
              priceMf: 15000,
              name: "Balcao de Carvalho",
            },
            {
              id: "mina_picareta_dourada",
              game: "mina",
              priceMf: 20000,
              name: "Picareta Dourada",
            },
          ],
        }),
      }),
    );
    await page.route("**/api/experiencias/loja/cosmeticos/minhas", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ owned: shopOwned }),
      }),
    );
    await page.route("**/api/experiencias/loja/cosmeticos/*/comprar", async (route) => {
      const parts = new URL(route.request().url()).pathname.split("/");
      const itemId = decodeURIComponent(parts[parts.length - 2] ?? "");
      shopPurchases.push(itemId);
      walletBalance -= 15000;
      shopOwned = [...shopOwned, itemId];
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          item: {
            id: itemId,
            game: "taverna",
            priceMf: 15000,
            name: "Balcao de Carvalho",
          },
          alreadyOwned: false,
          balanceMf: walletBalance,
        }),
      });
    });

    await page.route("**/api/carteira", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          balance: walletBalance,
          escala: 1000,
          cotacaoBrlCents: 10,
          cotacaoBrlMicros: 100,
          chave: "smoke",
          entries: [],
        }),
      }),
    );
    await page.route("**/api/experiencias/taverna", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state),
      }),
    );
    await page.route("**/api/experiencias/taverna/melhorar", async (route) => {
      const body = route.request().postDataJSON() as {
        expectedVersion: number;
        melhoriaId: string;
      };
      posted.push({ path: "melhorar", body });
      state = {
        ...state,
        version: 2,
        moedas: 476,
        moedasPorHora: 291,
        melhorias: state.melhorias.map((item) =>
          item.id === "mesas"
            ? { ...item, nivel: 3, proximoCusto: 38, producaoPorHora: 180 }
            : item,
        ),
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state),
      });
    });
    await page.route("**/api/experiencias/taverna/contratar", async (route) => {
      const body = route.request().postDataJSON() as {
        expectedVersion: number;
        funcionarioId: string;
      };
      posted.push({ path: "contratar", body });
      state = {
        ...state,
        version: 3,
        moedas: 216,
        funcionarios: state.funcionarios.map((item) =>
          item.id === "cozinheira" ? { ...item, contratado: true } : item,
        ),
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state),
      });
    });
    await page.route("**/api/experiencias/taverna/resgatar", async (route) => {
      const body = route.request().postDataJSON() as {
        expectedVersion: number;
        objetivoId: string;
      };
      posted.push({ path: "resgatar", body });
      walletBalance += 2000;
      state = {
        ...state,
        version: 4,
        objetivos: state.objetivos.map((item) =>
          item.id === "moedas" ? { ...item, resgatado: true } : item,
        ),
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ amountMf: 2000, alreadyGranted: false, taverna: state }),
      });
    });

    await page.goto("/e2e/fixture/experiencias-taverna-smoke.html");
    await expect(page.getByRole("heading", { name: "Taverna Idle", exact: true })).toBeVisible();
    await expect(page.locator('a[href="/experiencias"]').first()).toBeVisible();
    const wallet = page.locator('[data-testid="taverna-wallet"]');
    await expect(wallet).toHaveAttribute("href", "/carteira");
    await expect(wallet).toContainText("50 faíscas");
    await expect(page.locator('[data-testid="taverna-moedas"]')).toContainText("500");
    await expect(page.locator('[data-testid="taverna-moedas"]')).toContainText("+236/h");

    const soundOff = page.locator('button[aria-label="Desligar som"]');
    await soundOff.click();
    await expect(page.locator('button[aria-label="Ligar som"]')).toBeVisible();
    await page.locator('button[aria-label="Ligar som"]').click();

    await page.locator('[data-testid="taverna-melhorar-mesas"]').click();
    await expect(page.locator('[data-testid="taverna-melhoria-mesas"]')).toContainText(
      "Nível 3/25",
    );
    await expect(page.locator('[data-testid="taverna-moedas"]')).toContainText("476");

    await page.locator('[data-testid="taverna-contratar-cozinheira"]').click();
    await expect(page.locator('[data-testid="taverna-contratar-cozinheira"]')).toContainText(
      "Contratado",
    );
    await expect(page.locator('[data-testid="taverna-contratar-cozinheira"]')).toBeDisabled();
    await expect(page.locator('[data-testid="taverna-moedas"]')).toContainText("216");

    await page.locator('[data-testid="taverna-resgatar-moedas"]').click();
    await expect(page.locator('[data-testid="taverna-resgatar-moedas"]')).toContainText(
      "Resgatado",
    );
    await expect(page.locator('[data-testid="taverna-resgatar-moedas"]')).toBeDisabled();
    await expect(wallet).toContainText("52 faíscas");

    await expect(page.locator('[data-testid="experiencias-loja"]')).toBeVisible();
    await expect(
      page.locator('[data-testid="experiencias-loja-item-taverna_balcao_carvalho"]'),
    ).toContainText("Balcão de Carvalho");
    await expect(
      page.locator('[data-testid="experiencias-loja-item-taverna_balcao_carvalho"]'),
    ).toContainText("15 faíscas");
    await expect(
      page.locator('[data-testid="experiencias-loja-item-mina_picareta_dourada"]'),
    ).toHaveCount(0);
    await page.locator('[data-testid="experiencias-loja-comprar-taverna_balcao_carvalho"]').click();
    await expect(page.locator('[data-testid="experiencias-loja-success"]')).toContainText(
      "Você adquiriu Balcão de Carvalho!",
    );
    await expect(
      page.locator('[data-testid="experiencias-loja-comprar-taverna_balcao_carvalho"]'),
    ).toContainText("Adquirido");
    await expect(
      page.locator('[data-testid="experiencias-loja-comprar-taverna_balcao_carvalho"]'),
    ).toBeDisabled();
    await expect(wallet).toContainText("37 faíscas");
    expect(shopPurchases).toEqual(["taverna_balcao_carvalho"]);

    expect(posted).toEqual([
      { path: "melhorar", body: { expectedVersion: 1, melhoriaId: "mesas" } },
      { path: "contratar", body: { expectedVersion: 2, funcionarioId: "cozinheira" } },
      { path: "resgatar", body: { expectedVersion: 3, objetivoId: "moedas" } },
    ]);
    expect(errors).toEqual([]);
  });

  test("cabe no celular, respeita bloqueios e mostra conflito ao recarregar", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 390, height: 844 });
    const state: TavernaState = {
      ...BASE_STATE,
      version: 1,
      moedas: 10,
      producaoLimitadaOffline: true,
      melhorias: [
        { id: "mesas", nivel: 2, nivelMax: 25, proximoCusto: 24, producaoPorHora: 120 },
        { id: "cozinha", nivel: 0, nivelMax: 20, proximoCusto: 40, producaoPorHora: 0 },
        { id: "adega", nivel: 20, nivelMax: 20, proximoCusto: null, producaoPorHora: 600 },
      ],
    };
    let stateCalls = 0;
    await page.route("**/api/carteira", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          balance: 0,
          escala: 1000,
          cotacaoBrlCents: 10,
          cotacaoBrlMicros: 100,
          chave: "smoke",
          entries: [],
        }),
      }),
    );
    await page.route("**/api/experiencias/taverna", (route) => {
      stateCalls += 1;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state),
      });
    });
    await page.route("**/api/experiencias/taverna/resgatar", (route) =>
      route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({
          code: "EXPERIENCIA_ESTADO_CONFLITO",
          message: "O estado mudou desde a ultima leitura; recarregue antes de salvar.",
        }),
      }),
    );
    await page.route("**/api/experiencias/loja/cosmeticos", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            {
              id: "taverna_balcao_carvalho",
              game: "taverna",
              priceMf: 15000,
              name: "Balcao de Carvalho",
            },
          ],
        }),
      }),
    );
    await page.route("**/api/experiencias/loja/cosmeticos/minhas", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ owned: [] }),
      }),
    );
    await page.route("**/api/experiencias/loja/cosmeticos/*/comprar", (route) =>
      route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          code: "INSUFFICIENT_SPARKS",
          message: "Faiscas insuficientes.",
        }),
      }),
    );

    await page.goto("/e2e/fixture/experiencias-taverna-smoke.html");
    await expect(page.getByRole("heading", { name: "Taverna Idle", exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    await expect(page.locator('[data-testid="taverna-offline-notice"]')).toContainText(
      "a taverna guardou o limite de 8 h",
    );
    await expect(page.locator('[data-testid="taverna-melhorar-mesas"]')).toBeDisabled();
    await expect(page.locator('[data-testid="taverna-melhorar-adega"]')).toContainText(
      "Nível máximo",
    );
    await expect(page.locator('[data-testid="taverna-contratar-cozinheira"]')).toBeDisabled();
    await expect(page.locator('[data-testid="taverna-contratar-cozinheira"]')).toContainText(
      "Bloqueado",
    );

    await page.locator('[data-testid="taverna-resgatar-moedas"]').click();
    await expect(page.locator('[data-testid="taverna-action-error"]')).toContainText(
      "Sua taverna mudou em outra aba",
    );
    await expect.poll(() => stateCalls).toBeGreaterThanOrEqual(2);

    await page.locator('[data-testid="experiencias-loja-comprar-taverna_balcao_carvalho"]').click();
    await expect(page.locator('[data-testid="experiencias-loja-error"]')).toContainText(
      "Saldo de faíscas insuficiente para esse cosmético.",
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    expect(errors).toEqual([]);
  });
});

test.describe("Mina Infinita — clicker persistente em navegador real", () => {
  const BASE_STATE: MinaState = {
    game: "mina",
    version: 1,
    servidorEm: 1_700_000_000_000,
    ultimaSincronizacao: 1_700_000_000_000,
    minerio: 100,
    minerioPorHora: 180,
    cristais: 0,
    profundidade: 4,
    profundidadeMax: 50,
    poderPorClique: 2,
    bonusPercentual: 100,
    producaoLimitadaOffline: false,
    chefeHp: 0,
    chefeMaxHp: 0,
    melhorias: [
      {
        id: "picareta",
        nivel: 2,
        nivelMax: 20,
        proximoCusto: 23,
        usaCristais: false,
        desbloqueada: true,
        requisitoProfundidade: 0,
        producaoPorHora: 0,
      },
      {
        id: "aprendiz",
        nivel: 0,
        nivelMax: 25,
        proximoCusto: 30,
        usaCristais: false,
        desbloqueada: true,
        requisitoProfundidade: 0,
        producaoPorHora: 0,
      },
      {
        id: "duende",
        nivel: 0,
        nivelMax: 15,
        proximoCusto: 300,
        usaCristais: false,
        desbloqueada: false,
        requisitoProfundidade: 5,
        producaoPorHora: 0,
      },
      {
        id: "forja",
        nivel: 0,
        nivelMax: 10,
        proximoCusto: 1,
        usaCristais: true,
        desbloqueada: true,
        requisitoProfundidade: 0,
        producaoPorHora: 0,
      },
    ],
    reliquias: [],
    marcos: [
      {
        id: "profundidade_5",
        profundidade: 5,
        recompensaMf: 2000,
        alcancado: false,
        resgatado: false,
      },
      {
        id: "profundidade_10",
        profundidade: 10,
        recompensaMf: 3000,
        alcancado: false,
        resgatado: false,
      },
      {
        id: "profundidade_20",
        profundidade: 20,
        recompensaMf: 5000,
        alcancado: false,
        resgatado: false,
      },
    ],
  };

  test("minera em lote, melhora, quebra o chefe, resgata marco e compra cosmético", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const posted: Array<{ path: string; body: Record<string, unknown> }> = [];
    let walletBalance = 50000;
    let shopOwned: string[] = [];
    let state: MinaState = BASE_STATE;

    await page.route("**/api/carteira", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          balance: walletBalance,
          escala: 1000,
          cotacaoBrlCents: 10,
          cotacaoBrlMicros: 100,
          chave: "smoke",
          entries: [],
        }),
      }),
    );
    await page.route("**/api/experiencias/loja/cosmeticos", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            {
              id: "mina_picareta_dourada",
              game: "mina",
              priceMf: 20000,
              name: "Picareta Dourada",
            },
            {
              id: "taverna_balcao_carvalho",
              game: "taverna",
              priceMf: 15000,
              name: "Balcao de Carvalho",
            },
          ],
        }),
      }),
    );
    await page.route("**/api/experiencias/loja/cosmeticos/minhas", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ owned: shopOwned }),
      }),
    );
    await page.route("**/api/experiencias/loja/cosmeticos/*/comprar", async (route) => {
      const parts = new URL(route.request().url()).pathname.split("/");
      const itemId = decodeURIComponent(parts[parts.length - 2] ?? "");
      shopOwned = [...shopOwned, itemId];
      walletBalance -= 20000;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          item: {
            id: itemId,
            game: "mina",
            priceMf: 20000,
            name: "Picareta Dourada",
          },
          alreadyOwned: false,
          balanceMf: walletBalance,
        }),
      });
    });
    await page.route("**/api/experiencias/mina", (route) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(state) }),
    );
    await page.route("**/api/experiencias/mina/minerar", async (route) => {
      const body = route.request().postDataJSON() as { expectedVersion: number; cliques: number };
      posted.push({ path: "minerar", body });
      state = {
        ...state,
        version: state.version + 1,
        minerio: state.minerio + body.cliques * state.poderPorClique,
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state),
      });
    });
    await page.route("**/api/experiencias/mina/melhorar", async (route) => {
      const body = route.request().postDataJSON() as {
        expectedVersion: number;
        melhoriaId: string;
      };
      posted.push({ path: "melhorar", body });
      state = {
        ...state,
        version: state.version + 1,
        minerio: state.minerio - 23,
        poderPorClique: 3,
        melhorias: state.melhorias.map((item) =>
          item.id === "picareta"
            ? { ...item, nivel: 3, proximoCusto: 36, producaoPorHora: 0 }
            : item,
        ),
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state),
      });
    });
    await page.route("**/api/experiencias/mina/escavar", async (route) => {
      const body = route.request().postDataJSON() as { expectedVersion: number };
      posted.push({ path: "escavar", body });
      state = {
        ...state,
        version: state.version + 1,
        minerio: state.minerio - 61,
        chefeHp: 4,
        chefeMaxHp: 4,
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state),
      });
    });
    await page.route("**/api/experiencias/mina/golpear", async (route) => {
      const body = route.request().postDataJSON() as { expectedVersion: number; cliques: number };
      posted.push({ path: "golpear", body });
      const hp = Math.max(0, state.chefeHp - body.cliques * state.poderPorClique);
      state =
        hp === 0
          ? {
              ...state,
              version: state.version + 1,
              chefeHp: 0,
              chefeMaxHp: 0,
              profundidade: 5,
              cristais: 1,
              bonusPercentual: 105,
              reliquias: ["reliquia_5"],
              marcos: state.marcos.map((marco) =>
                marco.id === "profundidade_5" ? { ...marco, alcancado: true } : marco,
              ),
            }
          : { ...state, version: state.version + 1, chefeHp: hp };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state),
      });
    });
    await page.route("**/api/experiencias/mina/resgatar", async (route) => {
      const body = route.request().postDataJSON() as { expectedVersion: number; marcoId: string };
      posted.push({ path: "resgatar", body });
      walletBalance += 2000;
      state = {
        ...state,
        version: state.version + 1,
        marcos: state.marcos.map((marco) =>
          marco.id === "profundidade_5" ? { ...marco, resgatado: true } : marco,
        ),
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ amountMf: 2000, alreadyGranted: false, mina: state }),
      });
    });

    await page.goto("/e2e/fixture/experiencias-mina-smoke.html");
    await expect(page.getByRole("heading", { name: "Mina Infinita", exact: true })).toBeVisible();
    const wallet = page.locator('[data-testid="mina-wallet"]');
    await expect(wallet).toHaveAttribute("href", "/carteira");
    await expect(wallet).toContainText("50 faíscas");
    const ore = page.locator('[data-testid="mina-minerio"]');
    await expect(ore).toContainText("100");

    const mineButton = page.locator('[data-testid="mina-minerar"]');
    await mineButton.click();
    await mineButton.click();
    await mineButton.click();
    await expect(ore).toContainText("106");
    const minePosts = posted.filter((item) => item.path === "minerar");
    expect(minePosts.reduce((total, item) => total + Number(item.body.cliques), 0)).toBe(3);

    await page.locator('[data-testid="mina-melhorar-picareta"]').click();
    await expect(page.locator('[data-testid="mina-melhoria-picareta"]')).toContainText(
      "Nível 3/20",
    );
    await expect(ore).toContainText("83");
    await expect(page.getByText("+3 por clique")).toBeVisible();

    await page.locator('[data-testid="mina-escavar"]').click();
    const boss = page.locator('[data-testid="mina-chefe"]');
    await expect(boss).toContainText("Chefe do andar 5");
    await expect(boss).toContainText("4 / 4 de dureza");
    await expect(page.locator('[data-testid="mina-escavar"]')).toBeDisabled();
    await expect(page.locator('[data-testid="mina-escavar"]')).toContainText(
      "Quebre o chefe primeiro",
    );

    const hitButton = page.locator('[data-testid="mina-golpear"]');
    await hitButton.click();
    await hitButton.click();
    await expect(page.locator('[data-testid="mina-reliquias"]')).toContainText(
      "Relíquia do andar 5",
    );
    await expect(page.locator('[data-testid="mina-chefe"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="mina-cristais"]')).toContainText("1");
    await expect(page.locator('[data-testid="mina-profundidade"]')).toContainText(
      "Profundidade 5/50",
    );

    const claim = page.locator('[data-testid="mina-resgatar-profundidade_5"]');
    await expect(claim).toBeEnabled();
    await claim.click();
    await expect(claim).toContainText("Resgatado");
    await expect(claim).toBeDisabled();
    await expect(wallet).toContainText("52 faíscas");

    const shopItem = page.locator('[data-testid="experiencias-loja-item-mina_picareta_dourada"]');
    await expect(shopItem).toContainText("Picareta Dourada");
    await expect(shopItem).toContainText("20 faíscas");
    await expect(
      page.locator('[data-testid="experiencias-loja-item-taverna_balcao_carvalho"]'),
    ).toHaveCount(0);
    await page.locator('[data-testid="experiencias-loja-comprar-mina_picareta_dourada"]').click();
    await expect(page.locator('[data-testid="experiencias-loja-success"]')).toContainText(
      "Você adquiriu Picareta Dourada!",
    );
    await expect(
      page.locator('[data-testid="experiencias-loja-comprar-mina_picareta_dourada"]'),
    ).toContainText("Adquirido");
    await expect(wallet).toContainText("32 faíscas");

    expect(posted.map((item) => item.body.expectedVersion)).toEqual(
      posted.map((_, index) => index + 1),
    );
    expect(posted.map((item) => item.path)).toContain("melhorar");
    expect(posted.map((item) => item.path)).toContain("escavar");
    expect(posted.map((item) => item.path)).toContain("golpear");
    expect(posted.map((item) => item.path)).toContain("resgatar");
    expect(errors).toEqual([]);
  });

  test("cabe no celular, minera, mostra bloqueio do duende e erro de minério", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 390, height: 844 });
    let state: MinaState = {
      ...BASE_STATE,
      version: 1,
      minerio: 100,
      minerioPorHora: 0,
      poderPorClique: 1,
      profundidade: 0,
      melhorias: BASE_STATE.melhorias.map((item) =>
        item.id === "picareta"
          ? { ...item, nivel: 1, proximoCusto: 15 }
          : item.id === "aprendiz"
            ? { ...item, proximoCusto: 30 }
            : item,
      ),
    };
    await page.route("**/api/carteira", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          balance: 0,
          escala: 1000,
          cotacaoBrlCents: 10,
          cotacaoBrlMicros: 100,
          chave: "smoke",
          entries: [],
        }),
      }),
    );
    await page.route("**/api/experiencias/loja/cosmeticos", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            {
              id: "mina_picareta_dourada",
              game: "mina",
              priceMf: 20000,
              name: "Picareta Dourada",
            },
          ],
        }),
      }),
    );
    await page.route("**/api/experiencias/loja/cosmeticos/minhas", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ owned: ["mina_picareta_dourada"] }),
      }),
    );
    await page.route("**/api/experiencias/mina", (route) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(state) }),
    );
    await page.route("**/api/experiencias/mina/minerar", async (route) => {
      const body = route.request().postDataJSON() as { expectedVersion: number; cliques: number };
      state = {
        ...state,
        version: state.version + 1,
        minerio: state.minerio + body.cliques * state.poderPorClique,
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state),
      });
    });
    await page.route("**/api/experiencias/mina/melhorar", (route) =>
      route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          code: "MINA_MINERIO_INSUFICIENTE",
          message: "Minerio insuficiente.",
        }),
      }),
    );

    await page.goto("/e2e/fixture/experiencias-mina-smoke.html");
    await expect(page.getByRole("heading", { name: "Mina Infinita", exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    const ore = page.locator('[data-testid="mina-minerio"]');
    await expect(ore).toContainText("100");
    await page.locator('[data-testid="mina-minerar"]').click();
    await expect(ore).toContainText("101");

    await page.locator('[data-testid="mina-melhorar-picareta"]').click();
    await expect(page.locator('[data-testid="mina-action-error"]')).toContainText(
      "Minério insuficiente para essa ação.",
    );
    await expect(page.locator('[data-testid="mina-melhoria-duende"]')).toContainText(
      "Exige profundidade 5",
    );
    await expect(page.locator('[data-testid="mina-melhorar-duende"]')).toBeDisabled();

    const shopBuy = page.locator('[data-testid="experiencias-loja-comprar-mina_picareta_dourada"]');
    await expect(shopBuy).toContainText("Adquirido");
    await expect(shopBuy).toBeDisabled();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    expect(errors).toEqual([]);
  });
});

test.describe("Crônicas de Énóis — RPG persistente em navegador real", () => {
  const zonasBase: CronicasState["zonas"] = [
    {
      id: "clareira",
      desbloqueada: true,
      chefeDerrotado: false,
      requisitoChefeId: null,
      chefeId: "guardiao_clareira",
    },
    {
      id: "bosque",
      desbloqueada: false,
      chefeDerrotado: false,
      requisitoChefeId: "guardiao_clareira",
      chefeId: "loba_alfa",
    },
    {
      id: "ruinas",
      desbloqueada: false,
      chefeDerrotado: false,
      requisitoChefeId: "loba_alfa",
      chefeId: "golem_escoria",
    },
    {
      id: "forja",
      desbloqueada: false,
      chefeDerrotado: false,
      requisitoChefeId: "golem_escoria",
      chefeId: "senhor_forja",
    },
  ];

  const estadoInicial = (): CronicasState => ({
    game: "cronicas",
    version: 1,
    servidorEm: 1_700_000_000_000,
    classe: null,
    iniciado: false,
    nivel: 1,
    nivelMax: 20,
    xp: 0,
    xpProximo: 40,
    pontosAtributo: 0,
    atributos: { forca: 0, agilidade: 0, intelecto: 0, vitalidade: 0 },
    hp: 0,
    hpMax: 0,
    mp: 0,
    mpMax: 0,
    ataque: 0,
    defesa: 0,
    criticoPercent: 0,
    esquivaPercent: 0,
    ouro: 0,
    equipamento: { arma: null, armadura: null, acessorio: null },
    inventario: [],
    habilidades: [],
    zonas: zonasBase,
    expedicao: null,
    veneno: null,
    missoes: [
      {
        id: "principal_guardiao",
        tipo: "principal",
        progresso: 1,
        alvo: 1,
        concluida: true,
        resgatada: false,
        recompensaOuro: 30,
        recompensaItemId: "pocao_pequena",
        recompensaItemQtd: 1,
      },
    ],
    conquistas: [
      { id: "conquista_guardiao", recompensaMf: 2000, alcancada: true, resgatada: false },
    ],
    receitas: [],
    loja: [{ id: "pocao_pequena", precoOuro: 8 }],
    diaria: {
      dia: "2027-01-10",
      abates: 3,
      alvo: 3,
      concluida: true,
      resgatada: false,
      recompensaMf: 1000,
    },
    log: [],
  });

  const iniciarGuerreiro = (base: CronicasState): CronicasState => ({
    ...base,
    version: base.version + 1,
    classe: "guerreiro",
    iniciado: true,
    nivel: 1,
    xp: 0,
    xpProximo: 40,
    pontosAtributo: 0,
    atributos: { forca: 6, agilidade: 3, intelecto: 2, vitalidade: 6 },
    hp: 38,
    hpMax: 38,
    mp: 9,
    mpMax: 9,
    ataque: 10,
    defesa: 3,
    criticoPercent: 11,
    esquivaPercent: 3,
    ouro: 20,
    equipamento: { arma: "arma_graveto", armadura: null, acessorio: null },
    inventario: [{ id: "pocao_pequena", qtd: 2 }],
    habilidades: [{ id: "golpe_firme", custoMp: 3 }],
    log: [
      {
        tipo: "inicio",
        alvo: "jogador",
        valor: 0,
        valorSecundario: 0,
        critico: false,
        esquiva: false,
        ref: "guerreiro",
      },
    ],
  });

  function criarServidorCronicas(inicial: CronicasState) {
    let state = inicial;
    let walletBalance = 50000;
    let owned: string[] = [];
    const posted: Array<{ path: string; body: Record<string, unknown> }> = [];
    async function instalar(page: import("@playwright/test").Page) {
      await page.route("**/api/carteira", (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            balance: walletBalance,
            escala: 1000,
            cotacaoBrlCents: 10,
            cotacaoBrlMicros: 100,
            chave: "smoke",
            entries: [],
          }),
        }),
      );
      await page.route("**/api/experiencias/loja/cosmeticos", (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            items: [
              {
                id: "cronicas_estandarte_enoys",
                game: "cronicas",
                priceMf: 15000,
                name: "Estandarte das Cronicas",
              },
              {
                id: "taverna_balcao_carvalho",
                game: "taverna",
                priceMf: 15000,
                name: "Balcao de Carvalho",
              },
            ],
          }),
        }),
      );
      await page.route("**/api/experiencias/loja/cosmeticos/minhas", (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ owned }),
        }),
      );
      await page.route("**/api/experiencias/loja/cosmeticos/*/comprar", async (route) => {
        const parts = new URL(route.request().url()).pathname.split("/");
        const itemId = decodeURIComponent(parts[parts.length - 2] ?? "");
        owned = [...owned, itemId];
        walletBalance -= 15000;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            item: {
              id: "cronicas_estandarte_enoys",
              game: "cronicas",
              priceMf: 15000,
              name: "Estandarte das Cronicas",
            },
            alreadyOwned: false,
            balanceMf: walletBalance,
          }),
        });
      });
      await page.route("**/api/experiencias/cronicas", (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state),
        }),
      );
      await page.route("**/api/experiencias/cronicas/iniciar", async (route) => {
        const body = route.request().postDataJSON() as { expectedVersion: number; classe: string };
        posted.push({ path: "iniciar", body });
        if (body.expectedVersion !== state.version) {
          await route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({ code: "EXPERIENCIA_ESTADO_CONFLITO", message: "conflito" }),
          });
          return;
        }
        state = iniciarGuerreiro(state);
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state),
        });
      });
      await page.route("**/api/experiencias/cronicas/descansar", async (route) => {
        const body = route.request().postDataJSON() as { expectedVersion: number };
        posted.push({ path: "descansar", body });
        state = {
          ...state,
          version: state.version + 1,
          hp: state.hpMax,
          mp: state.mpMax,
          log: [
            {
              tipo: "descanso",
              alvo: "jogador",
              valor: 0,
              valorSecundario: 0,
              critico: false,
              esquiva: false,
              ref: null,
            },
          ],
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state),
        });
      });
      await page.route("**/api/experiencias/cronicas/missao/resgatar", async (route) => {
        const body = route.request().postDataJSON() as {
          expectedVersion: number;
          missaoId: string;
        };
        posted.push({ path: "missao", body });
        state = {
          ...state,
          version: state.version + 1,
          ouro: state.ouro + 30,
          inventario: state.inventario.map((item) =>
            item.id === "pocao_pequena" ? { ...item, qtd: item.qtd + 1 } : item,
          ),
          missoes: state.missoes.map((missao) => ({ ...missao, resgatada: true })),
          log: [],
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            alreadyGranted: false,
            ouroGanho: 30,
            itemId: "pocao_pequena",
            itemQtd: 1,
            cronicas: state,
          }),
        });
      });
      await page.route("**/api/experiencias/cronicas/conquista/resgatar", async (route) => {
        const body = route.request().postDataJSON() as {
          expectedVersion: number;
          conquistaId: string;
        };
        posted.push({ path: "conquista", body });
        walletBalance += 2000;
        state = {
          ...state,
          version: state.version + 1,
          conquistas: state.conquistas.map((conquista) => ({ ...conquista, resgatada: true })),
          log: [],
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ amountMf: 2000, alreadyGranted: false, cronicas: state }),
        });
      });
      await page.route("**/api/experiencias/cronicas/diaria/resgatar", async (route) => {
        const body = route.request().postDataJSON() as { expectedVersion: number };
        posted.push({ path: "diaria", body });
        walletBalance += 1000;
        state = {
          ...state,
          version: state.version + 1,
          diaria: { ...state.diaria, resgatada: true },
          log: [],
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ amountMf: 1000, alreadyGranted: false, cronicas: state }),
        });
      });
      await page.route("**/api/experiencias/cronicas/expedicao/iniciar", async (route) => {
        const body = route.request().postDataJSON() as {
          expectedVersion: number;
          zona: string;
          apostaOuro: number;
          confirmarRisco: boolean;
        };
        posted.push({ path: "expedicao", body });
        const aposta = Number(body.apostaOuro ?? 0);
        if (aposta > 0 && body.confirmarRisco !== true) {
          await route.fulfill({
            status: 400,
            contentType: "application/json",
            body: JSON.stringify({ code: "CRONICAS_RISCO_NAO_CONFIRMADO", message: "risco" }),
          });
          return;
        }
        state = {
          ...state,
          version: state.version + 1,
          ouro: state.ouro - aposta,
          expedicao: {
            zona: "clareira",
            passo: 1,
            totalPassos: 4,
            chefe: false,
            apostaOuro: aposta,
            inimigo: {
              id: "slime_verde",
              hp: 16,
              hpMax: 16,
              ataque: 5,
              defesa: 0,
              comportamento: "basico",
              intencao: "ataque",
              turno: 0,
              enfurecido: false,
              esquivo: false,
            },
          },
          log: [
            {
              tipo: "expedicao",
              alvo: "jogador",
              valor: aposta,
              valorSecundario: 0,
              critico: false,
              esquiva: false,
              ref: "clareira",
            },
            {
              tipo: "encontro",
              alvo: "inimigo",
              valor: 0,
              valorSecundario: 0,
              critico: false,
              esquiva: false,
              ref: "slime_verde",
            },
          ],
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state),
        });
      });
      await page.route("**/api/experiencias/cronicas/acao", async (route) => {
        const body = route.request().postDataJSON() as { expectedVersion: number; acao: string };
        posted.push({ path: `acao:${body.acao}`, body });
        const exp = state.expedicao;
        if (!exp) {
          await route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({ code: "CRONICAS_SEM_EXPEDICAO", message: "sem expedicao" }),
          });
          return;
        }
        if (body.acao === "fugir") {
          state = {
            ...state,
            version: state.version + 1,
            expedicao: null,
            log: [
              {
                tipo: "fuga",
                alvo: "jogador",
                valor: 0,
                valorSecundario: 0,
                critico: false,
                esquiva: false,
                ref: "clareira",
              },
            ],
          };
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(state),
          });
          return;
        }
        const danoJogador = Math.max(1, Math.round(5 - state.defesa));
        const danoDefendido = Math.max(1, Math.round(danoJogador * 0.4));
        const log: CronicasState["log"] = [];
        if (body.acao === "defender") {
          const dano = danoDefendido;
          log.push(
            {
              tipo: "defesa",
              alvo: "jogador",
              valor: 0,
              valorSecundario: 0,
              critico: false,
              esquiva: false,
              ref: null,
            },
            {
              tipo: "dano",
              alvo: "jogador",
              valor: dano,
              valorSecundario: 0,
              critico: false,
              esquiva: false,
              ref: "inimigo",
            },
          );
          state = {
            ...state,
            version: state.version + 1,
            hp: Math.max(0, state.hp - dano),
            expedicao: { ...exp, inimigo: { ...exp.inimigo, turno: exp.inimigo.turno + 1 } },
            log,
          };
        } else {
          const dano = Math.max(1, state.ataque - exp.inimigo.defesa);
          const hpInimigo = Math.max(0, exp.inimigo.hp - dano);
          log.push({
            tipo: "dano",
            alvo: "inimigo",
            valor: dano,
            valorSecundario: 0,
            critico: false,
            esquiva: false,
            ref: "ataque",
          });
          if (hpInimigo === 0) {
            log.push({
              tipo: "vitoria",
              alvo: "inimigo",
              valor: 12,
              valorSecundario: 3,
              critico: false,
              esquiva: false,
              ref: exp.inimigo.id,
            });
            const proximoPasso = exp.passo + 1;
            const proximoInimigo = {
              ...exp.inimigo,
              id: "javali_bravo" as const,
              hp: 22,
              hpMax: 22,
              ataque: 7,
              defesa: 1,
              comportamento: "investida" as const,
              intencao: "ataque" as const,
              turno: 0,
            };
            log.push({
              tipo: "encontro",
              alvo: "inimigo",
              valor: 0,
              valorSecundario: 0,
              critico: false,
              esquiva: false,
              ref: "javali_bravo",
            });
            state = {
              ...state,
              version: state.version + 1,
              ouro: state.ouro + 3,
              xp: state.xp + 12,
              expedicao: { ...exp, passo: proximoPasso, inimigo: proximoInimigo },
              log,
            };
          } else {
            log.push({
              tipo: "dano",
              alvo: "jogador",
              valor: danoJogador,
              valorSecundario: 0,
              critico: false,
              esquiva: false,
              ref: "inimigo",
            });
            state = {
              ...state,
              version: state.version + 1,
              hp: Math.max(0, state.hp - danoJogador),
              expedicao: { ...exp, inimigo: { ...exp.inimigo, hp: hpInimigo, turno: 1 } },
              log,
            };
          }
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state),
        });
      });
    }
    return { instalar, posted };
  }

  test("joga no desktop: escolhe classe, resgata recompensas, aposta, luta em turnos, foge e compra cosmético", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const servidor = criarServidorCronicas(estadoInicial());
    await servidor.instalar(page);

    await page.goto("/e2e/fixture/experiencias-cronicas-smoke.html");
    await expect(
      page.getByRole("heading", { name: "Crônicas de Énóis", exact: true }),
    ).toBeVisible();
    await expect(page.locator('[data-testid="cronicas-wallet"]')).toHaveAttribute(
      "href",
      "/carteira",
    );
    await expect(page.locator('[data-testid="cronicas-wallet-label"]')).toHaveText("50 faíscas");

    await page.locator('[data-testid="cronicas-iniciar-guerreiro"]').click();
    await expect(page.locator('[data-testid="cronicas-hero"]')).toBeVisible();
    await expect(page.locator('[data-testid="cronicas-nivel"]')).toContainText("Nível 1/20");
    await expect(page.locator('[data-testid="cronicas-ataque"]')).toContainText("10");

    await page.locator('[data-testid="cronicas-descansar"]').click();
    await expect(page.locator('[data-testid="cronicas-ultimo-evento"]')).toContainText(
      "Você descansou no acampamento",
    );

    await page.locator('[data-testid="cronicas-resgatar-missao-principal_guardiao"]').click();
    await expect(page.locator('[data-testid="cronicas-ouro"]')).toContainText("50 de ouro");
    await expect(
      page.locator('[data-testid="cronicas-resgatar-missao-principal_guardiao"]'),
    ).toContainText("Missão resgatada");

    await page.locator('[data-testid="cronicas-resgatar-conquista-conquista_guardiao"]').click();
    await expect(page.locator('[data-testid="cronicas-wallet-label"]')).toHaveText("52 faíscas");
    await page.locator('[data-testid="cronicas-diaria-resgatar"]').click();
    await expect(page.locator('[data-testid="cronicas-wallet-label"]')).toHaveText("53 faíscas");

    await page.locator('[data-testid="cronicas-aposta-clareira"]').fill("10");
    const iniciar = page.locator('[data-testid="cronicas-iniciar-expedicao-clareira"]');
    await expect(iniciar).toBeDisabled();
    await expect(page.locator('[data-testid="cronicas-aposta-erro-clareira"]')).toContainText(
      "Marque a confirmação de risco",
    );
    await page.locator('[data-testid="cronicas-confirmar-risco-clareira"]').check();
    await expect(iniciar).toBeEnabled();
    await iniciar.click();

    await expect(page.locator('[data-testid="cronicas-combate"]')).toBeVisible();
    await expect(page.locator('[data-testid="cronicas-inimigo-nome"]')).toHaveText("Slime Verde");
    await expect(page.locator('[data-testid="cronicas-combate"]')).toContainText(
      "Aposta em jogo: 10 de ouro",
    );
    await expect(page.locator('[data-testid="cronicas-ouro"]')).toContainText("40 de ouro");

    await page.locator('[data-testid="cronicas-acao-atacar"]').click();
    await expect(page.locator('[data-testid="cronicas-inimigo-hp"]')).toHaveText("6 / 16");
    await expect(page.locator('[data-testid="cronicas-log"]')).toContainText(
      "Você ataca Slime Verde e causa 10 de dano.",
    );
    await page.locator('[data-testid="cronicas-acao-defender"]').click();
    await expect(page.locator('[data-testid="cronicas-log"]')).toContainText("Você se defende");
    await expect(page.locator('[data-testid="cronicas-hp"]')).toContainText("35 / 38");

    await page.locator('[data-testid="cronicas-acao-atacar"]').click();
    await expect(page.locator('[data-testid="cronicas-inimigo-nome"]')).toHaveText("Javali Bravo");
    await expect(page.locator('[data-testid="cronicas-combate-passo"]')).toHaveText(
      "Encontro 2 de 4",
    );
    await expect(page.locator('[data-testid="cronicas-ouro"]')).toContainText("43 de ouro");
    await expect(page.locator('[data-testid="cronicas-log"]')).toContainText(
      "Você venceu Slime Verde!",
    );

    await page.locator('[data-testid="cronicas-acao-fugir"]').click();
    await expect(page.locator('[data-testid="cronicas-combate"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="cronicas-ultimo-evento"]')).toContainText(
      "Você fugiu da expedição.",
    );

    const estandarte = page.locator(
      '[data-testid="experiencias-loja-item-cronicas_estandarte_enoys"]',
    );
    await expect(estandarte).toContainText("Estandarte das Crônicas");
    await expect(estandarte).toContainText("15 faíscas");
    await expect(
      page.locator('[data-testid="experiencias-loja-item-taverna_balcao_carvalho"]'),
    ).toHaveCount(0);
    await page
      .locator('[data-testid="experiencias-loja-comprar-cronicas_estandarte_enoys"]')
      .click();
    await expect(page.locator('[data-testid="experiencias-loja-success"]')).toContainText(
      "Você adquiriu Estandarte das Crônicas!",
    );
    await expect(page.locator('[data-testid="cronicas-wallet-label"]')).toHaveText("38 faíscas");

    const versoes = servidor.posted.map((item) => Number(item.body.expectedVersion));
    expect(versoes).toEqual(versoes.map((_, index) => index + 1));
    expect(servidor.posted.map((item) => item.path)).toEqual([
      "iniciar",
      "descansar",
      "missao",
      "conquista",
      "diaria",
      "expedicao",
      "acao:atacar",
      "acao:defender",
      "acao:atacar",
      "acao:fugir",
    ]);
    const expedicao = servidor.posted.find((item) => item.path === "expedicao");
    expect(expedicao?.body.apostaOuro).toBe(10);
    expect(expedicao?.body.confirmarRisco).toBe(true);
    expect(errors).toEqual([]);
  });

  test("cabe no celular, luta com erro de conflito e foge sem overflow", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 390, height: 844 });
    const servidor = criarServidorCronicas(iniciarGuerreiro(estadoInicial()));
    let conflitos = 0;
    await servidor.instalar(page);
    await page.route("**/api/experiencias/cronicas/acao", async (route) => {
      const body = route.request().postDataJSON() as { acao: string };
      if (body.acao === "atacar" && conflitos === 0) {
        conflitos += 1;
        await route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({
            code: "EXPERIENCIA_ESTADO_CONFLITO",
            message: "estado velho",
          }),
        });
        return;
      }
      await route.fallback();
    });

    await page.goto("/e2e/fixture/experiencias-cronicas-smoke.html");
    await expect(
      page.getByRole("heading", { name: "Crônicas de Énóis", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);

    await page.locator('[data-testid="cronicas-iniciar-expedicao-clareira"]').click();
    await expect(page.locator('[data-testid="cronicas-combate"]')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);

    await page.locator('[data-testid="cronicas-acao-atacar"]').click();
    await expect(page.locator('[data-testid="cronicas-action-error"]')).toContainText(
      "Suas Crônicas mudaram em outra aba",
    );
    await expect(page.locator('[data-testid="cronicas-combate"]')).toBeVisible();

    await page.locator('[data-testid="cronicas-acao-atacar"]').click();
    await expect(page.locator('[data-testid="cronicas-inimigo-hp"]')).toHaveText("6 / 16");
    await expect(page.locator('[data-testid="cronicas-acao-fugir"]')).toBeEnabled();
    await page.locator('[data-testid="cronicas-acao-fugir"]').click();
    await expect(page.locator('[data-testid="cronicas-combate"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="cronicas-hero"]')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    expect(errors).toEqual([]);
  });
});

test.describe("Última Fortaleza — tower defense persistente em navegador real", () => {
  const caminhoVau = [
    [0, 1],
    [1, 1],
    [2, 1],
    [3, 1],
    [3, 2],
    [3, 3],
    [3, 4],
    [3, 5],
    [2, 5],
    [1, 5],
    [1, 6],
    [1, 7],
    [2, 7],
    [3, 7],
    [4, 7],
    [5, 7],
    [5, 6],
    [5, 5],
    [5, 4],
    [5, 3],
    [5, 2],
    [5, 1],
    [6, 1],
    [7, 1],
    [8, 1],
  ].map(([x, y]) => ({ x: x ?? 0, y: y ?? 0 }));

  const estadoInicial = (): FortalezaState => ({
    game: "fortaleza",
    version: 1,
    servidorEm: 1_700_000_000_000,
    situacao: "ocioso",
    partida: null,
    ultimoResultado: null,
    mapas: [
      {
        id: "vau_do_rio",
        ondas: 12,
        vidaBase: 20,
        ouroBase: 120,
        colunas: 9,
        linhas: 9,
        caminho: caminhoVau,
      },
      {
        id: "serpentina",
        ondas: 14,
        vidaBase: 18,
        ouroBase: 130,
        colunas: 9,
        linhas: 9,
        caminho: caminhoVau,
      },
      {
        id: "ultima_muralha",
        ondas: 15,
        vidaBase: 16,
        ouroBase: 140,
        colunas: 9,
        linhas: 9,
        caminho: caminhoVau,
      },
    ],
    desafio: {
      dia: "2027-01-10",
      mapa: "serpentina",
      dificuldade: "normal",
      ondas: 8,
      entradaMf: 1000,
      premioMf: 2000,
      entradaPaga: false,
      venceu: false,
      resgatado: false,
    },
    conquistas: [
      { id: "conquista_onda_10", recompensaMf: 1000, alcancada: false, resgatada: false },
      { id: "conquista_vitoria_vau", recompensaMf: 2000, alcancada: false, resgatada: false },
      {
        id: "conquista_vitoria_serpentina",
        recompensaMf: 2000,
        alcancada: false,
        resgatada: false,
      },
      {
        id: "conquista_vitoria_muralha",
        recompensaMf: 2000,
        alcancada: false,
        resgatada: false,
      },
      { id: "conquista_lenda", recompensaMf: 1000, alcancada: false, resgatada: false },
    ],
    melhorOnda: 0,
  });

  function torreMontada(
    id: number,
    tipo: FortalezaTorre["tipo"],
    x: number,
    y: number,
    nivel: number,
  ): FortalezaTorre {
    if (tipo === "estandarte") {
      return {
        id,
        tipo,
        x,
        y,
        nivel,
        nivelMax: 3,
        especializacao: null,
        custoMelhoria: 55,
        custoEspecializacao: null,
        especializacoesDisponiveis: [],
        dano: 0,
        tipoDano: "suporte",
        cadenciaTicks: 0,
        alcance: 25,
        areaRaio: 0,
        slowPercent: 0,
        bonusDanoPercent: 20,
        bonusCadenciaPercent: 0,
        vendaValor: 42,
      };
    }
    const dano = tipo === "arqueira" ? ([14, 19, 25][nivel - 1] ?? 14) : 26;
    const cadencia = tipo === "arqueira" ? ([8, 8, 7][nivel - 1] ?? 8) : 20;
    const custoBase = tipo === "arqueira" ? 50 : tipo === "morteiro" ? 80 : 60;
    const investido = custoBase + (nivel > 1 ? 45 : 0);
    return {
      id,
      tipo,
      x,
      y,
      nivel,
      nivelMax: 3,
      especializacao: null,
      custoMelhoria: nivel < 3 ? ([45, 70][nivel - 1] ?? 70) : null,
      custoEspecializacao: nivel >= 3 ? 85 : null,
      especializacoesDisponiveis: [],
      dano,
      tipoDano: tipo === "gelo" ? "magico" : "fisico",
      cadenciaTicks: cadencia,
      alcance: tipo === "arqueira" ? 26 + (nivel - 1) : 34,
      areaRaio: tipo === "morteiro" ? 12 : tipo === "gelo" ? 14 : 0,
      slowPercent: tipo === "gelo" ? 35 : 0,
      bonusDanoPercent: 0,
      bonusCadenciaPercent: 0,
      vendaValor: Math.round(investido * 0.6),
    };
  }

  function criarServidorFortaleza(
    opcoes: {
      ondasCampanha?: number;
      primeiraTorreErro?: boolean;
      primeiraOndaDerrota?: boolean;
    } = {},
  ) {
    let state = estadoInicial();
    let walletBalance = 50000;
    let owned: string[] = [];
    const ranking: FortalezaRankingEntry[] = [];
    const posted: Array<{ path: string; body: Record<string, unknown> }> = [];
    let torreErroPendente = opcoes.primeiraTorreErro === true;
    let ondaDerrotaPendente = opcoes.primeiraOndaDerrota === true;
    const ondasCampanha = opcoes.ondasCampanha ?? 2;

    async function instalar(page: import("@playwright/test").Page) {
      await page.route("**/api/carteira", (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            balance: walletBalance,
            escala: 1000,
            cotacaoBrlCents: 10,
            cotacaoBrlMicros: 100,
            chave: "smoke",
            entries: [],
          }),
        }),
      );
      await page.route("**/api/experiencias/loja/cosmeticos", (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            items: [
              {
                id: "fortaleza_muralha_rubi",
                game: "fortaleza",
                priceMf: 15000,
                name: "Muralha Rubi",
              },
              {
                id: "taverna_balcao_carvalho",
                game: "taverna",
                priceMf: 15000,
                name: "Balcao de Carvalho",
              },
            ],
          }),
        }),
      );
      await page.route("**/api/experiencias/loja/cosmeticos/minhas", (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ owned }),
        }),
      );
      await page.route("**/api/experiencias/loja/cosmeticos/*/comprar", async (route) => {
        const parts = new URL(route.request().url()).pathname.split("/");
        const itemId = decodeURIComponent(parts[parts.length - 2] ?? "");
        owned = [...owned, itemId];
        walletBalance -= 15000;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            item: {
              id: "fortaleza_muralha_rubi",
              game: "fortaleza",
              priceMf: 15000,
              name: "Muralha Rubi",
            },
            alreadyOwned: false,
            balanceMf: walletBalance,
          }),
        });
      });
      await page.route("**/api/experiencias/fortaleza/ranking?*", async (route) => {
        const url = new URL(route.request().url());
        const mapa = url.searchParams.get("mapa") ?? "vau_do_rio";
        const dificuldade = url.searchParams.get("dificuldade") ?? "normal";
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            mapa,
            dificuldade,
            entries: ranking.filter(
              (entry) => mapa === "vau_do_rio" && dificuldade === "normal" && entry.pontuacao > 0,
            ),
          }),
        });
      });
      await page.route("**/api/experiencias/fortaleza", (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state),
        }),
      );
      await page.route("**/api/experiencias/fortaleza/partida", async (route) => {
        const body = route.request().postDataJSON() as {
          expectedVersion: number;
          mapa: "vau_do_rio" | "serpentina" | "ultima_muralha";
          dificuldade: "facil" | "normal" | "dificil";
        };
        posted.push({ path: "partida", body });
        const mapa = state.mapas.find((item) => item.id === body.mapa) ?? state.mapas[0]!;
        state = {
          ...state,
          version: state.version + 1,
          situacao: "ativa",
          ultimoResultado: null,
          partida: {
            mapa: mapa.id,
            dificuldade: body.dificuldade,
            modo: "campanha",
            vida: 20,
            vidaMax: 20,
            ouro: 120,
            onda: 0,
            ondasTotais: ondasCampanha,
            proximaOnda: 1,
            pontuacao: 0,
            torres: [],
            entradaPaga: false,
          },
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state),
        });
      });
      await page.route("**/api/experiencias/fortaleza/desafio/iniciar", async (route) => {
        const body = route.request().postDataJSON() as {
          expectedVersion: number;
          entradaFaiscas: number;
          confirmarEntrada: boolean;
        };
        posted.push({ path: "desafio", body });
        if (body.entradaFaiscas === 1 && !body.confirmarEntrada) {
          await route.fulfill({
            status: 400,
            contentType: "application/json",
            body: JSON.stringify({ code: "FORTALEZA_ENTRADA_NAO_CONFIRMADA", message: "confirme" }),
          });
          return;
        }
        if (body.entradaFaiscas === 1 && !state.desafio.entradaPaga) {
          if (walletBalance < 1000) {
            await route.fulfill({
              status: 400,
              contentType: "application/json",
              body: JSON.stringify({
                code: "FORTALEZA_FAISCAS_INSUFICIENTES",
                message: "saldo curto",
              }),
            });
            return;
          }
          walletBalance -= 1000;
          state = { ...state, desafio: { ...state.desafio, entradaPaga: true } };
        }
        const pago = state.desafio.entradaPaga;
        state = {
          ...state,
          version: state.version + 1,
          situacao: "ativa",
          ultimoResultado: null,
          partida: {
            mapa: "serpentina",
            dificuldade: "normal",
            modo: "desafio",
            vida: 18,
            vidaMax: 20,
            ouro: 240,
            onda: 7,
            ondasTotais: 8,
            proximaOnda: 8,
            pontuacao: 600,
            torres: [torreMontada(1, "arqueira", 1, 2, 3)],
            entradaPaga: pago,
          },
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state),
        });
      });
      await page.route("**/api/experiencias/fortaleza/torre", async (route) => {
        const body = route.request().postDataJSON() as {
          expectedVersion: number;
          tipo: "arqueira" | "morteiro" | "gelo" | "estandarte";
          x: number;
          y: number;
        };
        posted.push({ path: "torre", body });
        if (torreErroPendente) {
          torreErroPendente = false;
          await route.fulfill({
            status: 400,
            contentType: "application/json",
            body: JSON.stringify({
              code: "FORTALEZA_OURO_INSUFICIENTE",
              message: "ouro insuficiente",
            }),
          });
          return;
        }
        const p = state.partida;
        if (!p) {
          await route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({ code: "FORTALEZA_SEM_PARTIDA", message: "sem partida" }),
          });
          return;
        }
        if (body.tipo !== "arqueira" || p.ouro < 50) {
          await route.fulfill({
            status: 400,
            contentType: "application/json",
            body: JSON.stringify({
              code: "FORTALEZA_OURO_INSUFICIENTE",
              message: "ouro insuficiente",
            }),
          });
          return;
        }
        const torre = torreMontada(p.torres.length + 1, body.tipo, body.x, body.y, 1);
        state = {
          ...state,
          version: state.version + 1,
          partida: { ...p, ouro: p.ouro - 50, torres: [...p.torres, torre] },
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state),
        });
      });
      await page.route("**/api/experiencias/fortaleza/torre/melhorar", async (route) => {
        const body = route.request().postDataJSON() as { expectedVersion: number; torreId: number };
        posted.push({ path: "melhorar", body });
        const p = state.partida;
        if (!p) return;
        state = {
          ...state,
          version: state.version + 1,
          partida: {
            ...p,
            ouro: p.ouro - 45,
            torres: p.torres.map((torre) =>
              torre.id === body.torreId
                ? torreMontada(torre.id, torre.tipo, torre.x, torre.y, torre.nivel + 1)
                : torre,
            ),
          },
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state),
        });
      });
      await page.route("**/api/experiencias/fortaleza/torre/especializar", async (route) => {
        const body = route.request().postDataJSON() as {
          expectedVersion: number;
          torreId: number;
          especializacao: string;
        };
        posted.push({ path: "especializar", body });
        const p = state.partida;
        if (!p) return;
        state = {
          ...state,
          version: state.version + 1,
          partida: {
            ...p,
            torres: p.torres.map((torre) =>
              torre.id === body.torreId
                ? {
                    ...torre,
                    especializacao: body.especializacao as FortalezaTorre["especializacao"],
                    custoEspecializacao: null,
                    especializacoesDisponiveis: [],
                  }
                : torre,
            ),
          },
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state),
        });
      });
      await page.route("**/api/experiencias/fortaleza/torre/vender", async (route) => {
        const body = route.request().postDataJSON() as { expectedVersion: number; torreId: number };
        posted.push({ path: "vender", body });
        const p = state.partida;
        if (!p) return;
        const vendida = p.torres.find((torre) => torre.id === body.torreId);
        state = {
          ...state,
          version: state.version + 1,
          partida: {
            ...p,
            ouro: p.ouro + (vendida?.vendaValor ?? 0),
            torres: p.torres.filter((torre) => torre.id !== body.torreId),
          },
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state),
        });
      });
      await page.route("**/api/experiencias/fortaleza/abandonar", async (route) => {
        const body = route.request().postDataJSON() as { expectedVersion: number };
        posted.push({ path: "abandonar", body });
        state = {
          ...state,
          version: state.version + 1,
          situacao: "ocioso",
          partida: null,
          ultimoResultado: null,
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state),
        });
      });
      await page.route("**/api/experiencias/fortaleza/onda/iniciar", async (route) => {
        const body = route.request().postDataJSON() as { expectedVersion: number };
        posted.push({ path: "onda", body });
        const p = state.partida;
        if (!p) return;
        const onda = p.onda + 1;
        if (p.modo === "desafio") {
          state = {
            ...state,
            version: state.version + 1,
            situacao: "vitoria",
            partida: null,
            desafio: { ...state.desafio, venceu: true },
            ultimoResultado: {
              mapa: p.mapa,
              dificuldade: p.dificuldade,
              modo: "desafio",
              pontuacao: 820,
              ondas: p.ondasTotais,
              ondasTotais: p.ondasTotais,
              vida: 17,
              vitoria: true,
              recorde: false,
            },
            melhorOnda: Math.max(state.melhorOnda, p.ondasTotais),
          };
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              relatorio: {
                onda,
                abates: 9,
                vazamentos: 1,
                ouroGanho: 120,
                pontuacaoGanha: 220,
                danoTotal: 900,
                curas: 0,
                invocacoes: 1,
                vidaRestante: 17,
                ondaConcluida: true,
                vitoria: true,
                derrota: false,
                eventos: [{ tick: 10, tipo: "abate", ref: "chefe_colosso", valor: 200 }],
              },
              fortaleza: state,
            }),
          });
          return;
        }
        if (ondaDerrotaPendente) {
          ondaDerrotaPendente = false;
          state = {
            ...state,
            version: state.version + 1,
            situacao: "derrota",
            partida: null,
            ultimoResultado: {
              mapa: p.mapa,
              dificuldade: p.dificuldade,
              modo: "campanha",
              pontuacao: 30,
              ondas: 0,
              ondasTotais: p.ondasTotais,
              vida: 0,
              vitoria: false,
              recorde: true,
            },
          };
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              relatorio: {
                onda,
                abates: 2,
                vazamentos: 20,
                ouroGanho: 10,
                pontuacaoGanha: 30,
                danoTotal: 120,
                curas: 0,
                invocacoes: 0,
                vidaRestante: 0,
                ondaConcluida: false,
                vitoria: false,
                derrota: true,
                eventos: [
                  { tick: 18, tipo: "abate", ref: "batedor", valor: 10 },
                  { tick: 40, tipo: "vazamento", ref: "soldado", valor: 1 },
                ],
              },
              fortaleza: state,
            }),
          });
          return;
        }
        if (onda >= p.ondasTotais) {
          state = {
            ...state,
            version: state.version + 1,
            situacao: "vitoria",
            partida: null,
            ultimoResultado: {
              mapa: p.mapa,
              dificuldade: p.dificuldade,
              modo: "campanha",
              pontuacao: 320,
              ondas: p.ondasTotais,
              ondasTotais: p.ondasTotais,
              vida: 19,
              vitoria: true,
              recorde: true,
            },
            melhorOnda: Math.max(state.melhorOnda, p.ondasTotais),
            conquistas: state.conquistas.map((conquista) =>
              conquista.id === "conquista_vitoria_vau" && p.mapa === "vau_do_rio"
                ? { ...conquista, alcancada: true }
                : conquista,
            ),
          };
          ranking.splice(0, ranking.length, {
            rank: 1,
            username: "smoke",
            name: "Você",
            pontuacao: 320,
            ondas: p.ondasTotais,
            vitoria: true,
          });
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              relatorio: {
                onda,
                abates: 6,
                vazamentos: 1,
                ouroGanho: 40,
                pontuacaoGanha: 220,
                danoTotal: 450,
                curas: 0,
                invocacoes: 1,
                vidaRestante: 19,
                ondaConcluida: true,
                vitoria: true,
                derrota: false,
                eventos: [
                  { tick: 20, tipo: "abate", ref: "batedor", valor: 10 },
                  { tick: 36, tipo: "invocacao", ref: "batedor", valor: 2 },
                  { tick: 88, tipo: "abate", ref: "chefe_capitao", valor: 150 },
                ],
              },
              fortaleza: state,
            }),
          });
          return;
        }
        state = {
          ...state,
          version: state.version + 1,
          partida: {
            ...p,
            onda,
            proximaOnda: onda + 1,
            ouro: p.ouro + 25,
            pontuacao: p.pontuacao + 80,
            vida: 19,
          },
          melhorOnda: Math.max(state.melhorOnda, onda),
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            relatorio: {
              onda,
              abates: 4,
              vazamentos: 1,
              ouroGanho: 25,
              pontuacaoGanha: 80,
              danoTotal: 200,
              curas: 0,
              invocacoes: 0,
              vidaRestante: 19,
              ondaConcluida: true,
              vitoria: false,
              derrota: false,
              eventos: [{ tick: 12, tipo: "abate", ref: "batedor", valor: 10 }],
            },
            fortaleza: state,
          }),
        });
      });
      await page.route("**/api/experiencias/fortaleza/conquista/resgatar", async (route) => {
        const body = route.request().postDataJSON() as {
          expectedVersion: number;
          conquistaId: string;
        };
        posted.push({ path: "conquista", body });
        const conquista = state.conquistas.find((item) => item.id === body.conquistaId);
        if (!conquista) {
          await route.fulfill({
            status: 400,
            contentType: "application/json",
            body: JSON.stringify({
              code: "FORTALEZA_CONQUISTA_DESCONHECIDA",
              message: "desconhecida",
            }),
          });
          return;
        }
        if (conquista.resgatada) {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              amountMf: conquista.recompensaMf,
              alreadyGranted: true,
              fortaleza: state,
            }),
          });
          return;
        }
        if (!conquista.alcancada) {
          await route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({
              code: "FORTALEZA_CONQUISTA_NAO_ALCANCADA",
              message: "nao alcancada",
            }),
          });
          return;
        }
        walletBalance += conquista.recompensaMf;
        state = {
          ...state,
          version: state.version + 1,
          conquistas: state.conquistas.map((item) =>
            item.id === conquista.id ? { ...item, resgatada: true } : item,
          ),
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            amountMf: conquista.recompensaMf,
            alreadyGranted: false,
            fortaleza: state,
          }),
        });
      });
      await page.route("**/api/experiencias/fortaleza/desafio/resgatar", async (route) => {
        const body = route.request().postDataJSON() as { expectedVersion: number };
        posted.push({ path: "desafio-resgatar", body });
        if (!state.desafio.entradaPaga) {
          await route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({ code: "FORTALEZA_DESAFIO_SEM_ENTRADA", message: "sem entrada" }),
          });
          return;
        }
        if (!state.desafio.venceu) {
          await route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({ code: "FORTALEZA_DESAFIO_NAO_VENCIDO", message: "nao vencido" }),
          });
          return;
        }
        const jaResgatado = state.desafio.resgatado;
        if (!jaResgatado) {
          walletBalance += state.desafio.premioMf;
          state = {
            ...state,
            version: state.version + 1,
            desafio: { ...state.desafio, resgatado: true },
          };
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            amountMf: state.desafio.premioMf,
            alreadyGranted: jaResgatado,
            fortaleza: state,
          }),
        });
      });
    }
    return { instalar, posted };
  }

  test("joga no desktop: campanha até vitória, conquista, desafio pago, ranking e cosmético", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const servidor = criarServidorFortaleza();
    await servidor.instalar(page);

    await page.goto("/e2e/fixture/experiencias-fortaleza-smoke.html");
    await expect(
      page.getByRole("heading", { name: "Última Fortaleza", exact: true }),
    ).toBeVisible();
    await expect(page.locator('[data-testid="fortaleza-wallet-label"]')).toHaveText("50 faíscas");
    await expect(page.locator('[data-testid="fortaleza-mapa-vau_do_rio"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator('[data-testid="fortaleza-ranking-vazio"]')).toBeVisible();

    await page.locator('[data-testid="fortaleza-iniciar-partida"]').click();
    await expect(page.locator('[data-testid="fortaleza-partida"]')).toBeVisible();
    await expect(page.locator('[data-testid="fortaleza-vida"]')).toContainText("20 / 20");
    await expect(page.locator('[data-testid="fortaleza-ouro"]')).toContainText("120");
    await expect(page.locator('[data-testid="fortaleza-onda"]')).toContainText("Onda 1 de 2");

    await page.locator('[data-testid="fortaleza-torre-opcao-arqueira"]').click();
    await page.locator('[data-testid="fortaleza-celula-1-2"]').click();
    await expect(page.locator('[data-testid="fortaleza-ouro"]')).toContainText("70");
    await page.locator('[data-testid="fortaleza-celula-1-2"]').click();
    await expect(page.locator('[data-testid="fortaleza-torre-detalhe"]')).toContainText(
      "Torre de Arqueiras",
    );
    await expect(page.locator('[data-testid="fortaleza-torre-detalhe"]')).toContainText(
      "Nível 1/3",
    );
    await page.locator('[data-testid="fortaleza-melhorar-1"]').click();
    await expect(page.locator('[data-testid="fortaleza-torre-detalhe"]')).toContainText(
      "Nível 2/3",
    );
    await expect(page.locator('[data-testid="fortaleza-ouro"]')).toContainText("25");

    await page.locator('[data-testid="fortaleza-iniciar-onda"]').click();
    await expect(page.locator('[data-testid="fortaleza-relatorio"]')).toContainText(
      "Relatório da onda 1",
    );
    await expect(page.locator('[data-testid="fortaleza-relatorio-abates"]')).toContainText(
      "4 abates",
    );
    await expect(page.locator('[data-testid="fortaleza-relatorio-eventos"]')).toContainText(
      "Batedor abatido",
    );
    await expect(page.locator('[data-testid="fortaleza-ouro"]')).toContainText("50");
    await expect(page.locator('[data-testid="fortaleza-onda"]')).toContainText("Onda 2 de 2");

    await page.locator('[data-testid="fortaleza-iniciar-onda"]').click();
    await expect(page.locator('[data-testid="fortaleza-relatorio-vitoria"]')).toContainText(
      "Vitória! Você segurou a fortaleza.",
    );
    await expect(page.locator('[data-testid="fortaleza-ultimo-resultado"]')).toContainText(
      "Vitória!",
    );
    await expect(page.locator('[data-testid="fortaleza-ultimo-resultado"]')).toContainText(
      "Novo recorde pessoal!",
    );
    await expect(page.locator('[data-testid="fortaleza-ranking-vazio"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="fortaleza-ranking-lista"]')).toContainText("Você");
    await expect(page.locator('[data-testid="fortaleza-ranking-lista"]')).toContainText("320 pts");
    await expect(page.locator('[data-testid="fortaleza-ranking"]')).not.toContainText("pts pts");

    const recompensa = page.locator('[data-testid="fortaleza-resgatar-conquista_vitoria_vau"]');
    await expect(recompensa).toBeEnabled();
    await recompensa.click();
    await expect(page.locator('[data-testid="fortaleza-wallet-label"]')).toHaveText("52 faíscas");
    await expect(recompensa).toContainText("Resgatado");

    await page.locator('[data-testid="fortaleza-desafio-modo-pago"]').click();
    await expect(page.locator('[data-testid="fortaleza-desafio-iniciar"]')).toBeDisabled();
    await page.locator('[data-testid="fortaleza-desafio-confirmar"]').check();
    await expect(page.locator('[data-testid="fortaleza-desafio-iniciar"]')).toBeEnabled();
    await page.locator('[data-testid="fortaleza-desafio-iniciar"]').click();
    await expect(page.locator('[data-testid="fortaleza-partida"]')).toBeVisible();
    await expect(page.locator('[data-testid="fortaleza-entrada-paga"]')).toBeVisible();
    await expect(page.locator('[data-testid="fortaleza-wallet-label"]')).toHaveText("51 faíscas");
    await expect(page.locator('[data-testid="fortaleza-onda"]')).toContainText("Onda 8 de 8");
    await page.locator('[data-testid="fortaleza-iniciar-onda"]').click();
    await expect(page.locator('[data-testid="fortaleza-relatorio-vitoria"]')).toBeVisible();
    await expect(page.locator('[data-testid="fortaleza-ultimo-resultado"]')).toContainText(
      "8/8 ondas",
    );

    await page.locator('[data-testid="fortaleza-desafio-resgatar"]').click();
    await expect(page.locator('[data-testid="fortaleza-wallet-label"]')).toHaveText("53 faíscas");
    await expect(page.locator('[data-testid="fortaleza-desafio-resgatado"]')).toBeVisible();

    const cosmetico = page.locator('[data-testid="experiencias-loja-item-fortaleza_muralha_rubi"]');
    await expect(cosmetico).toContainText("Muralha Rubi");
    await expect(cosmetico).toContainText("15 faíscas");
    await expect(
      page.locator('[data-testid="experiencias-loja-item-taverna_balcao_carvalho"]'),
    ).toHaveCount(0);
    await page.locator('[data-testid="experiencias-loja-comprar-fortaleza_muralha_rubi"]').click();
    await expect(page.locator('[data-testid="experiencias-loja-success"]')).toContainText(
      "Você adquiriu Muralha Rubi!",
    );
    await expect(page.locator('[data-testid="fortaleza-wallet-label"]')).toHaveText("38 faíscas");

    const versoes = servidor.posted.map((item) => Number(item.body.expectedVersion));
    expect(versoes).toEqual(versoes.map((_, index) => index + 1));
    expect(servidor.posted.map((item) => item.path)).toEqual([
      "partida",
      "torre",
      "melhorar",
      "onda",
      "onda",
      "conquista",
      "desafio",
      "onda",
      "desafio-resgatar",
    ]);
    const inicioDesafio = servidor.posted.find((item) => item.path === "desafio");
    expect(inicioDesafio?.body.entradaFaiscas).toBe(1);
    expect(inicioDesafio?.body.confirmarEntrada).toBe(true);
    expect(errors).toEqual([]);
  });

  test("cabe no celular: erro de ouro, derrota, reinício e abandono sem overflow", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 390, height: 844 });
    const servidor = criarServidorFortaleza({
      primeiraTorreErro: true,
      primeiraOndaDerrota: true,
      ondasCampanha: 2,
    });
    await servidor.instalar(page);

    await page.goto("/e2e/fixture/experiencias-fortaleza-smoke.html");
    await expect(
      page.getByRole("heading", { name: "Última Fortaleza", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);

    await page.locator('[data-testid="fortaleza-iniciar-partida"]').click();
    await expect(page.locator('[data-testid="fortaleza-partida"]')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);

    await page.locator('[data-testid="fortaleza-torre-opcao-arqueira"]').click();
    await page.locator('[data-testid="fortaleza-celula-1-2"]').click();
    await expect(page.locator('[data-testid="fortaleza-action-error"]')).toContainText(
      "Ouro insuficiente para essa ação.",
    );
    await expect(page.locator('[data-testid="fortaleza-partida"]')).toBeVisible();
    await expect(page.locator('[data-testid="fortaleza-ouro"]')).toContainText("120");

    await page.locator('[data-testid="fortaleza-celula-1-2"]').click();
    await expect(page.locator('[data-testid="fortaleza-ouro"]')).toContainText("70");

    await page.locator('[data-testid="fortaleza-iniciar-onda"]').click();
    await expect(page.locator('[data-testid="fortaleza-relatorio-derrota"]')).toContainText(
      "A fortaleza caiu…",
    );
    await expect(page.locator('[data-testid="fortaleza-ultimo-resultado"]')).toContainText(
      "A fortaleza caiu",
    );
    await expect(
      page.locator('[data-testid="fortaleza-resgatar-conquista_vitoria_vau"]'),
    ).toBeDisabled();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);

    await page.locator('[data-testid="fortaleza-iniciar-partida"]').click();
    await expect(page.locator('[data-testid="fortaleza-partida"]')).toBeVisible();
    await page.locator('[data-testid="fortaleza-abandonar"]').click();
    await page.locator('[data-testid="fortaleza-confirmar-abandono"]').click();
    await expect(page.locator('[data-testid="fortaleza-mapas"]')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    expect(errors).toEqual([]);
  });
});
