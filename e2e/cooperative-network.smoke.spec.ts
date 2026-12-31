import type { CooperativeSmokeApi } from "@/types/e2e/cooperative-smoke-api";
import { expect, test } from "@playwright/test";

test.describe("Rede cooperativa — smoke em navegador real", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/e2e/fixture/cooperative-smoke.html");
    await page.waitForFunction(() => Boolean(globalThis.__enoisCoopSmoke));
  });

  test("OPFS grava, lê, cifra e apaga o fragmento", async ({ page }) => {
    const result = await page.evaluate(() => {
      const smoke = (globalThis as unknown as { __enoisCoopSmoke: SmokeApi }).__enoisCoopSmoke;
      return smoke.runOpfs();
    });
    expect(result.backend).toBe("opfs");
    expect(result.bytes).toBeGreaterThan(0);
    expect(result.digest).toMatch(/^[A-Za-z0-9_-]{20,}$/);
  });

  test("IndexedDB persiste identidade não exportável e descoberta", async ({ page }) => {
    const result = await page.evaluate(() => {
      const smoke = (globalThis as unknown as { __enoisCoopSmoke: SmokeApi }).__enoisCoopSmoke;
      return smoke.runIndexedDb();
    });
    expect(result.privateKeyExtractable).toBe(false);
    expect(result.signatureValid).toBe(true);
    expect(result.capabilities).toMatchObject({
      webCrypto: true,
      indexedDb: true,
      opfs: true,
      webRtc: true,
    });
  });

  test("Cache Storage guarda, devolve e limpa a resposta offline", async ({ page }) => {
    const result = await page.evaluate(() => {
      const smoke = (globalThis as unknown as { __enoisCoopSmoke: SmokeApi }).__enoisCoopSmoke;
      return smoke.runCache();
    });
    expect(result.cache).toBe("enois-v17-data");
    expect(result.entries).toBeGreaterThan(0);
    expect(result.cleared).toBe(true);
  });

  test("WebRTC Data Channel real entrega quadros nos dois sentidos", async ({ page }) => {
    const result = await page.evaluate(() => {
      const smoke = (globalThis as unknown as { __enoisCoopSmoke: SmokeApi }).__enoisCoopSmoke;
      return smoke.runWebRtc();
    });
    expect(result.open).toBe(true);
    expect(result.receivedByB).toBe("ping-enois-smoke");
    expect(result.receivedByA).toBe("pong-enois-smoke");
    expect(["direct", "relay", "unknown"]).toContain(result.path);
  });
});
