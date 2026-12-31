// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { JOGOS } from "@/lib/experiencias/catalogo";

import { ExperienciasMinigames } from "./experiencias-minigames";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("experiências interativas reconstruídas", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    client.clear();
  });

  const render = () =>
    act(() => {
      root.render(
        <QueryClientProvider client={client}>
          <ExperienciasMinigames />
        </QueryClientProvider>,
      );
    });

  const botao = (texto: string) =>
    [...host.querySelectorAll("button")].find((item) => item.textContent?.includes(texto));

  const clicar = async (texto: string) => {
    await act(async () => {
      botao(texto)?.click();
    });
  };

  const abrir = async (titulo: string) => {
    await render();
    await clicar(titulo);
  };

  it("lista as 12 experiências e seus objetivos", async () => {
    await render();
    expect(JOGOS).toHaveLength(12);
    for (const jogo of JOGOS) {
      expect(host.textContent).toContain(jogo.titulo);
      expect(host.textContent).toContain(jogo.objetivo);
    }
    expect(host.textContent).not.toContain("Boa Sorte Aí");
  });

  it("abre Mistureba, mostra regras e descobre Vapor gastando combustível", async () => {
    await abrir("Mistureba");
    expect(host.textContent).toContain("Como jogar");
    await clicar("Acender o fogo");
    await clicar("Água");
    await clicar("Fogo");
    await clicar("Misturar!");
    expect(host.textContent).toContain("Nova descoberta: Vapor");
    expect(host.textContent).toContain("13/14");
    expect(host.textContent).toContain("Vapor");
  });

  it("abre Torrar Tudo com orçamento, ofertas e contas", async () => {
    await abrir("Torrar Tudo");
    await clicar("Abrir a carteira");
    expect(host.textContent).toContain("Rodada 1 de 8");
    expect(host.textContent).toContain("Saldo R$ 100");
    expect(host.textContent).toContain("felicidade");
  });

  it("abre Circuito com 25 peças", async () => {
    await abrir("Circuito");
    await clicar("Ligar o gerador");
    expect(host.querySelectorAll('button[aria-label^="Peça"]').length).toBe(25);
  });

  it("abre Leilão com lance inicial e lances dos bots", async () => {
    await abrir("Leilão");
    await clicar("Bater o martelo");
    expect(host.textContent).toContain("valor estimado");
    expect(host.textContent).toContain("Abrir por R$");
    await clicar("Abrir por R$");
    expect(host.textContent).toMatch(/cobriu com R\$|Arrematou/);
  });
});
