import { type Page, expect, test } from "@playwright/test";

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
        status: "GRANTED",
        lostMf:
          body.game === "empilha" || body.game === "ritmo"
            ? (body.mistakes ?? 0) * 1000
            : (body.mistakes ?? 0) * 2000,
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
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.getByText("2 faíscas")).toBeVisible();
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
    await page.goto("/e2e/fixture/experiencias-hub-smoke.html");
    await expect(page.getByRole("heading", { name: "Brincadeiras rápidas" })).toBeVisible();
    const mosca = page.locator('[data-testid="experiencias-card-na_mosca"]');
    const eco = page.locator('[data-testid="experiencias-card-eco"]');
    await expect(mosca).toHaveAttribute("href", "/experiencias/na_mosca");
    await expect(eco).toHaveAttribute("href", "/experiencias/eco");
    await expect(mosca).toContainText("Recorde: 1250");
    await expect(eco).toContainText("Recorde: 300");
    await expect(eco).toContainText("2 faíscas");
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
