// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { EnvioPermitido } from "@/types/application/figurinhas/envio-permitido";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Envio de figurinha enquanto a permissão voa.
 *
 * O defeito (L-P2 da revisão de 23/12): a consulta `GET /figurinhas/envios/pode` ainda não tinha
 * respondido e a gaveta trocava o formulário pelo aviso "Ainda não dá para enviar" — com o texto
 * de falha, como se a checagem tivesse caído. O que o teste garante: enquanto a permissão não
 * chega o formulário aparece, o botão de enviar espera e a dica diz "verificando"; a resposta de
 * recusa ainda vira o aviso com os números; a falha da consulta vira o aviso de erro com o botão
 * de recarregar, nunca o "verificando".
 */

const mocks = vi.hoisted(() => ({
  envioPermitido: vi.fn(),
}));

vi.mock("@/lib/figurinhas/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/figurinhas/api")>();
  return {
    ...actual,
    figurinhasApi: {
      ...actual.figurinhasApi,
      envioPermitido: () => mocks.envioPermitido(),
    },
  };
});

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => () => undefined,
}));

vi.mock("@rede-enois/design-system/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/ui")>();
  return { ...actual, useToast: () => ({ toast: () => undefined }) };
});

const { EnvioDeFigurinha } = await import("./envio-de-figurinha");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.setConfig({ testTimeout: 20_000 });

function pendente() {
  return new Promise<EnvioPermitido>(() => {});
}

function montar() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  let root: Root | null = null;
  act(() => {
    root = createRoot(host);
    root.render(
      <QueryClientProvider client={client}>
        <EnvioDeFigurinha logado />
      </QueryClientProvider>,
    );
  });
  return {
    host,
    desmontar: () => act(() => root?.unmount()),
  };
}

const botaoEnviar = (host: HTMLElement) =>
  [...host.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === texts.figurinhas.envio.enviar,
  );

describe("envio de figurinha durante a checagem da permissão", () => {
  beforeEach(() => {
    mocks.envioPermitido.mockReset();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("com a permissão voando, o formulário aparece com a dica de verificando e sem o aviso de falha", async () => {
    mocks.envioPermitido.mockImplementation(pendente);
    const { host, desmontar } = montar();

    await act(async () => {});

    expect(host.querySelector('input[type="file"]')).toBeTruthy();
    expect(host.textContent).toContain(texts.figurinhas.envio.reputacaoVerificando);
    expect(host.textContent).not.toContain(texts.figurinhas.envio.reputacaoIndisponivel);
    expect(host.textContent).not.toContain(texts.figurinhas.envio.envioSemReputacao);
    expect(botaoEnviar(host)?.disabled).toBe(true);
    desmontar();
  });

  it("com a recusa do servidor, o aviso mostra os números da reputação", async () => {
    mocks.envioPermitido.mockResolvedValue({
      pode: false,
      reputacao: 40,
      reputacaoMinima: 100,
      motivo: "LOW_REPUTATION",
    });
    const { host, desmontar } = montar();

    for (let turn = 0; turn < 100; turn += 1) {
      if (host.textContent?.includes("100 de reputação")) break;
      await act(async () => {});
    }

    expect(host.textContent).toContain("100 de reputação");
    expect(host.textContent).toContain("40 hoje");
    expect(host.querySelector('input[type="file"]')).toBeNull();
    desmontar();
  });

  it("com a consulta falhando, o aviso é o de indisponível com recarregar, não o de verificando", async () => {
    mocks.envioPermitido.mockRejectedValue(new Error("502"));
    const { host, desmontar } = montar();

    for (let turn = 0; turn < 100; turn += 1) {
      if (host.textContent?.includes(texts.figurinhas.envio.reputacaoIndisponivel)) break;
      await act(async () => {});
    }

    expect(host.textContent).toContain(texts.figurinhas.envio.reputacaoIndisponivel);
    expect(host.textContent).toContain(texts.figurinhas.envio.reputacaoRecarregar);
    expect(host.textContent).not.toContain(texts.figurinhas.envio.reputacaoVerificando);
    expect(host.querySelector('input[type="file"]')).toBeNull();
    desmontar();
  });
});
