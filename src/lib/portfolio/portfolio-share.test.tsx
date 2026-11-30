// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { portfolioShareUrl, sharePortfolioUrl, usePortfolioShare } from "./portfolio-share";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const stub = (name: "share" | "clipboard", value: unknown) =>
  Object.defineProperty(navigator, name, { value, configurable: true });

describe("endereço da vitrine", () => {
  it("é o atalho da vitrine sobre a origem do app", () => {
    expect(portfolioShareUrl("ana souza", "https://enois.ia.br")).toBe(
      "https://enois.ia.br/portfolio/ana%20souza",
    );
  });
});

describe("compartilhar a vitrine", () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, "share");
    Reflect.deleteProperty(navigator, "clipboard");
  });

  it("usa o menu do sistema com o título e o link", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stub("share", share);

    await expect(sharePortfolioUrl("https://enois.ia.br/portfolio/ana", "Ana Souza")).resolves.toBe(
      "shared",
    );
    expect(share).toHaveBeenCalledWith({
      title: "Ana Souza",
      url: "https://enois.ia.br/portfolio/ana",
    });
  });

  it("sem menu do sistema, copia o link", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stub("clipboard", { writeText });

    await expect(sharePortfolioUrl("https://enois.ia.br/portfolio/ana", "Ana Souza")).resolves.toBe(
      "copied",
    );
    expect(writeText).toHaveBeenCalledWith("https://enois.ia.br/portfolio/ana");
  });

  it("fechar o menu do sistema é desistir, não erro; falhar é erro", async () => {
    stub("share", vi.fn().mockRejectedValue(new DOMException("cancelado", "AbortError")));
    await expect(sharePortfolioUrl("https://x.test/p", "Ana")).resolves.toBe("idle");

    stub("share", vi.fn().mockRejectedValue(new Error("sem permissão")));
    await expect(sharePortfolioUrl("https://x.test/p", "Ana")).resolves.toBe("error");
  });
});

describe("usePortfolioShare", () => {
  let root: Root;
  let hook: ReturnType<typeof usePortfolioShare>;

  function Probe() {
    hook = usePortfolioShare("ana", "Ana Souza");
    return null;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    root = createRoot(document.createElement("div"));
  });

  afterEach(() => {
    act(() => root.unmount());
    Reflect.deleteProperty(navigator, "clipboard");
    vi.useRealTimers();
  });

  it("volta ao normal depois de alguns segundos", async () => {
    stub("clipboard", { writeText: vi.fn().mockResolvedValue(undefined) });
    act(() => root.render(<Probe />));

    await act(async () => hook.share());
    expect(hook.status).toBe("copied");

    act(() => vi.advanceTimersByTime(3000));
    expect(hook.status).toBe("idle");
  });
});
