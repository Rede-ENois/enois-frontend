import type { ReacoesFavoritasState } from "@/types/stores/reacoes-favoritas-state";
import type { ReacoesFavoritasStorageState } from "@/types/stores/reacoes-favoritas-storage-state";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { FAVORITAS_MAX, ehTipoDeReacao, usarReacao } from "@/lib/reactions/favoritas";

/** A chave do `localStorage` onde ficam as últimas reações usadas (a mesma nas duas abas). */
export const REACOES_FAVORITAS_STORAGE_KEY = "enois-reacoes-favoritas";

/**
 * Traz as últimas reações guardadas para uma forma válida.
 *
 * Nada do que veio do navegador é confiável: o código tem de ser uma reação (`LIKE`, `HEART_PURPLE`),
 * sem repetir e no máximo `FAVORITAS_MAX`; o resto da lista é descartado e o excesso, cortado. Lista
 * vazia fica vazia: o compacto mostra o desenho do design system até a primeira reação usada.
 *
 * O formato antigo (`favoritas` + `escolheu`, da fileira escolhida à mão) não é lido: aquela lista
 * era a escolha, não o uso.
 */
function normalizar(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [];
  const fileira: string[] = [];
  for (const item of valor) {
    if (ehTipoDeReacao(item) && !fileira.includes(item) && fileira.length < FAVORITAS_MAX) {
      fileira.push(item);
    }
  }
  return fileira;
}

export const useReacoesFavoritasStore = create<ReacoesFavoritasState>()(
  persist(
    (set) => ({
      ultimas: [],

      usar: (tipo: string) => set((s) => ({ ultimas: usarReacao(s.ultimas, tipo) })),
    }),
    {
      name: REACOES_FAVORITAS_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s): ReacoesFavoritasStorageState => ({ ultimas: s.ultimas }),
      merge: mergeDoPersist,
    },
  ),
);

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
  useReacoesFavoritasStore.setState(
    { ...estado, ...mergeDoPersist(dados?.state ?? undefined, estado) },
    true,
  );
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
function mergeDoPersist<T>(guardado: unknown, atual: T): T {
  const valor = (guardado ?? {}) as ReacoesFavoritasStorageState;
  return { ...atual, ultimas: normalizar(valor.ultimas) };
}
