// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WrappedContainer } from "./wrapped-container";

/**
 * O compartilhamento do Wrapped leva a retrospectiva de QUEM abre, não a de quem compartilhou: o
 * backend nunca serve a retrospectiva de outra conta, então um link para `/wrapped` abriria a
 * retrospectiva do destinatário — ou o login dele. O que sai dali é o texto, e nada de URL.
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

let raiz: Root | undefined;
let hospedeiro: HTMLDivElement | undefined;
let share: ReturnType<typeof vi.fn>;
let clipboard: ReturnType<typeof vi.fn>;

beforeEach(() => {
  mocks.retrospectiva.mockResolvedValue({
    status: "READY",
    retrospectiva,
    dadosInsuficientes: false,
  });
  share = vi.fn().mockResolvedValue(undefined);
  clipboard = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "share", { value: share, configurable: true });
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: clipboard },
    configurable: true,
  });
});

afterEach(() => {
  act(() => raiz?.unmount());
  hospedeiro?.remove();
  raiz = undefined;
  hospedeiro = undefined;
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "clipboard");
});

async function montarECompartilhar() {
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
  // O compartilhar fica no fecho: avança até a última tela.
  const totalTelas = document.querySelectorAll(".wrapped-ponto").length;
  for (let i = 1; i < totalTelas; i += 1) {
    const avancar = [...document.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Avançar",
    );
    await act(async () => avancar?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  }
  const botao = [...document.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === "Compartilhar",
  );
  if (!botao) throw new Error("botão Compartilhar não encontrado");
  await act(async () => botao.dispatchEvent(new MouseEvent("click", { bubbles: true })));
}

describe("compartilhar o Wrapped", () => {
  it("o menu nativo leva só o texto, sem URL da página", async () => {
    await montarECompartilhar();
    expect(share).toHaveBeenCalledTimes(1);
    const dados = share.mock.calls[0][0] as Record<string, unknown>;
    expect(String(dados.text)).toContain("no Énóis");
    expect(dados.url).toBeUndefined();
  });

  it("sem menu nativo, copia o texto (e nada de link)", async () => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    await montarECompartilhar();
    expect(clipboard).toHaveBeenCalledTimes(1);
    expect(String(clipboard.mock.calls[0][0])).toContain("no Énóis");
    expect(String(clipboard.mock.calls[0][0])).not.toContain("wrapped");
  });
});
