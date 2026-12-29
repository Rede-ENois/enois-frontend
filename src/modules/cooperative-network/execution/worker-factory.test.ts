import { afterEach, describe, expect, it, vi } from "vitest";

import { createBrowserWorker } from "./worker-factory";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fábrica do Web Worker dedicado", () => {
  it("falha de forma explícita quando o navegador não oferece Worker", () => {
    vi.stubGlobal("Worker", undefined);
    expect(() => createBrowserWorker()).toThrow(/não oferece Web Worker/);
  });

  it("cria worker de módulo da própria origem com nome fixo", () => {
    const created: { url: string; options: unknown }[] = [];
    class StubWorker {
      onmessage: ((event: MessageEvent) => void) | null = null;
      onerror: ((event: ErrorEvent) => void) | null = null;
      onmessageerror: ((event: MessageEvent) => void) | null = null;
      constructor(url: URL, options?: WorkerOptions) {
        created.push({ url: url.href, options });
      }
      postMessage(): void {}
      terminate(): void {}
    }
    vi.stubGlobal("Worker", StubWorker);

    const worker = createBrowserWorker();
    expect(worker).toBeInstanceOf(StubWorker);
    expect(created).toHaveLength(1);
    expect(created[0].url).toContain("/execution/worker.ts");
    expect(created[0].options).toEqual({ type: "module", name: "enois-browser-node" });
    worker.terminate();
  });
});
