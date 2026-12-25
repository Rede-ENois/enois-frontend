// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O convite de instalação no navegador do celular (fora do PWA/TWA) é um popup: aparece na hora,
 * sem esperar os 30 s de uso do desktop, e o botão instala direto pelo `beforeinstallprompt`
 * (sem abrir o passo a passo). No iPhone o botão cai nos passos, porque lá não existe prompt.
 */
const mocks = vi.hoisted(() => ({
  pathname: { value: "/feed" },
  session: { value: false },
  lastProps: null as Record<string, unknown> | null,
}));

vi.mock("@tanstack/react-router", () => ({
  useRouterState: ({ select }: { select: (state: { location: { pathname: string } }) => string }) =>
    select({ location: { pathname: mocks.pathname.value } }),
}));
vi.mock("@/lib/require-auth", () => ({ hasSession: () => mocks.session.value }));
vi.mock("@rede-enois/design-system/domain", () => ({
  InstallPwaBanner: (props: Record<string, unknown>) => {
    mocks.lastProps = props;
    return (
      <div
        data-testid="view"
        data-layout={String(props.layout)}
        data-show={String(props.showBanner)}
        data-ios={String(props.iosStepsOpen)}
      />
    );
  },
}));

const { InstallPwaBanner } = await import("./install-pwa-banner");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const DESKTOP_CHROME =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

function stubBrowser(options: { ua: string; standalone?: boolean; coarse?: boolean }) {
  Object.defineProperty(window.navigator, "userAgent", {
    configurable: true,
    value: options.ua,
  });
  Object.defineProperty(window.navigator, "standalone", {
    configurable: true,
    value: options.standalone ?? false,
  });
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("display-mode: standalone")
        ? (options.standalone ?? false)
        : query.includes("pointer: coarse")
          ? (options.coarse ?? false)
          : false,
      addEventListener: () => {},
      removeEventListener: () => {},
    })),
  );
}

function fireBeforeInstallPrompt() {
  const prompt = vi.fn(async () => {});
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt,
    userChoice: Promise.resolve({ outcome: "accepted" as const }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return { prompt };
}

describe("InstallPwaBanner", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    mocks.pathname.value = "/feed";
    mocks.session.value = false;
    mocks.lastProps = null;
    sessionStorage.clear();
    stubBrowser({ ua: ANDROID_CHROME, coarse: true });
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });

  const view = () => host.querySelector('[data-testid="view"]');

  it("no Android, o popup abre quando o navegador libera a instalação", async () => {
    await act(async () => root.render(<InstallPwaBanner />));
    expect(view()?.getAttribute("data-layout")).toBe("popup");
    expect(view()?.getAttribute("data-show")).toBe("false");

    fireBeforeInstallPrompt();
    expect(view()?.getAttribute("data-show")).toBe("true");
  });

  it("o clique em instalar chama prompt() direto, sem abrir o guia", async () => {
    await act(async () => root.render(<InstallPwaBanner />));
    const { prompt } = fireBeforeInstallPrompt();

    await act(async () => {
      await (mocks.lastProps?.onInstall as () => Promise<void>)();
    });

    expect(prompt).toHaveBeenCalledTimes(1);
    expect(view()?.getAttribute("data-ios")).toBe("false");
    expect(view()?.getAttribute("data-show")).toBe("false");
  });

  it("no iPhone o popup abre já e o botão abre os passos do Adicionar à Tela de Início", async () => {
    stubBrowser({ ua: IPHONE_SAFARI, coarse: true });
    await act(async () => root.render(<InstallPwaBanner />));

    expect(view()?.getAttribute("data-layout")).toBe("popup");
    expect(view()?.getAttribute("data-show")).toBe("true");

    await act(async () => {
      await (mocks.lastProps?.onInstall as () => Promise<void>)();
    });
    expect(view()?.getAttribute("data-ios")).toBe("true");
  });

  it("dentro do PWA/TWA (standalone) o convite não aparece", async () => {
    stubBrowser({ ua: ANDROID_CHROME, coarse: true, standalone: true });
    await act(async () => root.render(<InstallPwaBanner />));
    fireBeforeInstallPrompt();

    expect(view()?.getAttribute("data-show")).toBe("false");
  });

  it("no desktop continua o banner de baixo e só aparece com sessão e depois do tempo de uso", async () => {
    vi.useFakeTimers();
    stubBrowser({ ua: DESKTOP_CHROME, coarse: false });
    await act(async () => root.render(<InstallPwaBanner />));
    fireBeforeInstallPrompt();
    expect(view()?.getAttribute("data-layout")).toBe("banner");
    expect(view()?.getAttribute("data-show")).toBe("false");

    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(view()?.getAttribute("data-show")).toBe("false");

    mocks.session.value = true;
    await act(async () => root.render(<InstallPwaBanner />));
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(view()?.getAttribute("data-show")).toBe("true");
    vi.useRealTimers();
  });

  it("não mostra em telas de entrada", async () => {
    mocks.pathname.value = "/entrar";
    await act(async () => root.render(<InstallPwaBanner />));
    fireBeforeInstallPrompt();
    expect(view()?.getAttribute("data-show")).toBe("false");
  });
});
