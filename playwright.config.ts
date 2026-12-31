import { defineConfig, devices } from "@playwright/test";

/**
 * Smoke da rede cooperativa em navegador real (Chromium): OPFS, IndexedDB, Cache Storage e
 * WebRTC Data Channel exercitados contra os módulos reais do app servidos pelo Vite.
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.smoke.spec.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // Chrome estável do runner (localhost e CI ubuntu-latest): navegador real sem baixar Chromium
  // próprio do Playwright, que pesaria o gate e mudaria de binário a cada bump.
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
  webServer: {
    command: "node_modules/.bin/vite --config playwright.vite.config.ts",
    url: "http://127.0.0.1:4173/e2e/fixture/cooperative-smoke.html",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
