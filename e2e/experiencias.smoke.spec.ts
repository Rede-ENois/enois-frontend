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
  ],
};

const emptySubmissions = (): Array<{
  game: string;
  score: number;
  durationMs: number;
  mistakes?: number;
  runId?: string;
}> => [];

async function mockExperienciasApi(
  page: Page,
  submissions: Array<{
    game: string;
    score: number;
    durationMs: number;
    mistakes?: number;
    runId?: string;
  }>,
  status = "GRANTED",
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
        goal: body.game === "eco" ? 600 : 1000,
        rewardMf: 5000,
        status,
        lostMf:
          body.game === "eco"
            ? (body.mistakes ?? 0) * 2000
            : body.game === "empilha" ||
                body.game === "ritmo" ||
                body.game === "anzol" ||
                body.game === "desvia" ||
                body.game === "pares" ||
                body.game === "gatos"
              ? (body.mistakes ?? 0) * 1000
              : 0,
        bestScore: body.score,
        rank: 1,
      }),
    });
  });
}

const scoreValue = async (page: Page) =>
  Number((await page.locator('[data-testid="na-mosca-score"]').textContent()) ?? "0");

async function swatOnce(page: Page): Promise<number> {
  const before = await scoreValue(page);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const box = await page.locator('[data-testid="na-mosca-fly"]').boundingBox();
    if (!box) {
      await page.waitForTimeout(40);
      continue;
    }
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(60);
    const after = await scoreValue(page);
    if (after !== before) return after;
  }
  return scoreValue(page);
}

test.describe("Na Mosca infinito — navegador real", () => {
  test("joga, pontua, não acaba sozinho, encerra, ganha a faísca e reinicia", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], {
      origin: "http://127.0.0.1:4173",
    });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions = emptySubmissions();
    await mockExperienciasApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-smoke.html");
    await expect(page.getByRole("heading", { name: "Na Mosca", exact: true })).toBeVisible();
    await expect(page.getByText("5 faíscas por partida")).toBeVisible();
    await expect(page.getByText("Meta: 1000 pontos")).toBeVisible();
    await expect(page.locator('[data-testid="experiencias-ranking"]')).toContainText("Ana Lima");

    const sound = page.locator('[data-testid="na-mosca-sound"]');
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");

    await page.locator('[data-testid="na-mosca-start"]').click();
    const arena = page.locator('[data-testid="na-mosca-arena"]');
    await expect(arena).toHaveAttribute("data-status", "playing");
    const fly = page.locator('[data-testid="na-mosca-fly"]');
    await expect(fly).toBeVisible();

    const firstX = await fly.evaluate((element) =>
      (element as HTMLElement).style.getPropertyValue("--na-mosca-x"),
    );
    await page.waitForTimeout(350);
    const movedX = await fly.evaluate((element) =>
      (element as HTMLElement).style.getPropertyValue("--na-mosca-x"),
    );
    expect(movedX).not.toBe(firstX);

    await swatOnce(page);
    const secondScore = await swatOnce(page);
    expect(secondScore).toBeGreaterThan(200);
    await expect(page.locator('[data-testid="na-mosca-combo"]')).toContainText("Combo ×");

    // Infinito de verdade: esperar uma mosca escapar não encerra; só o botão Encerrar encerra.
    await page.waitForTimeout(2_600);
    await expect(arena).toHaveAttribute("data-status", "playing");
    await expect(page.locator('[data-testid="na-mosca-finish-button"]')).toBeVisible();
    await page.locator('[data-testid="na-mosca-finish-button"]').click();
    await expect(page.locator('[data-testid="na-mosca-finish"]')).toBeVisible();
    const finalScore = Number(
      await page.locator('[data-testid="na-mosca-final-score"]').textContent(),
    );
    expect(finalScore).toBeGreaterThanOrEqual(secondScore);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ game: "na_mosca", score: finalScore, mistakes: 0 });
    expect(submissions[0]!.durationMs).toBeGreaterThanOrEqual(3000);
    expect(submissions[0]!.durationMs).toBeLessThan(60_000);
    expect(submissions[0]!.runId).toMatch(/^[0-9a-f-]{8,}$/);

    const reward = page.locator('[data-testid="na-mosca-reward"]');
    await expect(reward).toHaveAttribute("data-reward-status", "granted");
    await expect(reward).toContainText("Você ganhou 5 faíscas!");
    await page.locator('[data-testid="na-mosca-share"]').click();
    await expect(page.locator('[data-testid="na-mosca-share-status"]')).toContainText(
      /Resultado (copiado|compartilhado)!/,
    );
    await expect(page.locator('[data-testid="na-mosca-best"]')).toContainText(
      `Recorde: ${finalScore}`,
    );

    await page.reload();
    await expect(page.locator('[data-testid="na-mosca-best"]')).toContainText(
      `Recorde: ${finalScore}`,
    );
    await page.locator('[data-testid="na-mosca-start"]').click();
    await expect(arena).toHaveAttribute("data-status", "playing");
    expect(await scoreValue(page)).toBe(0);
    await expect(fly).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("cabe na tela de celular e pontua no toque", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const submissions = emptySubmissions();
    await mockExperienciasApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-smoke.html");
    await expect(page.getByRole("heading", { name: "Na Mosca", exact: true })).toBeVisible();
    await page.locator('[data-testid="na-mosca-start"]').click();
    const arena = page.locator('[data-testid="na-mosca-arena"]');
    await expect(arena).toHaveAttribute("data-status", "playing");
    const box = await arena.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(280);
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    );
    expect(noOverflow).toBe(true);
    const flyBox = await page.locator('[data-testid="na-mosca-fly"]').boundingBox();
    expect(flyBox).not.toBeNull();
    await page.mouse.click(flyBox!.x + flyBox!.width / 2, flyBox!.y + flyBox!.height / 2);
    await expect.poll(() => scoreValue(page)).toBeGreaterThan(100);
  });
});
