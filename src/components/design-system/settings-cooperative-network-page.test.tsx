// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";
import type { BrowserFragmentStore } from "@/types/application/cooperative-network/browser-fragment-store";
import type { BrowserIdentityStore } from "@/types/application/cooperative-network/browser-identity-store";
import type { BrowserNodeApi } from "@/types/application/cooperative-network/browser-node-api";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
}));

vi.mock("@/lib/current-user", () => ({
  useCurrentUser: () => ({ data: { id: "owner-1" } }),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    className,
  }: {
    to: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
  useRouterState: ({
    select,
  }: {
    select: (state: { location: { pathname: string } }) => unknown;
  }) => select({ location: { pathname: "/configuracoes/rede-cooperativa" } }),
}));

vi.mock("@rede-enois/design-system/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

const { texts } = await import("@/texts");
const { BrowserNodeRuntime } =
  await import("@/modules/cooperative-network/runtime/browser-node-runtime");
const { MemoryBrowserIdentityStore } =
  await import("@/modules/cooperative-network/identity/memory-identity-store");
const { MemoryBrowserFragmentStore } =
  await import("@/modules/cooperative-network/storage/memory-fragment-store");
const { createFakeBrowserNodeApi } =
  await import("@/modules/cooperative-network/testing/fake-browser-node-api");
const { SettingsCooperativeNetworkPage } = await import("./settings-cooperative-network-page");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const copy = texts.settings.cooperative;
const OWNER = "owner-1";
const CAPABILITIES: BrowserCapabilities = {
  webCrypto: true,
  indexedDb: true,
  opfs: false,
  webRtc: false,
  webWorker: false,
  wasm: false,
};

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

function makeRuntime(
  options: {
    capabilities?: BrowserCapabilities;
    store?: BrowserIdentityStore;
    fragmentStore?: BrowserFragmentStore;
    mutateApi?: (api: BrowserNodeApi) => BrowserNodeApi;
  } = {},
) {
  let nowMs = Date.parse("2026-12-29T12:00:00.000Z");
  const fake = createFakeBrowserNodeApi(() => nowMs);
  const runtime = new BrowserNodeRuntime({
    api: options.mutateApi ? options.mutateApi(fake.api) : fake.api,
    store: options.store ?? new MemoryBrowserIdentityStore(),
    capabilities: options.capabilities ?? CAPABILITIES,
    now: () => nowMs,
    runtimeVersion: "test-runtime-1",
    heartbeatIntervalMs: 3_600_000,
    renewWindowMs: 120_000,
    isVisible: () => true,
    fragmentStore: options.fragmentStore,
  });
  return {
    runtime,
    fake,
    advance: (ms: number) => {
      nowMs += ms;
    },
  };
}

const button = (label: string): HTMLButtonElement | undefined =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].find(
    (element) => element.textContent?.trim() === label,
  );

const enabledButton = (label: string): HTMLButtonElement | undefined => {
  const found = button(label);
  return found && !found.disabled ? found : undefined;
};

const input = (id: string): HTMLInputElement => document.querySelector<HTMLInputElement>(`#${id}`)!;

const switches = (): HTMLButtonElement[] => [
  ...document.querySelectorAll<HTMLButtonElement>('button[role="switch"]'),
];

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

describe("tela Rede cooperativa", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    mocks.toast.mockReset();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    document.body.innerHTML = "";
  });

  async function render(runtime: InstanceType<typeof BrowserNodeRuntime>) {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <SettingsCooperativeNetworkPage runtime={runtime} ownerUserId={OWNER} />
        </QueryClientProvider>,
      );
    });
    await flush();
  }

  it("abre desativada, sem gerar chave nem chamar desafio/registro/heartbeat", async () => {
    const { runtime, fake } = makeRuntime();

    await render(runtime);

    await waitFor(() =>
      Boolean(host.textContent?.includes(copy.phase.inactive) && fake.calls.includes("list")),
    );
    expect(fake.calls).toEqual(["list"]);
    expect(await runtime.getIdentityForTests()).toBeNull();
    expect(host.textContent).toContain(copy.notRegistered);
    expect(host.textContent).toContain(copy.zeroTasks);
    expect(host.textContent).toContain(copy.zeroStorage);
    expect(host.textContent).toContain(copy.executionState.unavailable);
    expect(host.textContent).toContain(copy.workerUnavailable);
    expect(host.textContent).toContain(copy.networkTitle);
    expect(host.textContent).toContain(copy.networkState.unsupported);
    expect(host.textContent).toContain(copy.networkUnsupported);
    expect(host.textContent).toContain(copy.storageTitle);
    expect(host.textContent).toContain(copy.storageUnavailable);
    expect(host.textContent).toContain(copy.storageBackend.unavailable);
    expect(button(copy.activate)).toBeDefined();
    expect(button(copy.revoke)).toBeUndefined();
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it("mostra o executor local disponível e ocioso quando o navegador oferece Web Worker", async () => {
    const { runtime } = makeRuntime({
      capabilities: { ...CAPABILITIES, webWorker: true },
    });
    await render(runtime);
    await waitFor(() => Boolean(enabledButton(copy.activate)));

    expect(host.textContent).toContain(copy.executionState.paused);
    expect(host.textContent).toContain(copy.workerAvailable);

    await click(switches()[0]);
    await click(switches()[1]);
    await click(button(copy.activate));

    await waitFor(() => Boolean(enabledButton(copy.saveLimits)));
    await waitFor(() => Boolean(host.textContent?.includes(copy.executionState.idle)));
    expect(host.textContent).toContain(copy.workerAvailable);
    expect(host.textContent).toContain(copy.queuedLabel);
    expect(host.textContent).toContain(copy.tasksFailedLabel);
    expect(host.textContent).toContain(copy.zeroTasks);
    expect(host.textContent).toContain(copy.zeroStorage);
  });

  it("ativa neste navegador com nome, limites e consentimentos escolhidos", async () => {
    const { runtime, fake } = makeRuntime();
    await render(runtime);
    await waitFor(() => Boolean(enabledButton(copy.activate)));

    await setInputValue(input("cooperative-display-name"), "Notebook da sala");
    await setInputValue(input("cooperative-storage-mb"), "512");
    await setInputValue(input("cooperative-bandwidth-mbps"), "10");
    expect(switches()).toHaveLength(2);
    await click(switches()[0]);
    await click(switches()[1]);
    await click(button(copy.activate));

    await waitFor(() => Boolean(enabledButton(copy.saveLimits)));
    const node = [...fake.state.nodes.values()][0];
    expect(node.displayName).toBe("Notebook da sala");
    expect(node.limits).toEqual({
      storageMb: 512,
      bandwidthMbps: 10,
      storageEnabled: true,
      processingEnabled: true,
    });
    expect(node.capabilities).toEqual(CAPABILITIES);
    expect(fake.calls).toEqual([
      "list",
      "challenge:REGISTER",
      "register",
      "heartbeat",
      "myPermissions",
      "list",
    ]);
    expect(mocks.toast).toHaveBeenCalledWith(copy.activationSuccess, "success");
    await waitFor(() => Boolean(host.textContent?.includes("Este dispositivo")));
    expect(host.textContent).toContain("Notebook da sala");
    expect(host.textContent).toContain(copy.deviceLimits(512, 10, true, true));
    expect(document.querySelector("#cooperative-display-name")).toBeNull();
    expect(host.textContent).not.toContain(copy.unsupportedTitle);
  });

  it("salva novos limites do dispositivo ativo via PATCH e volta a atualizar a lista", async () => {
    const { runtime, fake } = makeRuntime();
    await render(runtime);
    await waitFor(() => Boolean(enabledButton(copy.activate)));
    await click(button(copy.activate));
    await waitFor(() => Boolean(enabledButton(copy.saveLimits)));

    await setInputValue(input("cooperative-storage-mb"), "64");
    await click(switches()[1]);
    await click(button(copy.saveLimits));

    await waitFor(() => fake.calls.includes("updateLimits"));
    const node = [...fake.state.nodes.values()][0];
    expect(node.limits).toEqual({
      storageMb: 64,
      bandwidthMbps: 5,
      storageEnabled: false,
      processingEnabled: true,
    });
    expect(mocks.toast).toHaveBeenCalledWith(copy.limitsSaved, "success");
    expect(button(copy.saveLimits)).toBeDefined();
  });

  it("desativa sem revogar: some o heartbeat, consentimentos caem e o dispositivo continua na lista", async () => {
    const { runtime, fake } = makeRuntime();
    await render(runtime);
    await waitFor(() => Boolean(enabledButton(copy.activate)));
    await click(button(copy.activate));
    await waitFor(() => Boolean(enabledButton(copy.deactivate)));

    await click(button(copy.deactivate));

    await waitFor(() => Boolean(enabledButton(copy.activate)));
    const node = [...fake.state.nodes.values()][0];
    expect(node.status).toBe("ACTIVE");
    expect(node.limits).toMatchObject({ processingEnabled: false, storageEnabled: false });
    expect(fake.calls).not.toContain("revoke");
    expect(mocks.toast).toHaveBeenCalledWith(copy.deactivated, "success");
    expect(await runtime.getIdentityForTests()).toMatchObject({ optedIn: false });
    expect(host.textContent).toContain(node.displayName);
  });

  it("pede confirmação e revoga o dispositivo, apagando a chave local", async () => {
    const { runtime, fake } = makeRuntime();
    await render(runtime);
    await waitFor(() => Boolean(enabledButton(copy.activate)));
    await setInputValue(input("cooperative-display-name"), "Notebook");
    await click(button(copy.activate));
    await waitFor(() => Boolean(enabledButton(copy.revoke)));

    await click(button(copy.revoke));

    await waitFor(() => Boolean(document.body.textContent?.includes(copy.revokeTitle("Notebook"))));
    expect(document.body.textContent).toContain(copy.revokeLocalBody);
    expect(fake.calls).not.toContain("revoke");

    await click(button(copy.revokeConfirm));

    await waitFor(() => fake.calls.includes("revoke") && !button(copy.revokeConfirm));
    const node = [...fake.state.nodes.values()][0];
    expect(node.status).toBe("REVOKED");
    expect(runtime.getSnapshot().nodeId).toBeNull();
    expect(runtime.getIdentityForTests()).toBeNull();
    expect(await runtime.getSnapshot().phase).toBe("inactive");
    expect(mocks.toast).toHaveBeenCalledWith(copy.revokedSuccess, "success");
    await waitFor(() => Boolean(host.textContent?.includes(copy.serverStatus.REVOKED)));
    expect(host.textContent).toContain(copy.notRegistered);
  });

  it("mostra revogação descoberta no servidor e exige limpar dados locais antes de registrar de novo", async () => {
    const { runtime, fake } = makeRuntime();
    await render(runtime);
    await waitFor(() => Boolean(enabledButton(copy.activate)));
    await click(button(copy.activate));
    await waitFor(() => Boolean(enabledButton(copy.saveLimits)));
    const node = [...fake.state.nodes.values()][0];
    node.status = "REVOKED";

    await act(async () => {
      await runtime.tick();
    });
    await flush();

    await waitFor(() => Boolean(host.textContent?.includes(copy.revokedNotice)));
    expect(host.textContent).toContain(copy.phase.revoked);
    expect(button(copy.saveLimits)).toBeUndefined();
    expect(button(copy.activate)).toBeUndefined();

    await click(button(copy.discardLocal));

    await waitFor(() => Boolean(enabledButton(copy.activate)));
    expect(runtime.getSnapshot().phase).toBe("inactive");
    expect(runtime.getSnapshot().nodeId).toBeNull();
    expect(await runtime.getIdentityForTests()).toBeNull();
    expect(mocks.toast).toHaveBeenCalledWith(copy.discardSuccess, "success");
  });

  it("explica quando o navegador não tem WebCrypto/IndexedDB e não chama a rede", async () => {
    const { runtime, fake } = makeRuntime({
      capabilities: { ...CAPABILITIES, indexedDb: false },
    });

    await render(runtime);

    await waitFor(() => Boolean(host.textContent?.includes(copy.unsupportedTitle)));
    expect(host.textContent).toContain(copy.unsupportedBody);
    expect(fake.calls).toEqual([]);
    expect(button(copy.activate)).toBeUndefined();
  });

  it("recusa limites inválidos com erro visível sem gerar chave ou registrar", async () => {
    const { runtime, fake } = makeRuntime();
    await render(runtime);
    await waitFor(() => Boolean(enabledButton(copy.activate)));

    await setInputValue(input("cooperative-storage-mb"), "-1");
    await click(button(copy.activate));

    await waitFor(() => mocks.toast.mock.calls.length > 0);
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.stringContaining("Limites fora da faixa"),
      "error",
    );
    expect(fake.calls).toEqual(["list"]);
    expect(runtime.getIdentityForTests()).toBeNull();
    expect(button(copy.activate)).toBeDefined();
  });

  it("mostra erro de armazenamento local sem registrar silenciosamente", async () => {
    const brokenStore: BrowserIdentityStore = {
      load: async () => {
        throw new Error("IndexedDB bloqueado");
      },
      save: async () => undefined,
      clear: async () => undefined,
    };
    const { runtime, fake } = makeRuntime({ store: brokenStore });

    await render(runtime);

    await waitFor(() => Boolean(host.textContent?.includes(copy.phase.error)));
    expect(host.textContent).toContain(copy.errorNotice("STORE_UNAVAILABLE"));
    expect(fake.calls).toEqual(["list"]);
    expect(button(copy.activate)).toBeDefined();
  });

  it("mostra o armazenamento cooperativo disponível, backend, cota e fragmentos guardados", async () => {
    const fragments = new MemoryBrowserFragmentStore();
    const { runtime } = makeRuntime({ fragmentStore: fragments });
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, {
      displayName: "Notebook com armazenamento",
      limits: {
        storageMb: 64,
        bandwidthMbps: 5,
        storageEnabled: true,
        processingEnabled: false,
      },
    });
    await runtime.grantPermission(active.nodeId!, "STORAGE_STORE", 900);
    await runtime.storeFragment(OWNER, {
      data: new Uint8Array([102, 114, 97, 103, 109, 101, 110, 116, 111]),
      ttlMs: 60_000,
      targetPeers: [],
    });

    await render(runtime);

    await waitFor(() => Boolean(host.textContent?.includes(copy.storageTitle)));
    expect(host.textContent).toContain(copy.storageAvailable);
    expect(host.textContent).toContain(copy.storageBackend.memory);
    expect(host.textContent).toContain(copy.storageLimitValue(64));
    expect(host.textContent).toContain(copy.storageSectionHint);

    const labels = [...document.querySelectorAll("dt")];
    const fragmentsLabel = labels.find(
      (element) => element.textContent?.trim() === copy.storageFragmentsLabel,
    );
    expect(fragmentsLabel?.nextElementSibling?.textContent?.trim()).toBe("1");
    const limitLabel = labels.find(
      (element) => element.textContent?.trim() === copy.storageLimitLabel,
    );
    expect(limitLabel?.nextElementSibling?.textContent?.trim()).toBe(copy.storageLimitValue(64));
  });

  it("mostra falha ao listar dispositivos e permite tentar de novo", async () => {
    let failList = true;
    const { runtime, fake } = makeRuntime();
    const flakyApi: BrowserNodeApi = {
      ...fake.api,
      async list() {
        if (failList) throw new Error("Offline");
        return fake.api.list();
      },
    };
    const flakyRuntime = new BrowserNodeRuntime({
      api: flakyApi,
      store: new MemoryBrowserIdentityStore(),
      capabilities: CAPABILITIES,
      now: () => Date.parse("2026-12-29T12:00:00.000Z"),
      heartbeatIntervalMs: 3_600_000,
      isVisible: () => true,
    });

    await render(flakyRuntime);
    await waitFor(() => Boolean(host.textContent?.includes(copy.devicesError)));

    failList = false;
    await click(button(copy.devicesRetry));

    await waitFor(() => Boolean(host.textContent?.includes(copy.devicesEmpty)));
    expect(host.textContent).not.toContain(copy.devicesError);
  });
});
