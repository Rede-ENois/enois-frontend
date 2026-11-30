import { useEffect } from "react";

import { PURPLE_HEART_EMOJI } from "@/constants/reaction-emojis";
import {
  REACOES_FAVORITAS_STORAGE_KEY,
  hidratarReacoesFavoritas,
  useReacoesFavoritasStore,
} from "@/stores/reacoes-favoritas.store";
import { PURPLE_HEART_REACTION } from "@/types/application/reaction/any-reaction-type";
import type { RetratoDoCompacto } from "@/types/lib/reactions/retrato-do-compacto";

import { fileiraDasUltimas } from "@/lib/reactions/favoritas";
import { attachReactionPickerNav } from "@/lib/reactions/reaction-picker-nav";

/**
 * Põe as últimas reações usadas na fileira do seletor compacto.
 *
 * O seletor é do design system e desenha todas as reações: o compacto mostra as seis primeiras e um
 * "+", e o painel aberto pelo "+" mostra todas. Aqui, no DOM:
 *
 * - no compacto, cada reação ganha `data-reaction-na-fileira="sim"` se está entre as últimas
 *   usadas; o CSS põe essas nas primeiras casas, o "+" no fim, e esconde o resto (a posição no DOM
 *   é do React e não se mexe). Sem uso guardado, o compacto fica como o design system desenha;
 * - no painel do "+", nada muda: é a lista inteira do design system, como ele desenha;
 * - o toque numa reação — no compacto ou no painel — a leva para a frente das últimas usadas.
 */

/** O painel do seletor: o filho direto do wrapper. */
const POPOVER = "div[data-radix-popper-content-wrapper] > div";
/** A casa que entrou na fileira do compacto: a marca é só daqui (o `data-filled` é do app). */
export const FILEIRA_ATTR = "data-reaction-na-fileira";

const SEM_VARIACAO = /\uFE0F/g;

/**
 * A casa do seletor: com só o emoji dela, é assim que ela fica (o CSS pinta pela casa). Com o
 * caminho do arquivo — o que o design system põe no coração roxo —, o caminho é texto na casa e o
 * lugar dele é o emoji.
 */
function textoDaCasa(tipo: string, atual: string | null): string | null {
  const texto = atual?.trim() ?? "";
  if (!texto) return null;
  if (tipo === PURPLE_HEART_REACTION && texto.includes("/")) return PURPLE_HEART_EMOJI;
  return null;
}

/** Só mexe no DOM o que mudou: a passada roda a cada nó novo e não pode acordar o leitor dela. */
function ajustar(el: Element | null, atributo: string, valor: string | null): void {
  if (!el || el.getAttribute(atributo) === valor) return;
  if (valor === null) el.removeAttribute(atributo);
  else el.setAttribute(atributo, valor);
}

/** A casa (ou o "+") que vai para o fim da fileira: depois das últimas usadas. */
const FIM_DA_FILEIRA = 99;

function ajustarOrdem(el: HTMLElement, ordem: number | null): void {
  const atual = el.style.getPropertyValue("order");
  if (ordem === null) {
    if (atual !== "") el.style.removeProperty("order");
  } else if (atual !== String(ordem)) {
    el.style.setProperty("order", String(ordem));
  }
}

/**
 * O que a passada do compacto quer no DOM, sem tocar em nada: a fileira que o CSS desenha e o texto
 * das figurinhas que o design system deixou vazio. Sem diferença, a passada não escreve — e é a
 * escrita que a chama de novo (`attributes`/`characterData` acordam o leitor de glifos, que acorda
 * a passada).
 */
function retratoDoCompacto(grade: HTMLElement): RetratoDoCompacto {
  const { ultimas } = useReacoesFavoritasStore.getState();
  const casas = [...grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")];
  const elegiveis = casas.map((el) => el.getAttribute("data-reaction-emoji") ?? "");
  const fileira = fileiraDasUltimas(ultimas, elegiveis);
  const texto = new Map<HTMLElement, string>();
  for (const el of casas) {
    const tipo = el.getAttribute("data-reaction-emoji") ?? "";
    const casa = textoDaCasa(tipo, el.textContent);
    if (casa !== null) texto.set(el, casa);
  }
  return { fileira, texto };
}

function assinaturaDoCompacto(grade: HTMLElement, alvo: RetratoDoCompacto): string {
  const ordem = new Map<HTMLElement, number | null>();
  // A fileira é da grade inteira, o "+" inclusive: ele fica sempre no fim.
  const casas = grade.querySelectorAll<HTMLElement>("[data-reaction-emoji], button[title='+']");
  for (const el of casas) {
    const tipo = el.getAttribute("data-reaction-emoji") ?? "";
    const indice = tipo === "" ? -1 : alvo.fileira.indexOf(tipo);
    ordem.set(el, indice < 0 ? null : indice);
  }
  const diferenças = casas.length
    ? [...casas].filter((el) => {
        const naFileira = ordem.get(el) !== null;
        const fim = el.getAttribute("data-reaction-emoji") === null;
        return (
          el.style.getPropertyValue("order") !==
            (fim ? String(FIM_DA_FILEIRA) : naFileira ? String(ordem.get(el)) : "") ||
          el.getAttribute(FILEIRA_ATTR) !== (naFileira ? "sim" : null)
        );
      }).length
    : 0;
  return JSON.stringify([alvo.fileira, [...alvo.texto.keys()].length, diferenças]);
}

function desenharCompacto(grade: HTMLElement, alvo: RetratoDoCompacto): void {
  // Cada casa ocupa uma coluna; o "+" vem logo depois delas e as casas de fora saem do desenho, então
  // a grade tem exatamente uma coluna por casa desenhada — sem as colunas vazias de depois do "+".
  // Sem nenhuma usada, o compacto é o design system e tem o "+" como uma casa da grade dele: as
  // colunas são as de antes; com fileira, só as casas desenhadas é que ocupam coluna.
  const colunas = Math.max(alvo.fileira.length + 1, alvo.texto.size);
  const posicao = new Map<string, number>();
  alvo.fileira.forEach((tipo, i) => posicao.set(tipo, i));
  grade.style.setProperty("grid-template-columns", `repeat(${colunas}, minmax(0, 1fr))`);
  for (const el of grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")) {
    const tipo = el.getAttribute("data-reaction-emoji") ?? "";
    const indice = posicao.get(tipo);
    ajustar(el, FILEIRA_ATTR, indice === undefined ? null : "sim");
    ajustarOrdem(el, indice ?? null);
  }
  // O "+" no DOM vem no meio das casas do design system; na fileira ele é o último.
  const mais = grade.querySelector<HTMLElement>('button[title="+"]');
  if (mais) ajustarOrdem(mais, FIM_DA_FILEIRA);
  for (const [el, texto] of alvo.texto) el.textContent = texto;
}

/**
 * Sem últimas guardadas, o compacto fica como o design system desenha: a fileira do padrão já é o
 * começo da grade dele, e esconder o resto não mudaria nada.
 */
function fileiraVale(ultimas: readonly string[]): boolean {
  return ultimas.length > 0;
}

function marcarCompacto(grade: HTMLElement): void {
  const alvo = retratoDoCompacto(grade);
  const popover = grade.closest<HTMLElement>(POPOVER);
  const assinatura = assinaturaDoCompacto(grade, alvo);
  if (popover?.dataset.fileira !== assinatura) {
    desenharCompacto(grade, alvo);
    if (popover) popover.dataset.fileira = assinatura;
  }
  const ultimas = useReacoesFavoritasStore.getState().ultimas;
  ajustar(popover, "data-reaction-favoritas-fileira", fileiraVale(ultimas) ? "sim" : null);
}

/**
 * O painel do "+" desenha a lista inteira do design system: nenhuma casa da grade dele é
 * reordenada, marcada ou escondida, e o `order` da fileira do compacto não vale para ele.
 */
function limparPainel(grade: HTMLElement): void {
  const popover = grade.closest<HTMLElement>(POPOVER);
  ajustar(popover, "data-reaction-favoritas-fileira", null);
  for (const el of grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")) {
    ajustar(el, FILEIRA_ATTR, null);
    ajustarOrdem(el, null);
    ajustar(el, "data-favorita", null);
  }
  grade.style.removeProperty("grid-template-columns");
  const mais = grade.querySelector<HTMLElement>('button[title="+"]');
  if (mais) ajustarOrdem(mais, null);
}

export function attachReactionFavorites(root: ParentNode = document): void {
  instalarToque();
  for (const popover of root.querySelectorAll<HTMLElement>(POPOVER)) {
    const grade = popover.querySelector<HTMLElement>(":scope > div.grid.grid-cols-6");
    if (!grade) continue;
    // O compacto que vira painel pelo "+" continua sendo o compacto (a fileira dele vale): o painel
    // que já nasce expandido é o que não tem o botão "+", e ele fica como o design system desenhou.
    if (grade.querySelector('button[title="+"]')) marcarCompacto(grade);
    else limparPainel(grade);
  }
}

const INSTALADO = "data-reaction-favoritas-toque";

/**
 * A grade do seletor não tem gancho do React: uma `capture` no documento, uma vez, cuida do uso.
 *
 * A reação tocada — no compacto ou no painel do "+" — vai para a frente das últimas usadas. O toque
 * que o design system já trata segue igual: o painel não muda de comportamento.
 */
function instalarToque(): void {
  if (document.documentElement.hasAttribute(INSTALADO)) return;
  document.documentElement.setAttribute(INSTALADO, "sim");
  document.addEventListener(
    "click",
    (evento) => {
      const alvo = evento.target instanceof Element ? evento.target : null;
      if (!alvo) return;
      // Só o toque na casa do seletor conta; a pílula de quem reagiu no post não é uma reação feita.
      const casa = alvo.closest<HTMLElement>(
        "[data-radix-popper-content-wrapper] [data-reaction-emoji]",
      );
      if (!casa || !casa.closest("div.grid.grid-cols-6")) return;
      const tipo = casa.getAttribute("data-reaction-emoji");
      if (!tipo) return;
      useReacoesFavoritasStore.getState().usar(tipo);
    },
    true,
  );
}

/**
 * Mantém o seletor em dia com a fileira: a cada mudança do store (esta aba ou outra aba), a cada nó
 * novo do React no documento, e nas duas primeiras passadas (antes e depois da fileira guardada).
 *
 * A passada é uma só para o seletor inteiro — a fileira e a barra de rolagem do "+". Três
 * `MutationObserver` no documento, cada um com a própria varredura, foi o que travava a página.
 */
export function useReactionPickerFavorites(): void {
  useEffect(() => {
    if (typeof document === "undefined") return;
    let mudancas: MutationRecord[] = [];
    const passada = () => {
      attachReactionFavorites(document);
      // A barra de rolagem é da grade do "+" que largou o botão "+" (o compacto que virou painel
      // não é rolável). Ver o painel inteiro é o que a mantém no lugar quando o React troca os nós.
      attachReactionPickerNav(document, mudancas);
      mudancas = [];
    };
    passada();
    void hidratarReacoesFavoritas().then(passada);
    // O store já desenhou a fileira nova nesta passada; o ajuste de DOM dela voltaria aqui e
    // desfaria a fileira.
    let mudouFavoritas = false;
    const desinscrever = useReacoesFavoritasStore.subscribe((estado, anterior) => {
      if (estado.ultimas === anterior.ultimas) return;
      mudouFavoritas = true;
      try {
        passada();
      } finally {
        mudouFavoritas = false;
      }
    });
    const observer = new MutationObserver((removidas) => {
      if (mudouFavoritas) return;
      mudancas = removidas;
      passada();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    // Outra aba mudou a fileira: o store avisa e o seletor aberto se ajeita.
    const storage = (evento: StorageEvent) => {
      if (evento.key !== null && evento.key !== REACOES_FAVORITAS_STORAGE_KEY) return;
      void hidratarReacoesFavoritas().then(passada);
    };
    window.addEventListener("storage", storage);
    return () => {
      desinscrever();
      observer.disconnect();
      window.removeEventListener("storage", storage);
    };
  }, []);
}
