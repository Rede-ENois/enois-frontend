// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  browsers: vi.fn(),
  discoverableBrowsers: vi.fn(),
  suspendBrowser: vi.fn(),
  resumeBrowser: vi.fn(),
  quarantineBrowser: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {},
  adminNetworkApi: {
    browsers: mocks.browsers,
    discoverableBrowsers: mocks.discoverableBrowsers,
    suspendBrowser: mocks.suspendBrowser,
    resumeBrowser: mocks.resumeBrowser,
    quarantineBrowser: mocks.quarantineBrowser,
  },
}));

vi.mock("@rede-enois/design-system/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

const { texts } = await import("@/texts");
const { BrowserNodesSection } = await import("./browser-nodes-section");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const copy = texts.moderator.browsers;

const ROWS = [
  {
    nodeId: "nb_1",
    displayName: "Notebook da sala",
    ownerUserId: "dona",
    status: "ACTIVE" as const,
    availability: "ACTIVE" as const,
    lastSeenAt: "2026-12-29T12:00:00.000Z",
    alive: true,
    runtimeVersion: "2.0.0",
    region: "BR",
  },
  {
    nodeId: "nb_2",
    displayName: "Celular antigo",
    ownerUserId: "dono",
    status: "SUSPENDED" as const,
    availability: "OFFLINE" as const,
    lastSeenAt: null,
    alive: false,
    runtimeVersion: null,
    region: null,
  },
  {
    nodeId: "nb_3",
    displayName: "Aba em segundo plano",
    ownerUserId: "dono",
    status: "ACTIVE" as const,
    availability: "BACKGROUND" as const,
    lastSeenAt: "2026-12-29T11:50:00.000Z",
    alive: false,
    runtimeVersion: "2.0.0",
    region: null,
  },
];

const flush = () =>
  act(async () => {
    for (let index = 0; index < 8; index += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  });

async function waitFor(check: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (check()) return;
    await flush();
  }
  throw new Error(`condição não atendida; tela: ${document.body.textContent ?? ""}`);
}

const button = (label: string): HTMLButtonElement | undefined =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].find(
    (element) => element.textContent?.trim() === label,
  );

const buttons = (label: string): HTMLButtonElement[] =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].filter(
    (element) => element.textContent?.trim() === label,
  );

const input = (id: string): HTMLInputElement => document.querySelector<HTMLInputElement>(`#${id}`)!;

async function setInputValue(target: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setter.call(target, value);
    target.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function click(target: HTMLButtonElement | undefined | null) {
  expect(target).toBeTruthy();
  await act(async () => target!.click());
  await flush();
}

describe("moderação de navegadores voluntários", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    mocks.toast.mockReset();
    mocks.browsers.mockReset();
    mocks.discoverableBrowsers.mockReset();
    mocks.suspendBrowser.mockReset();
    mocks.resumeBrowser.mockReset();
    mocks.quarantineBrowser.mockReset();
    mocks.browsers.mockResolvedValue(ROWS);
    mocks.discoverableBrowsers.mockResolvedValue([ROWS[0]]);
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    document.body.innerHTML = "";
  });

  async function render() {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <BrowserNodesSection />
        </QueryClientProvider>,
      );
    });
    await flush();
  }

  it("lista navegadores com disponibilidade separada de status e só ativos na descoberta", async () => {
    await render();
    await waitFor(() => document.body.textContent?.includes("Notebook da sala") ?? false);

    expect(host.textContent).toContain(copy.title);
    expect(host.textContent).toContain(copy.discoverableCount(1));
    expect(host.textContent).toContain(copy.owner("dona"));
    expect(host.textContent).toContain(copy.neverSeen);
    expect(host.textContent).toContain(copy.availability.ACTIVE);
    expect(host.textContent).toContain(copy.availability.BACKGROUND);
    expect(host.textContent).toContain(copy.availability.OFFLINE);
    expect(host.textContent).toContain(copy.status.SUSPENDED);
    expect(host.textContent).toContain(copy.runtime("2.0.0"));
    expect(host.textContent).toContain(copy.region("BR"));
    expect(buttons(copy.suspend)).toHaveLength(2);
    expect(buttons(copy.resume)).toHaveLength(1);
    expect(buttons(copy.quarantine)).toHaveLength(3);
  });

  it("suspende e retoma com confirmação explícita e recarrega as listas", async () => {
    mocks.suspendBrowser.mockResolvedValue(ROWS[0]);
    mocks.resumeBrowser.mockResolvedValue(ROWS[1]);
    await render();
    await waitFor(() => document.body.textContent?.includes("Notebook da sala") ?? false);

    await click(buttons(copy.suspend)[0]);
    await waitFor(() => Boolean(button(copy.confirm)));
    expect(document.body.textContent).toContain(copy.suspendTitle);
    expect(mocks.suspendBrowser).not.toHaveBeenCalled();
    await click(button(copy.confirm));

    await waitFor(() => mocks.suspendBrowser.mock.calls.length === 1 && !button(copy.confirm));
    expect(mocks.suspendBrowser).toHaveBeenCalledWith("nb_1");
    expect(mocks.toast).toHaveBeenCalledWith(copy.suspended, "success");
    expect(mocks.browsers.mock.calls.length).toBeGreaterThanOrEqual(2);

    await click(buttons(copy.resume)[0]);
    await waitFor(() => Boolean(button(copy.confirm)));
    expect(document.body.textContent).toContain(copy.resumeTitle);
    await click(button(copy.confirm));

    await waitFor(() => mocks.resumeBrowser.mock.calls.length === 1 && !button(copy.confirm));
    expect(mocks.resumeBrowser).toHaveBeenCalledWith("nb_2");
    expect(mocks.toast).toHaveBeenCalledWith(copy.resumed, "success");
  });

  it("mostra estado vazio quando não há navegadores", async () => {
    mocks.browsers.mockResolvedValueOnce([]);
    mocks.discoverableBrowsers.mockResolvedValueOnce([]);
    await render();
    await waitFor(() => document.body.textContent?.includes(copy.empty) ?? false);
    expect(host.textContent).toContain(copy.empty);
    expect(host.textContent).toContain(copy.discoverableCount(0));
  });

  it("exige motivo e janela válida antes de mandar a quarentena", async () => {
    mocks.quarantineBrowser.mockRejectedValue(new Error("Falha da API"));
    await render();
    await waitFor(() => document.body.textContent?.includes("Notebook da sala") ?? false);

    await click(buttons(copy.quarantine)[0]);
    await waitFor(() => Boolean(input("browser-quarantine-reason")));
    expect(document.body.textContent).toContain(copy.quarantineTitle);

    await click(button(copy.confirm));
    await waitFor(() => Boolean(document.body.textContent?.includes(copy.reasonRequired) ?? false));
    expect(mocks.quarantineBrowser).not.toHaveBeenCalled();

    await setInputValue(input("browser-quarantine-reason"), "  tráfego estranho  ");
    await setInputValue(input("browser-quarantine-hours"), "0");
    await click(button(copy.confirm));
    await waitFor(() => Boolean(document.body.textContent?.includes(copy.hoursInvalid) ?? false));
    expect(mocks.quarantineBrowser).not.toHaveBeenCalled();

    await setInputValue(input("browser-quarantine-hours"), "48");
    await click(button(copy.confirm));
    await waitFor(() => mocks.quarantineBrowser.mock.calls.length === 1);

    const [nodeId, payload] = mocks.quarantineBrowser.mock.calls[0];
    expect(nodeId).toBe("nb_1");
    expect(payload.reason).toBe("tráfego estranho");
    const until = Date.parse(payload.until);
    expect(until).toBeGreaterThan(Date.now() + 47 * 3_600_000);
    expect(until).toBeLessThan(Date.now() + 49 * 3_600_000);

    await waitFor(() => Boolean(document.body.textContent?.includes("Falha da API") ?? false));
    expect(mocks.toast).not.toHaveBeenCalledWith(copy.quarantined, "success");
  });

  it("mostra erro de carregamento com botão de tentar novamente", async () => {
    mocks.browsers.mockRejectedValueOnce(new Error("sem rede")).mockResolvedValueOnce(ROWS);
    await render();
    await waitFor(() => document.body.textContent?.includes(copy.error) ?? false);

    await click(button(copy.retry));
    await waitFor(() => document.body.textContent?.includes("Notebook da sala") ?? false);
    expect(mocks.browsers.mock.calls.length).toBe(2);
  });
});
