import type { GradeDoHistorico } from "@/types/lib/reactions/grade-do-historico";
import type { ReacoesFavoritasState } from "@/types/stores/reacoes-favoritas-state";
import type { ReacoesFavoritasStorageState } from "@/types/stores/reacoes-favoritas-storage-state";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import {
  FAVORITAS_MAX,
  anterioresDaFileira,
  casasDoCompacto,
  ehTipoDeReacao,
  usarReacao,
} from "@/lib/reactions/favoritas";

/** Quanto do `toques` fica guardado: um recorte das casas realmente tocadas, das mais recentes. */
const TOQUES_GUARDADOS = 32;

/** A chave do `localStorage` onde ficam as últimas reações usadas (a mesma nas duas abas). */
export const REACOES_FAVORITAS_STORAGE_KEY = "enois-reacoes-favoritas";

/**
 * Traz uma grade guardada para uma forma válida.
 *
 * Nada do que veio do navegador é confiável: o código tem de ser uma reação de verdade (o compacto
 * completo desenha o design system inteiro; o reduzido fica com as casas dele), sem repetir e no
 * máximo `FAVORITAS_MAX`; o resto
 * é descartado e o excesso, cortado. Lista vazia fica vazia: o compacto mostra o desenho do design
 * system até a primeira reação usada.
 *
 * O arquivo ainda pode ter o formato antigo (`favoritas` + `escolheu`, da fileira escolhida à mão):
 * ele não é lido, e `apagarFormatoAntigo` o tira do navegador na hidratação.
 */
function normalizar(valor: unknown): GradeDoHistorico {
  const dados = (valor && typeof valor === "object" ? valor : {}) as {
    ultimas?: unknown;
    toques?: unknown;
  };
  return { ultimas: normalizarUltimas(dados.ultimas), toques: normalizarToques(dados.toques) };
}

/** As últimas de uma casa: só reações de verdade, sem repetir e no máximo cinco. */
function normalizarUltimas(valor: unknown): string[] {
  const dados = { ultimas: valor };
  const ultimas: string[] = [];
  if (Array.isArray(dados.ultimas)) {
    for (const item of dados.ultimas) {
      if (ehTipoDeReacao(item) && !ultimas.includes(item) && ultimas.length < FAVORITAS_MAX) {
        ultimas.push(item);
      }
    }
  }
  return ultimas;
}

/**
 * Uma casa de histórico: as do compacto e o histórico comum (as escolhas sem casa). "LIKE" é as duas
 * coisas — o histórico da casa LIKE, com a ordem dela, e a reação LIKE num histórico qualquer.
 */
function ehCasa(valor: unknown): valor is string {
  return (
    typeof valor === "string" && (casasDoCompacto().includes(valor) || valor === HISTORICO_COMUM)
  );
}

/** O `toques` guardado: só reações de verdade, das mais recentes, e só o recorte que importa. */
function normalizarToques(valor: unknown): Record<string, number> {
  if (!valor || typeof valor !== "object") return {};
  const pares = Object.entries(valor as Record<string, unknown>)
    .filter(
      ([tipo, quando]) =>
        ehTipoDeReacao(tipo) && typeof quando === "number" && Number.isFinite(quando),
    )
    .sort(([, a], [, b]) => (b as number) - (a as number))
    .slice(0, TOQUES_GUARDADOS);
  return Object.fromEntries(pares) as Record<string, number>;
}

/**
 * O histórico das escolhas sem casa própria (o painel do "+" aberto sem o compacto ao lado). Ele não
 * desenha o reduzido de nenhuma casa: só guarda as últimas usadas que não caem numa casa.
 *
 * Fica fora das ações do store: `casasDoCompacto` é `slice(0, FAVORITAS_MAX)` do seletor, e um
 * simulacro do design system no teste com quatro reações tem "SKULL" como casa.
 */
export const HISTORICO_COMUM = "comum";

/** O histórico de uma casa; a que ainda não tem é vazia. */
export function historiaDa(
  grade: string,
  grades: Record<string, GradeDoHistorico>,
): GradeDoHistorico {
  return grades[grade] ?? { ultimas: [] };
}

/** As grades com a casa trocada pelo histórico novo; as outras ficam como estavam. */
function comHistorico(
  grades: Record<string, GradeDoHistorico>,
  grade: string,
  historia: GradeDoHistorico,
): Record<string, GradeDoHistorico> {
  return { ...grades, [grade]: { ...historiaDa(grade, grades), ...historia } };
}

export const useReacoesFavoritasStore = create<ReacoesFavoritasState>()(
  persist(
    () => ({
      grades: {},

      usar: (casa: string, tipo: string) => guardarUso(casa, tipo, false),

      // O toque já põe a reação na frente: a passada do seletor roda antes da reação ser postada, e
      // ela esconderia a tocada até a resposta da API se o histórico só mudasse depois.
      tocar: (casa: string, tipo: string) => guardarUso(casa, tipo, true),
    }),
    {
      name: REACOES_FAVORITAS_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s): ReacoesFavoritasStorageState => ({
        grades: comToques(s.grades),
      }),
      // A atualização (a função que o `persist` passa ao `set` dele) devolve as ações junto com a
      // grade: na chamada da página a grade é escrita pelo objeto (`{ grades }`) e a atualização só
      // herda as ações; no `setState` de fora elas vêm do estado de antes. Sem trocar a grade aqui,
      // a ação mantém o que a página acabou de escrever.
      merge: (guardado, atual: ReacoesFavoritasState): ReacoesFavoritasState => ({
        ...atual,
        grades: lerGrades() ?? atual.grades,
      }),
    },
  ),
);

/**
 * Põe a reação no histórico da casa, pela `usar` (a reação usada) ou pela `tocar` (o toque).
 *
 * A grade nova vai pelo objeto do `set`, pela página: a atualização (a função) é montada dentro do
 * `set` do `persist`, e ali o `set` do zustand troca o estado inteiro pelo que a função devolve —
 * a grade lida pelo `getState()` dentro dessa atualização seria a de antes do `set`.
 */
function guardarUso(casa: string, tipo: string, toque: boolean): unknown {
  const grades = lerGrades();
  if (!grades || !ehCasa(casa) || !ehTipoDeReacao(tipo)) return;
  // O toque só existe no reduzido: as casas dele, e uma reação que ele desenha.
  if (toque && !casasDoCompacto().includes(tipo)) return;
  const proxima = comUso(grades, casa, tipo, toque);
  return useReacoesFavoritasStore.setState({ grades: proxima });
}

/**
 * O histórico da casa com a reação usada (ou tocada) na frente.
 *
 * O histórico comum guarda a escolha como ela foi feita (a lista inteira do "+"); ele não desenha
 * o reduzido, então não é ele que troca a reação fora das casas pela do design system.
 */
function comUso(
  grades: Record<string, GradeDoHistorico>,
  casa: string,
  tipo: string,
  toque: boolean,
): Record<string, GradeDoHistorico> {
  const historia = historiaDa(casa, grades);
  const toques = historia.toques ?? {};
  // Relógio só para a ordem (o guardado não é data): agora é o maior relógio de todos.
  const agora = Math.max(0, ...Object.values(toques)) + 1;
  const todas = toque
    ? [tipo, ...anterioresDaFileira(historia.ultimas, tipo)]
    : usarReacao(historia.ultimas, tipo);
  const ultimas = normalizarUltimas(todas);
  return comHistorico(grades, casa, {
    ultimas,
    ...(toque ? { toques: normalizarToques({ ...toques, [tipo]: agora }) } : {}),
  });
}

/** As grades do estado; sem estado (o store ainda nascendo), nada. */
function lerGrades(): Record<string, GradeDoHistorico> | undefined {
  return useReacoesFavoritasStore.getState()?.grades;
}

/** O que o navegador guarda de cada casa: a lista e o relógio, sem o resto que possa ter vindo. */
function comToques(grades: Record<string, GradeDoHistorico>): Record<string, GradeDoHistorico> {
  return Object.fromEntries(
    Object.entries(grades).map(([grade, historia]) => [
      grade,
      { ultimas: historia.ultimas, toques: historia.toques ?? {} },
    ]),
  );
}

/** As chaves do `enois-reacoes-favoritas` que o formato antigo (favorita escolhida à mão) gravava. */
const CHAVES_DO_FORMATO_ANTIGO = ["favoritas", "escolheu"];

/**
 * Tira do navegador o que o formato antigo deixou.
 *
 * O `persist` só regrava quando o uso muda, então quem já tinha ajustado as favoritas por estrela
 * ficaria com `favoritas`/`escolheu` no `localStorage` até reagir de novo. E a hidratação, sem nada
 * novo para ler, pularia o aviso ao seletor — o reduzido desenharia com as últimas e mostraria a
 * lista inteira do design system. Apagar o resto do formato antigo deixa o arquivo com as últimas só.
 */
function apagarFormatoAntigo(): void {
  if (typeof localStorage === "undefined") return;
  const guardado = lerChave();
  if (!guardado) return;
  let dados: unknown;
  try {
    dados = JSON.parse(guardado);
  } catch {
    return;
  }
  const estado = (dados as { state?: Record<string, unknown> } | null)?.state;
  if (!estado || typeof estado !== "object") return;
  if (!CHAVES_DO_FORMATO_ANTIGO.some((chave) => chave in estado)) return;
  for (const chave of CHAVES_DO_FORMATO_ANTIGO) delete estado[chave];
  localStorage.setItem(REACOES_FAVORITAS_STORAGE_KEY, JSON.stringify(dados));
}

/**
 * Traz as últimas reações guardadas para dentro do store.
 *
 * O store nasce sem ler o navegador (`skipHydration`) para desenhar sempre o mesmo HTML no servidor
 * e no primeiro render; a leitura acontece depois da montagem, por quem monta o seletor.
 *
 * A leitura do navegador é feita aqui, e não pelo `rehydrate` do `persist`: um arquivo quebrado (ou
 * uma leitura que deu erro) deixa o `persist` para sempre sem avisar que terminou, e aí a passada do
 * seletor nunca vem e o reduzido não desenha. A forma do arquivo é a mesma do `persist`:
 * `{ state, version }`; a mesa é o `merge` das opções dele.
 */
export async function hidratarReacoesFavoritas(): Promise<void> {
  apagarFormatoAntigo();
  const dados = lerGuardado();
  const estado = useReacoesFavoritasStore.getState();
  const out = (atual: ReacoesFavoritasState | undefined) => ({
    ...(atual ?? estado),
    ...mergeDoPersist(dados?.state ?? undefined, atual ?? estado),
  });
  useReacoesFavoritasStore.setState(out);
}

/** O arquivo do navegador (`{ state, version }`); nada que não dê para ler vira arquivo vazio. */
function lerGuardado(): { state?: unknown } | null {
  const guardado = lerChave();
  if (!guardado) return null;
  try {
    return JSON.parse(guardado) as { state?: unknown } | null;
  } catch {
    return null;
  }
}

/** O texto da chave no navegador; sem navegador (ou sem permissão de leitura), nada. */
function lerChave(): string | null {
  try {
    return localStorage.getItem(REACOES_FAVORITAS_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** O `merge` das opções do `persist`: o que o navegador guardou por cima do estado atual. */
function mergeDoPersist(guardado: unknown, atual: ReacoesFavoritasState): ReacoesFavoritasState {
  // As grades vão na atualização, não no merge: o `merge` roda antes dela no `set` do `persist` e
  // sobrescreveria o que ela escreveu. Aqui fica só o que veio do navegador, normalizado.
  return { ...atual, grades: normalizarGrades((guardado as ReacoesFavoritasStorageState)?.grades) };
}

/** As grades guardadas, uma válida por casa; o que não é casa (ou não tem forma) sai. */
function normalizarGrades(valor: unknown): Record<string, GradeDoHistorico> {
  if (!valor || typeof valor !== "object") return {};
  const grades: Record<string, GradeDoHistorico> = {};
  for (const [grade, dados] of Object.entries(valor as Record<string, unknown>)) {
    if (ehCasa(grade)) grades[grade] = normalizar(dados);
  }
  return grades;
}
