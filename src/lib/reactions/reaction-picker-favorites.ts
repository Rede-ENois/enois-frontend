import { useEffect } from "react";

import { PURPLE_HEART_EMOJI, REACTION_PICKER_EMOJIS } from "@/constants/reaction-emojis";
import {
  HISTORICO_COMUM,
  REACOES_FAVORITAS_STORAGE_KEY,
  hidratarReacoesFavoritas,
  useReacoesFavoritasStore,
} from "@/stores/reacoes-favoritas.store";
import { PURPLE_HEART_REACTION } from "@/types/application/reaction/any-reaction-type";
import type { GradeDoHistorico } from "@/types/lib/reactions/grade-do-historico";
import type { RetratoDoCompacto } from "@/types/lib/reactions/retrato-do-compacto";

import { casasDoCompacto, fileiraDoCompacto } from "@/lib/reactions/favoritas";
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
/** A casa de uma figura do compacto, quando a figura é o código da casa. */
function casaDaGrade(figura: string): string | undefined {
  return casasDoCompacto().find((tipo) => REACTION_PICKER_EMOJIS[tipo] === figura);
}
/** A casa de uma reação pela sua figura: o caminho do arquivo e o emoji são a mesma casa. */
function casaDaFigura(figura: string | null): string | undefined {
  const texto = figura?.trim() ?? "";
  // O compacto põe o código do tipo na casa e a figura como texto dela; o design system às vezes põe
  // a figura na própria casa (e o coração roxo, o caminho do arquivo).
  if (casasDoCompacto().includes(texto)) return texto;
  const arquivo = /\/([a-z0-9_]+)\.[a-z]+$/i.exec(texto)?.[1]?.toUpperCase() ?? texto.toUpperCase();
  return casaDaGrade(arquivo) ?? casaDaGrade(texto.toUpperCase());
}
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
  const casas = [...grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")];
  const desenhadas = casas.map((el) => el.getAttribute("data-reaction-emoji") ?? "");
  // A casa do compacto é a da primeira casa que a grade desenha: a casa é o lugar do seletor (o
  // post, a mensagem), não o texto de cada reação.
  const casa = casaDaFigura(desenhadas[0] ?? null);
  const historia = casa ? useReacoesFavoritasStore.getState().grades[casa] : undefined;
  const fileira = fileiraDoCompacto(historia).filter((tipo) => desenhadas.includes(tipo));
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
  return JSON.stringify([alvo.fileira, alvo.texto.size, diferenças]);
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
 * Sem história guardada nesta casa, o compacto fica como o design system desenha: a fileira do
 * padrão já é o começo da grade dele, e esconder o resto não mudaria nada.
 */
function fileiraVale(historia: GradeDoHistorico | undefined): boolean {
  return (historia?.ultimas.length ?? 0) > 0;
}
function marcarCompacto(grade: HTMLElement): void {
  const alvo = retratoDoCompacto(grade);
  const popover = grade.closest<HTMLElement>(POPOVER);
  const assinatura = assinaturaDoCompacto(grade, alvo);
  if (popover?.dataset.fileira !== assinatura) {
    desenharCompacto(grade, alvo);
    if (popover) popover.dataset.fileira = assinatura;
  }
  const casa = casaDoCompacto(popover);
  const historia = casa ? useReacoesFavoritasStore.getState().grades[casa] : undefined;
  ajustar(popover, "data-reaction-favoritas-fileira", fileiraVale(historia) ? "sim" : null);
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
/** A casa do compacto de um popover: a primeira casa que ele desenha. */
function casaDoCompacto(popover: HTMLElement | null): string | undefined {
  const primeira = popover?.querySelector<HTMLElement>("[data-reaction-emoji]");
  const tipo = primeira?.getAttribute("data-reaction-emoji") ?? "";
  // A casa da grade é o código da primeira casa; a figura só serve para as versões do design system
  // que põem a figura no lugar do código (o coração roxo, o caminho do arquivo).
  return casasDoCompacto().includes(tipo) ? tipo : casaDaFigura(tipo);
}
/** A marca do `documentElement` da escuta de toque: ela é uma por documento, como no app. */
export const SEM_ESCUTA = "data-reaction-favoritas-toque";
/**
 * A grade do seletor não tem gancho do React: uma `capture` no documento, uma vez, cuida do uso.
 *
 * A reação tocada — no compacto ou no painel do "+" — vai para a frente das últimas usadas. O toque
 * que o design system já trata segue igual: o painel não muda de comportamento.
 *
 * A casa sai do popover que contém o alvo, na hora do clique. Procurar a partir do "seletor que a
 * escuta achou" foi a causa de um bug: varrendo de um seletor que já saiu da página, o navegador vai
 * até o `<body>` e de lá desce no seletor vivo; numa página sem seletor, ele ainda desce no
 * seletor removido, e o toque caiu na casa errada.
 */
function instalarToque(): void {
  if (document.documentElement.hasAttribute(SEM_ESCUTA)) return;
  document.documentElement.setAttribute(SEM_ESCUTA, "sim");
  document.addEventListener(
    "click",
    (evento) => {
      const alvo = evento.target instanceof Element ? evento.target : null;
      if (!alvo) return;
      // Só o toque na casa do seletor conta; a pílula de quem reagiu no post não é uma reação feita.
      const casa = alvo.closest<HTMLElement>("[data-reaction-emoji]");
      const popover = casa?.closest<HTMLElement>(POPOVER) ?? null;
      const grade = popover?.querySelector<HTMLElement>("div.grid.grid-cols-6");
      if (!casa || !popover || !grade?.contains(casa)) return;
      const tipo = casa.getAttribute("data-reaction-emoji");
      if (!tipo) return;
      // O histórico é da casa onde o seletor está; sem casa reconhecível (o painel do "+" aberto
      // sem o compacto ao lado, numa variante do design system), a escolha fica no histórico comum.
      const casaDoHistorico = casaDoCompacto(popover) ?? HISTORICO_COMUM;
      const estado = useReacoesFavoritasStore.getState();
      if (popover.querySelector('button[title="+"]')) {
        estado.tocar(casaDoHistorico, tipo);
      }
      estado.usar(casaDoHistorico, tipo);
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
      if (estado.grades === anterior.grades) return;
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
