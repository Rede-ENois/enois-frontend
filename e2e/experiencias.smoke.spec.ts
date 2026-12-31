import { type Page, expect, test } from "@playwright/test";

const RULES = {
  games: [
    {
      id: "na_mosca",
      goal: 1000,
      rewardMf: 1000,
      minDurationMs: 15000,
      maxScore: 20000,
    },
  ],
};

async function mockExperienciasApi(
  page: Page,
  submissions: Array<{ game: string; score: number; durationMs: number }>,
  status = "GRANTED",
) {
  await page.route("**/api/experiencias/regras", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(RULES) }),
  );
  await page.route("**/api/experiencias/resultado", async (route) => {
    const body = route.request().postDataJSON() as {
      game: string;
      score: number;
      durationMs: number;
    };
    submissions.push(body);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        game: body.game,
        score: body.score,
        goal: 1000,
        rewardMf: 1000,
        status,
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

test.describe("Experiências — Na Mosca em navegador real", () => {
  test("joga, pontua, termina, ganha a faísca e reinicia", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 920 });
    const submissions: Array<{ game: string; score: number; durationMs: number }> = [];
    await mockExperienciasApi(page, submissions);

    await page.goto("/e2e/fixture/experiencias-smoke.html");
    await expect(page.getByRole("heading", { name: "Na Mosca" })).toBeVisible();
    await expect(page.getByText("1 faísca por dia")).toBeVisible();
    await expect(page.getByText("Meta: 1000 pontos")).toBeVisible();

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

    await expect(page.locator('[data-testid="na-mosca-finish"]')).toBeVisible({ timeout: 30_000 });
    const finalScore = Number(
      await page.locator('[data-testid="na-mosca-final-score"]').textContent(),
    );
    expect(finalScore).toBeGreaterThanOrEqual(secondScore);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({
      game: "na_mosca",
      score: finalScore,
      durationMs: 20_000,
    });

    const reward = page.locator('[data-testid="na-mosca-reward"]');
    await expect(reward).toHaveAttribute("data-reward-status", "granted");
    await expect(reward).toContainText("Você ganhou 1 faísca!");

    await expect(page.locator('[data-testid="na-mosca-best"]')).toContainText(
      `Recorde: ${finalScore}`,
    );

    await page.reload();
    await expect(page.getByRole("heading", { name: "Na Mosca" })).toBeVisible();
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
    const submissions: Array<{ game: string; score: number; durationMs: number }> = [];
    await mockExperienciasApi(page, submissions);
    await page.goto("/e2e/fixture/experiencias-smoke.html");
    await expect(page.getByRole("heading", { name: "Na Mosca" })).toBeVisible();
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

    const fly = page.locator('[data-testid="na-mosca-fly"]');
    const flyBox = await fly.boundingBox();
    expect(flyBox).not.toBeNull();
    await page.mouse.click(flyBox!.x + flyBox!.width / 2, flyBox!.y + flyBox!.height / 2);
    await expect.poll(() => scoreValue(page)).toBeGreaterThan(100);
  });
});
