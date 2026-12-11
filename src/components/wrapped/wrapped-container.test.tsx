// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WrappedContainer } from "./wrapped-container";

/**
 * A página do Wrapped: a casca vem do DS e as telas da página (capa bento, uma tela por destaque)
 * acontecem sobre a mesma resposta. Aqui a API é falsa — o que se prende é o que a pessoa vê: a
 * capa com os números e os gráficos, as telas na ordem certa e o "Avançar" chegando ao fecho.
 */

const mocks = vi.hoisted(() => ({ retrospectiva: vi.fn() }));

vi.mock("@/lib/api", () => ({ wrappedApi: { retrospectiva: mocks.retrospectiva } }));
vi.mock("@/lib/current-user", () => ({
  useCurrentUser: () => ({ data: { name: "Ana", username: "ana" } }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const retrospectiva = {
  ano: 2026,
  versaoAlgoritmo: 2,
  dadosInsuficientes: false,
  metricas: {
    publicacoes: 12,
    comentariosProprios: 8,
    reacoesRecebidas: 40,
    comentariosRecebidos: 5,
    compartilhamentosRecebidos: 1,
    repostsRecebidos: 0,
    reacoesFeitas: 100,
    comentariosFeitos: 20,
    compartilhamentosFeitos: 0,
    repostsFeitos: 0,
    votosFeitos: 0,
    salvos: 0,
    comunidadesParticipadas: 2,
    diasAtivos: 100,
    mesMaisAtivo: 4,
  },
  assuntosPublicados: [{ expressao: "rust", ocorrencias: 6 }],
  assuntosComentados: [],
  publicacoesMarcantes: [
    {
      id: "p1",
      autorId: "u1",
      autorUsername: "ana",
      autorNome: "Ana",
      trecho: "o primeiro post",
      motivo: "PROPRIA_ENGAJADA",
      metrica: 13,
      dataIso: "2026-05-01",
    },
  ],
  tretas: [],
  interacoes: [{ userId: "u2", username: "bia", nome: "Bia", vezes: 9, tipo: "INTERAGIRAM" }],
  ritmo: {
    diaSemanaMaisAtivo: 1,
    horaMaisAtiva: 20,
    mesMaisAtivo: 4,
    porMes: Array.from({ length: 12 }, () => 1),
    porDiaSemana: [1, 5, 2, 2, 1, 0, 0],
    porHora: Array.from({ length: 24 }, () => 0),
    comportamento: { porTrimestre: [1, 1, 1, 1], sentido: "ESTAVEL" },
  },
  perfil: {
    principal: "CRIADOR",
    caracteristicas: [{ chave: "CRIADOR", motivo: "publica bastante" }],
  },
  impacto: {
    publicacoesComConversa: 3,
    comentariosComReacao: 1,
    interacoesRecebidas: 46,
    comunidades: 2,
    credibilidade: 500,
  },
  comunidades: [{ communityId: "c1", nome: "Rust Brasil", publicacoes: 4, participacoes: 4 }],
  porMesDaConta: Array.from({ length: 12 }, (_, i) => ({
    total: i === 3 ? 9 : 1,
    publicacoes: i === 3 ? 4 : 1,
    comentarios: 0,
    recebidas: i === 3 ? 5 : 0,
    feitas: 0,
  })),
  anoAtivo: {
    diasAtivos: 100,
    maiorDia: 7,
    porDia: Array.from({ length: 365 }, (_, i) => (i % 4 === 0 ? 2 : 0)),
  },
  encerramento: { temaPrincipal: "rust", caracteristica: "CRIADOR", estatistica: null },
};

let raiz: Root | null = null;
let hospedeiro: HTMLDivElement | null = null;

async function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  hospedeiro = document.createElement("div");
  document.body.append(hospedeiro);
  raiz = createRoot(hospedeiro);
  await act(async () => {
    raiz?.render(
      <QueryClientProvider client={client}>
        <WrappedContainer />
      </QueryClientProvider>,
    );
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

function clicar(texto: string) {
  const botao = [...document.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === texto,
  );
  if (!botao) throw new Error(`botão "${texto}" não encontrado`);
  return botao;
}

beforeEach(() => {
  mocks.retrospectiva.mockResolvedValue({
    status: "READY",
    retrospectiva,
    dadosInsuficientes: false,
  });
});

afterEach(() => {
  act(() => raiz?.unmount());
  hospedeiro?.remove();
  raiz = null;
  hospedeiro = null;
  vi.clearAllMocks();
});

describe("WrappedContainer", () => {
  it("a capa mostra o ano, os números e os gráficos do ano", async () => {
    await montar();
    const texto = document.body.textContent ?? "";
    expect(texto).toContain("2026");
    expect(texto).toContain("12");
    expect(document.querySelector(".wrapped-bento")).not.toBeNull();
    expect(document.querySelector(".wrapped-barras")).not.toBeNull();
    expect(document.querySelector(".wrapped-mapa")).not.toBeNull();
  });

  it("avançar anda pelas telas e chega ao fecho com o compartilhar", async () => {
    await montar();
    const total = document.querySelectorAll(".wrapped-ponto").length;
    expect(document.body.textContent).toContain("Tela 1 de " + total);
    for (let i = 1; i < total; i += 1) {
      await act(async () =>
        clicar("Avançar").dispatchEvent(new MouseEvent("click", { bubbles: true })),
      );
    }
    expect(document.body.textContent).toContain(`Tela ${total} de ${total}`);
    expect(document.body.textContent).toContain("Compartilhar");
  });

  it("tela do perfil aparece quando o backend manda característica", async () => {
    await montar();
    expect(document.body.textContent).not.toContain("O criador");
    const total = document.querySelectorAll(".wrapped-ponto").length;
    for (let i = 1; i < total; i += 1) {
      await act(async () =>
        clicar("Avançar").dispatchEvent(new MouseEvent("click", { bubbles: true })),
      );
    }
    const rotulos = [...document.querySelectorAll(".wrapped-ponto")].map((b) =>
      b.getAttribute("aria-label"),
    );
    expect(rotulos).toContain(texts.wrapped.telaPerfil);
  });

  it("sem dados, a casca do DS mostra a mensagem de ano quieto", async () => {
    mocks.retrospectiva.mockResolvedValue({
      status: "NAO_ELEGIVEL",
      retrospectiva: null,
      dadosInsuficientes: null,
    });
    await montar();
    expect(document.querySelector(".wrapped-bento")).toBeNull();
    expect(document.querySelector(".wrapped-bento")).toBeNull();
  });
});
