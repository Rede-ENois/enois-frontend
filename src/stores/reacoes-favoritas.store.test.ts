import type { GradeDoHistorico } from "@/types/lib/reactions/grade-do-historico";
import type { ReacoesFavoritasState } from "@/types/stores/reacoes-favoritas-state";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FAVORITAS_MAX, casasDoCompacto } from "@/lib/reactions/favoritas";

import {
  HISTORICO_COMUM,
  hidratarReacoesFavoritas,
  useReacoesFavoritasStore,
} from "./reacoes-favoritas.store";

/**
 * O store resolve `window.localStorage` na importação, num ambiente sem DOM: o falso precisa
 * existir antes de o módulo carregar, e as asserções leem o mesmo mapinha.
 */
const falso = vi.hoisted(() => {
  const valores = new Map<string, string>();
  const armazenamento = {
    getItem: (chave: string) => valores.get(chave) ?? null,
    setItem: (chave: string, valor: string) => {
      valores.set(chave, valor);
    },
    removeItem: (chave: string) => {
      valores.delete(chave);
    },
  };
  // O middleware lê `localStorage` solto quando não há `window`.
  vi.stubGlobal("localStorage", armazenamento);
  vi.stubGlobal("window", { localStorage: armazenamento });
  return { armazenamento };
});

const CHAVE = "enois-reacoes-favoritas";

function semear(valor: unknown): void {
  falso.armazenamento.setItem(CHAVE, JSON.stringify({ state: valor, version: 0 }));
}

/** O histórico guardado da casa do compacto do post. */
function daCasa(casa = "LIKE"): GradeDoHistorico | undefined {
  return useReacoesFavoritasStore.getState().grades[casa];
}

/** O arquivo do navegador como o `persist` o grava. */
function noNavegador(): { state?: Record<string, unknown> } {
  return JSON.parse(falso.armazenamento.getItem(CHAVE) ?? "{}");
}

/**
 * Troca o estado inteiro, com a atualização pendurada no próprio `set` do `persist` — é o que o
 * `setState` dele faz. Um objeto solto derrubaria as ações do store; e um objeto solto que não as
 * leve não leva a mudança: o `merge` das opções copia o estado de dentro do criador (que é o do
 * momento da criação) e ele sobrescreve a grade.
 */
function semAcoes(proxima: (s: ReacoesFavoritasState) => ReacoesFavoritasState): void {
  // Sem o `merge` (o `setState` de fora passa por ele): ela trocaria a grade pela do estado de
  // antes, e o teste quer começar do estado que ele mesmo definir.
  const opcoes = useReacoesFavoritasStore.persist.getOptions();
  const merge = opcoes.merge;
  opcoes.merge = ((guardado: unknown, atual: ReacoesFavoritasState) => ({
    ...atual,
    grades: proxima(atual).grades,
  })) as typeof opcoes.merge;
  try {
    useReacoesFavoritasStore.setState(proxima, true);
  } finally {
    opcoes.merge = merge;
  }
}

/**
 * O histórico vive no navegador e sobrevive a versões antigas: nada do que veio do arquivo pode
 * derrubar o seletor.
 */
describe("store de reações favoritas", () => {
  beforeEach(async () => {
    falso.armazenamento.removeItem(CHAVE);
    // Sem casa nenhuma: o store vem da suíte anterior com os históricos que os testes usaram.
    semAcoes((s) => ({ ...s, grades: {} }));
    // Acorda a hidratação do `persist`, que só grava depois de acordar (o app a acorda no seletor).
    await hidratarReacoesFavoritas();
  });

  // `vi.unstubAllGlobals` tiraria o storage que o store já resolveu: o vício do arquivo é do teste.
  afterEach(() => falso.armazenamento.removeItem(CHAVE));

  it("nasce sem nenhuma reação usada", () => {
    expect(useReacoesFavoritasStore.getState().grades).toEqual({});
  });

  it("traz o histórico das casas guardadas na ordem", async () => {
    semear({
      grades: { LIKE: { ultimas: ["LAUGH", "LIKE"] }, HEART_PURPLE: { ultimas: ["LOVE"] } },
    });
    await hidratarReacoesFavoritas();
    expect(useReacoesFavoritasStore.getState().grades).toEqual({
      LIKE: { ultimas: ["LAUGH", "LIKE"], toques: {} },
      HEART_PURPLE: { ultimas: ["LOVE"], toques: {} },
    });
  });

  it("descarta repetida, código estranho e o que passa do limite", async () => {
    semear({
      grades: {
        LIKE: {
          ultimas: ["LIKE", "LIKE", "curtida", "/x.svg", "LOVE", "LAUGH", "ROFL", "WOW", "SAD"],
        },
      },
    });
    await hidratarReacoesFavoritas();
    // "curtida" e o arquivo não são reação do seletor; as outras são, e o limite corta as últimas.
    expect(daCasa()?.ultimas).toEqual(["LIKE", "LOVE", "LAUGH", "ROFL", "WOW"]);
    expect(daCasa()?.ultimas).toHaveLength(5);
  });

  // A escolha feita no "+" também é uso: a reação que só existe lá (SKULL é uma delas) entra no
  // histórico da casa, mas não vira casa própria.
  it("a reação que só existe no painel do + entra no histórico da casa, sem virar casa", async () => {
    semear({
      grades: { LIKE: { ultimas: ["SKULL", "VIBE", "LIKE"] }, SKULL: { ultimas: ["LIKE"] } },
    });
    await hidratarReacoesFavoritas();
    expect(daCasa()?.ultimas).toEqual(["SKULL", "VIBE", "LIKE"]);
    expect(useReacoesFavoritasStore.getState().grades).not.toHaveProperty("SKULL");
  });

  it("casa sem forma, sem lista ou no formato antigo de favoritas fica vazia", async () => {
    for (const valor of [
      { grades: {} },
      { grades: { LIKE: { ultimas: [] } } },
      { grades: { LIKE: { ultimas: "LIKE" } } },
      { grades: { LIKE: null } },
      // O formato da escolha à mão não é uso: não é lido.
      { favoritas: ["LAUGH", "LIKE"], escolheu: true },
      { ultimas: ["WOW"], toques: { LAUGH: 1 } },
      null,
    ]) {
      semAcoes((s) => ({ ...s, grades: { LIKE: { ultimas: ["WOW"] } } }));
      semear(valor);
      await hidratarReacoesFavoritas();
      const grades = useReacoesFavoritasStore.getState().grades;
      expect(Object.values(grades).every((g) => g.ultimas.length === 0)).toBe(true);
    }
  });

  it("tira do navegador o formato antigo e deixa só os históricos (quem já tinha favoritas)", async () => {
    // O formato da estrela ficava gravado junto: depois da leitura, o arquivo fica só com as grades.
    semear({
      favoritas: ["LAUGH", "LIKE"],
      escolheu: true,
      grades: { LIKE: { ultimas: ["WOW", "LIKE"] } },
    });
    await hidratarReacoesFavoritas();
    // A escolha feita no "+" (WOW) também é uso: a lista inteira volta como estava gravada.
    expect(daCasa()?.ultimas).toEqual(["WOW", "LIKE"]);
    expect(noNavegador().state).toMatchObject({
      grades: { LIKE: { ultimas: ["WOW", "LIKE"] } },
    });
    expect(noNavegador().state).not.toHaveProperty("favoritas");
    expect(noNavegador().state).not.toHaveProperty("escolheu");
  });

  it("sem nada de útil no arquivo antigo, o histórico só aparece depois do primeiro uso", async () => {
    semear({ favoritas: ["LAUGH", "LIKE"], escolheu: true });
    semAcoes((s) => ({ ...s, grades: {} }));
    await hidratarReacoesFavoritas();
    // As listas ficam vazias (a casa que o `persist` gravou ainda pode estar no arquivo, sem uso).
    const grades = useReacoesFavoritasStore.getState().grades;
    expect(Object.values(grades).every((g) => g.ultimas.length === 0)).toBe(true);
    // O primeiro uso grava o histórico no estado. Ele vai para o navegador junto com a passada do
    // `persist` que fica pendente da última escrita (e que pode ser a de um teste anterior): aqui
    // o teste não mexe no arquivo da chave — a gravação e a leitura são do `persist`.
    useReacoesFavoritasStore.getState().usar("LIKE", "LOVE");
    expect(daCasa()?.ultimas).toEqual(["LOVE"]);
    // A hidratação seguinte lê o arquivo que o `persist` tem em mãos: a grade do estado não muda.
    await hidratarReacoesFavoritas();
    expect(daCasa()?.ultimas).toEqual(["LOVE"]);
  });

  it("um arquivo quebrado no navegador não derruba a leitura", async () => {
    falso.armazenamento.setItem(CHAVE, "{nao-e-json");
    await expect(hidratarReacoesFavoritas()).resolves.toBeUndefined();
    expect(useReacoesFavoritasStore.getState().grades).toEqual({});
  });

  it("usar põe a reação na frente e sobe a que já estava lá", () => {
    useReacoesFavoritasStore.getState().usar("LIKE", "LOVE");
    expect(daCasa()?.ultimas).toEqual(["LOVE"]);
    useReacoesFavoritasStore.getState().usar("LIKE", "LAUGH");
    expect(daCasa()?.ultimas).toEqual(["LAUGH", "LOVE"]);
    useReacoesFavoritasStore.getState().usar("LIKE", "LOVE");
    expect(daCasa()?.ultimas).toEqual(["LOVE", "LAUGH"]);
  });

  it("usar na fileira cheia tira a mais antiga", () => {
    semAcoes((s) => ({
      ...s,
      grades: { LIKE: { ultimas: ["LAUGH", "ROFL", "LOVE", "LIKE", "HEART_PURPLE"] } },
    }));
    // A última usada vai para a frente; o que já estava na frente fica como estava (o `usarReacao`
    // é testado em `favoritas`).
    useReacoesFavoritasStore.getState().usar("LIKE", "ROFL");
    expect(daCasa()?.ultimas).toEqual(["ROFL", "LAUGH", "LOVE", "LIKE", "HEART_PURPLE"]);
    // A grade guarda o que o `usarReacao` devolveu: cinco no máximo (a mais antiga sai).
    useReacoesFavoritasStore.getState().usar("LIKE", "HEART_PURPLE");
    expect(daCasa()?.ultimas).toEqual(["HEART_PURPLE", "ROFL", "LAUGH", "LOVE", "LIKE"]);
  });

  it("cada casa guarda o próprio histórico", () => {
    useReacoesFavoritasStore.getState().usar("LIKE", "LOVE");
    useReacoesFavoritasStore.getState().usar("HEART_PURPLE", "LAUGH");
    expect(daCasa("LIKE")?.ultimas).toEqual(["LOVE"]);
    expect(daCasa("HEART_PURPLE")?.ultimas).toEqual(["LAUGH"]);
  });

  it("o que só existe no painel do + entra no histórico sem mudar a fileira do reduzido", () => {
    useReacoesFavoritasStore.getState().usar("LIKE", "WOW");
    expect(daCasa("LIKE")?.ultimas).toEqual(["WOW"]);
    // O toque é só das casas do compacto: uma reação que o reduzido não desenha não é tocada.
    const semToque = daCasa("LIKE");
    useReacoesFavoritasStore.getState().tocar("LIKE", "WOW");
    expect(daCasa("LIKE")).toBe(semToque);
  });

  it("o toque numa casa do compacto põe ela na frente e guarda a recência", () => {
    useReacoesFavoritasStore.getState().tocar("LIKE", "LAUGH");
    useReacoesFavoritasStore.getState().tocar("LIKE", "ROFL");
    const historia = daCasa();
    expect(Object.keys(historia?.toques ?? {}).sort()).toEqual(["LAUGH", "ROFL"]);
    expect(historia?.toques?.ROFL ?? 0).toBeGreaterThan(historia?.toques?.LAUGH ?? 0);
    // O toque já vale como o uso mais recente (a reação só chega da API depois).
    expect(historia?.ultimas).toEqual(["ROFL", "LAUGH"]);
    expect(noNavegador().state?.grades).toEqual({ LIKE: historia });
    // Um toque de casa inventada não entra e não muda nada.
    const antes = daCasa();
    useReacoesFavoritasStore.getState().tocar("LIKE", "APOSENTADA");
    expect(daCasa()).toBe(antes);
  });

  it("os toques guardados voltam, e o que não é reação sai", async () => {
    semear({
      grades: { LIKE: { ultimas: ["LIKE"], toques: { ROFL: 4, LAUGH: 2, APOSENTADA: 9 } } },
    });
    await hidratarReacoesFavoritas();
    expect(daCasa()?.toques).toEqual({ ROFL: 4, LAUGH: 2 });
  });

  it("o histórico comum guarda a escolha sem casa e não é casa de publicação", () => {
    useReacoesFavoritasStore.getState().usar(HISTORICO_COMUM, "LIKE");
    useReacoesFavoritasStore.getState().usar(HISTORICO_COMUM, "LOVE");
    expect(daCasa(HISTORICO_COMUM)?.ultimas).toEqual(["LOVE", "LIKE"]);
    // Ele não é a casa de nenhuma publicação: o reduzido não o desenha.
    expect(casasDoCompacto()).not.toContain(HISTORICO_COMUM);
    expect(useReacoesFavoritasStore.getState().grades).toHaveProperty(HISTORICO_COMUM);
  });

  it("grava o uso no navegador", () => {
    useReacoesFavoritasStore.getState().usar("LIKE", "LOVE");
    expect(noNavegador()).toMatchObject({ state: { grades: { LIKE: { ultimas: ["LOVE"] } } } });
  });
});
