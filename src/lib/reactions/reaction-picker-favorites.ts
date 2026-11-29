import { useEffect } from "react";

import {
  PURPLE_HEART_EMOJI,
  REACTION_FIGURE_EMOJIS,
  REACTION_PICKER_ORDER,
} from "@/constants/reaction-emojis";
import {
  REACOES_FAVORITAS_STORAGE_KEY,
  hidratarReacoesFavoritas,
  useReacoesFavoritasStore,
} from "@/stores/reacoes-favoritas.store";
import { PURPLE_HEART_REACTION } from "@/types/application/reaction/any-reaction-type";
import type { RetratoDoCompacto } from "@/types/lib/reactions/retrato-do-compacto";

import { getEnoisEmojiByCode } from "@/lib/emotes/enois-pack";
import { FAVORITAS_MAX, FAVORITAS_PADRAO, fileiraDaEscolha } from "@/lib/reactions/favoritas";
import { attachReactionPickerNav } from "@/lib/reactions/reaction-picker-nav";

/**
 * Põe a fileira de reações favoritas da pessoa no seletor.
 *
 * O seletor é do design system e desenha todas as reações: o compacto mostra as seis primeiras e um
 * "+", e o modal aberto pelo "+" mostra todas. Aqui, no DOM:
 *
 * - no compacto, cada reação ganha `data-reaction-na-fileira="sim"` se está na fileira; o CSS põe as favoritas
 *   nas primeiras casas e troca pelo `order` (a posição no DOM é do React e não se mexe). Quem
 *   nunca escolheu vê o padrão (joinha e coração roxo); com a fileira vazia fica só o "+", que abre
 *   a lista inteira;
 * - no modal, a lista ganha uma barra no topo: a fileira de agora, com a estrela para tirar e setas
 *   para mudar a ordem; o toque na grade põe (e tira) da fileira.
 */

const ESCOLHA_ATTR = "data-reaction-favoritas";

/**
 * O painel do seletor. Tem que ser filho direto do wrapper: a barra de favoritas também é filha
 * direta (ela é o popover que a regra casava), e a passada a leria como seletor.
 */
const POPOVER = "div[data-radix-popper-content-wrapper] > div:not([data-reaction-favoritas])";
/** A casa que entrou na fileira do compacto: a marca é só daqui (o `data-filled` é do app). */
export const FILEIRA_ATTR = "data-reaction-na-fileira";

const ICONE_TRACO =
  '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';

const ICONE = {
  esquerda: `${ICONE_TRACO}<path d="m15 18-6-6 6-6"/></svg>`,
  direita: `${ICONE_TRACO}<path d="m9 18 6-6-6-6"/></svg>`,
  estrelaCheia:
    '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.2l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.4l5.9-.9z"/></svg>',
};

export const LABELS = {
  titulo: "Suas reações favoritas",
  vazio: `Toque nas reações da lista para escolher até ${FAVORITAS_MAX} favoritas.`,
  desfavoritar: "Tirar dos favoritos",
  esquerda: "Mover para a esquerda",
  direita: "Mover para a direita",
  salvo: "Reações favoritas salvas",
  arrastar: "Arraste para mudar a ordem",
};

/**
 * A figura com que a fileira de favoritas desenha a reação: o próprio texto do seletor
 * (`REACTION_FIGURE_EMOJIS`), que é o que o CSS da casa casa; o coração roxo vai no código com que
 * ele é escrito no texto (`:enois_heart_purple:`), que o leitor de glifo desenha como 💜.
 *
 * O ícone que a passada põe na fileira mostra esse texto dentro do `[data-reaction-emoji]`: nas
 * regras por tipo, a casa citada por último leva a figura dela (`--enois-reaction-img`), e o
 * `::before` dela pinta a figura em cima do emoji.
 *
 * A casa da grade não recebe esse texto: ela fica como o design system desenhou. Trocar o texto
 * dela pela figura de outro tipo (vários tipos têm a mesma figura) e tirá-la de dentro do
 * `[data-reaction-emoji]` deixava a grade sem figura no primeiro clique do "+" (#1226).
 */
function figuraDaFileira(tipo: string): string | null {
  if (tipo === PURPLE_HEART_REACTION) {
    const codigo = getEnoisEmojiByCode("enois_heart_purple")?.code;
    return codigo ? `:${codigo}:` : null;
  }
  return (REACTION_FIGURE_EMOJIS as Record<string, string>)[tipo] ?? null;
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

/** A fileira do compacto, ou `null` para deixar o desenho do design system como está. */
function fileiraDoCompacto(favoritas: string[], escolheu: boolean): string[] | null {
  if (escolheu) return favoritas;
  const mesmoPadrao =
    FAVORITAS_PADRAO[0] === REACTION_PICKER_ORDER[0] &&
    FAVORITAS_PADRAO[1] === REACTION_PICKER_ORDER[1];
  return mesmoPadrao ? null : [...FAVORITAS_PADRAO];
}

/** Só mexe no DOM o que mudou: a passada roda a cada nó novo e não pode acordar o leitor dela. */
function ajustar(el: Element | null, atributo: string, valor: string | null): void {
  if (!el || el.getAttribute(atributo) === valor) return;
  if (valor === null) el.removeAttribute(atributo);
  else el.setAttribute(atributo, valor);
}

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
  const { favoritas, escolheu } = useReacoesFavoritasStore.getState();
  const fileira = fileiraDoCompacto(favoritas, escolheu);
  const texto = new Map<HTMLElement, string>();
  // Só a casa do seletor: a da fileira da barra é da barra, e o texto dela não é lido aqui.
  for (const el of grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")) {
    const tipo = el.getAttribute("data-reaction-emoji") ?? "";
    const casa = textoDaCasa(tipo, el.textContent);
    if (casa !== null) texto.set(el, casa);
  }
  return { fileira, texto };
}

function assinaturaDoCompacto(grade: HTMLElement, alvo: RetratoDoCompacto): string {
  const ordem = new Map<HTMLElement, number | null>();
  const casas = grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]");
  for (const el of casas) {
    const tipo = el.getAttribute("data-reaction-emoji") ?? "";
    const indice = alvo.fileira?.indexOf(tipo) ?? -1;
    ordem.set(el, indice < 0 ? null : indice);
  }
  const diferenças = casas.length
    ? [...casas].filter((el) => {
        const naFileira = ordem.get(el) !== null;
        return (
          el.style.getPropertyValue("order") !== (naFileira ? String(ordem.get(el)) : "") ||
          el.getAttribute(FILEIRA_ATTR) !== (naFileira ? "sim" : null)
        );
      }).length
    : 0;
  return JSON.stringify([alvo.fileira, [...alvo.texto.keys()].length, diferenças]);
}

function desenharCompacto(grade: HTMLElement, alvo: RetratoDoCompacto): void {
  const posicao = new Map<string, number>();
  alvo.fileira?.forEach((tipo, i) => posicao.set(tipo, i));
  for (const el of grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")) {
    const tipo = el.getAttribute("data-reaction-emoji") ?? "";
    const indice = posicao.get(tipo);
    ajustar(el, FILEIRA_ATTR, indice === undefined ? null : "sim");
    ajustarOrdem(el, indice ?? null);
  }
  for (const [el, texto] of alvo.texto) el.textContent = texto;
}

function marcarCompacto(grade: HTMLElement): void {
  const alvo = retratoDoCompacto(grade);
  const popover = grade.closest<HTMLElement>(POPOVER);
  const assinatura = assinaturaDoCompacto(grade, alvo);
  if (popover?.dataset.fileira !== assinatura) {
    desenharCompacto(grade, alvo);
    if (popover) popover.dataset.fileira = assinatura;
  }
  ajustar(popover, "data-reaction-favoritas-fileira", alvo.fileira ? "sim" : null);
  // O painel do "+" pode ter deixado a barra de favoritas: o compacto é só a fileira.
  if (alvo.fileira && popover) {
    for (const barra of popover.querySelectorAll<HTMLElement>(`:scope > [${ESCOLHA_ATTR}]`)) {
      barra.remove();
    }
  }
}

const ARRASTO_MINIMO = 4;

/**
 * Arrastar a casa põe a favorita na posição em que ela é solta (mouse e toque).
 *
 * O `pointerdown` na casa — fora dos botões — a segura; o movimento para o lado a acompanha e o
 * `pointerup` destrava. A posição nova é a casa que mais ficou encoberta pela casa arrastada (a
 * comparação de retângulos já leva em conta o `transform`), e um arrasto pequeno não mexe em nada.
 * O deslize vertical fica com a rolagem do popover, que segue rolando a lista de reações.
 */
function instalarArrasto(lista: HTMLElement): void {
  if (lista.dataset.arrasto === "sim") return;
  lista.dataset.arrasto = "sim";
  let arrastada: HTMLElement | null = null;
  let inicioX = 0;
  let inicioY = 0;

  const limpar = () => {
    if (!arrastada) return;
    arrastada.removeAttribute("data-arrastando");
    arrastada.style.removeProperty("transform");
    arrastada = null;
  };

  lista.addEventListener("pointerdown", (evento) => {
    const alvo = evento.target instanceof Element ? evento.target : null;
    if (!alvo || !evento.isPrimary || alvo.closest("button")) return;
    const casa = alvo.closest<HTMLElement>("[data-reaction-favorita]");
    if (!casa || !lista.contains(casa)) return;
    arrastada = casa;
    inicioX = evento.clientX;
    inicioY = evento.clientY;
  });

  lista.addEventListener("pointermove", (evento) => {
    if (!arrastada) return;
    const dx = evento.clientX - inicioX;
    const dy = evento.clientY - inicioY;
    if (!arrastada.hasAttribute("data-arrastando")) {
      if (Math.abs(dx) < ARRASTO_MINIMO && Math.abs(dy) < ARRASTO_MINIMO) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        // Deslize vertical: a pessoa está rolando, não arrastando.
        arrastada = null;
        return;
      }
      arrastada.setAttribute("data-arrastando", "sim");
    }
    arrastada.style.transform = `translateX(${dx}px)`;
  });

  const soltar = (cancelou: boolean) => {
    const casa = arrastada;
    const saiu = casa?.hasAttribute("data-arrastando") ?? false;
    // A medida tem de ser com o `transform` ainda na casa: é ele que mostra onde ela foi solta.
    const caixa = casa?.getBoundingClientRect();
    limpar();
    if (!casa || cancelou || !saiu || !caixa) return;
    const tipo = casa.getAttribute("data-reaction-favorita") ?? "";
    let melhor: Element | null = null;
    let coberta = 0;
    for (const outra of lista.children) {
      if (outra === casa) continue;
      const r = outra.getBoundingClientRect();
      const sobreposta = Math.max(0, Math.min(caixa.right, r.right) - Math.max(caixa.left, r.left));
      if (sobreposta > coberta) {
        coberta = sobreposta;
        melhor = outra;
      }
    }
    if (!tipo || !melhor) return;
    const indice = [...lista.children].indexOf(melhor);
    if (indice >= 0) useReacoesFavoritasStore.getState().posicionar(tipo, indice);
  };
  lista.addEventListener("pointerup", () => soltar(false));
  lista.addEventListener("pointercancel", () => soltar(true));
}

/**
 * Põe as favoritas na fileira do seletor aberto pelo "+", antes da lista inteira.
 *
 * A grade expandida é do design system e mostra as reações na ordem dele; a fileira traz as
 * favoritas — que podem ser de qualquer parte da lista — para as primeiras casas, cada uma uma vez
 * só (a casa original fica com o mesmo `order`, então as seguintes se ajeitam sozinhas). Reagir
 * continua sendo pelo botão da reação: a fileira só muda onde a reação aparece.
 */
function marcarFileira(grade: HTMLElement, fileira: readonly string[]): void {
  const posicao = new Map(fileira.map((tipo, i) => [tipo, i]));
  for (const el of grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")) {
    ajustarOrdem(el, posicao.get(el.getAttribute("data-reaction-emoji") ?? "") ?? null);
  }
}

/** A seta da casa: troca com a vizinha, que é o atalho do arrasto (e o único com teclado). */
function mover(tipo: string, direcao: -1 | 1): void {
  useReacoesFavoritasStore.getState().mover(tipo, direcao);
}

function botaoDeIcone(
  icone: string,
  rotulo: string,
  desabilitado: boolean,
  acao?: () => void,
): HTMLButtonElement {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.innerHTML = icone;
  botao.setAttribute("aria-label", rotulo);
  botao.title = rotulo;
  botao.disabled = desabilitado;
  botao.addEventListener("click", (evento) => {
    evento.stopPropagation();
    acao?.();
  });
  return botao;
}

/**
 * A figura da reação como o seletor a desenha: o CSS pinta `[data-reaction-emoji]`, com ou sem o
 * seletor de variação (`🤩` × `🤩︎`, ver o teste de `reaction-figures`).
 */
function criarIcone(tipo: string): HTMLElement {
  const icone = document.createElement("span");
  icone.className = "h-4";
  icone.setAttribute("data-reaction-emoji", tipo);
  icone.append(figuraDaFileira(tipo) ?? tipo);
  return icone;
}

function itemDaFileira(tipo: string, fileira: readonly string[]): HTMLElement {
  const item = document.createElement("div");
  item.setAttribute("data-reaction-favorita", tipo);
  const i = fileira.indexOf(tipo);
  // A casa inteira é a pega do arrasto: no touch não há hover, e as setas ficam pequenas.
  item.title = LABELS.arrastar;
  item.append(
    botaoDeIcone(ICONE.estrelaCheia, LABELS.desfavoritar, false, () => {
      useReacoesFavoritasStore.getState().alternar(tipo);
      avisar(LABELS.salvo);
    }),
    criarIcone(tipo),
    botaoDeIcone(ICONE.esquerda, LABELS.esquerda, i <= 0, () => mover(tipo, -1)),
    botaoDeIcone(ICONE.direita, LABELS.direita, i < 0 || i >= fileira.length - 1, () =>
      mover(tipo, 1),
    ),
  );
  return item;
}

function montarBarra(grade: HTMLElement): HTMLElement {
  const barra = document.createElement("div");
  barra.setAttribute(ESCOLHA_ATTR, "true");
  const cabecalho = document.createElement("div");
  cabecalho.setAttribute("data-reaction-favoritas-cabecalho", "true");
  const titulo = document.createElement("strong");
  titulo.textContent = LABELS.titulo;
  const contagem = document.createElement("span");
  contagem.setAttribute("data-reaction-favoritas-contagem", "true");
  cabecalho.append(titulo, contagem);
  const fileira = document.createElement("div");
  fileira.setAttribute("data-reaction-favoritas-barra", "true");
  const vazio = document.createElement("p");
  vazio.setAttribute("data-reaction-favoritas-vazio", "true");
  vazio.textContent = LABELS.vazio;
  barra.append(cabecalho, fileira, vazio);
  // Antes da grade: quem escolhe vê a fileira antes de rolar a lista inteira.
  grade.insertAdjacentElement("beforebegin", barra);
  return barra;
}

function marcarExpandido(grade: HTMLElement): void {
  // O compacto que vira painel pelo "+" é a fileira do compacto: a barra de escolha é do painel
  // que já nasce expandido (sem o botão "+").
  const popover = grade.closest<HTMLElement>(POPOVER);
  if (popover?.querySelector('button[title="+"]')) return;
  const { favoritas, escolheu } = useReacoesFavoritasStore.getState();
  const elegiveis = [...grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")].map(
    (el) => el.getAttribute("data-reaction-emoji") ?? "",
  );
  const fileira = fileiraDaEscolha(escolheu ? favoritas : FAVORITAS_PADRAO, elegiveis);

  let barra = grade.parentElement?.querySelector<HTMLElement>(`:scope > [${ESCOLHA_ATTR}]`);
  if (!barra) barra = montarBarra(grade);
  const assinatura = JSON.stringify([fileira, elegiveis.length]);
  if (barra.dataset.assinatura !== assinatura) {
    barra.dataset.assinatura = assinatura;
    const lista = barra.querySelector<HTMLElement>("[data-reaction-favoritas-barra]");
    const vazio = barra.querySelector<HTMLElement>("[data-reaction-favoritas-vazio]");
    const contagem = barra.querySelector<HTMLElement>("[data-reaction-favoritas-contagem]");
    if (contagem) contagem.textContent = `${fileira.length}/${FAVORITAS_MAX}`;
    const novos = fileira.map((tipo) => itemDaFileira(tipo, fileira));
    // Troca o conteúdo só quando outra coisa o pôs lá (nó novo do React): a barra em si não muda
    // posição no DOM, e trocá-la a cada clique tirava o foco do botão tocado.
    if (!lista || lista.dataset.assinatura !== assinatura) {
      lista?.replaceChildren(...novos);
      if (lista) {
        lista.dataset.assinatura = assinatura;
        instalarArrasto(lista);
      }
    }
    if (vazio) vazio.hidden = fileira.length > 0;
  }

  // A grade mostra quais são as favoritas: o CSS põe a estrela no canto de quem não é.
  for (const el of grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")) {
    const tipo = el.getAttribute("data-reaction-emoji") ?? "";
    ajustar(el, "data-favorita", fileira.includes(tipo) ? "sim" : "nao");
  }
  marcarFileira(grade, fileira);
}

/** Os avisos do seletor ("Reações favoritas salvas"): quem mostra é o gancho, sem nó próprio. */
const avisos: string[] = [];

export function tirarAvisos(): string[] {
  return avisos.splice(0);
}

function avisar(texto: string): void {
  avisos.push(texto);
}

export function attachReactionFavorites(root: ParentNode = document): void {
  instalarToque();
  for (const popover of root.querySelectorAll<HTMLElement>(POPOVER)) {
    // A grade do seletor é filha direta do painel: a da barra de favoritas não é lida como seletor.
    const grade = popover.querySelector<HTMLElement>(":scope > div.grid.grid-cols-6");
    if (!grade) continue;
    // O compacto que vira painel pelo "+" continua sendo o compacto (a fileira dele vale): o painel
    // que já nasce expandido é o que não tem o botão "+".
    if (grade.querySelector('button[title="+"]')) {
      marcarCompacto(grade);
      continue;
    }
    popover.removeAttribute("data-reaction-favoritas-fileira");
    marcarExpandido(grade);
  }
}

const INSTALADO = "data-reaction-favoritas-toque";

/**
 * A grade não tem gancho do React: um `capture` no documento, uma vez, cuida do toque.
 *
 * Reagir e escolher são o mesmo toque: a reação nova entra na fileira (se couber) e a que já é
 * favorita só reage. Tirar da fileira é pela estrela da barra.
 */
function instalarToque(): void {
  if (document.documentElement.hasAttribute(INSTALADO)) return;
  document.documentElement.setAttribute(INSTALADO, "sim");
  document.addEventListener(
    "click",
    (evento) => {
      const alvo = evento.target instanceof Element ? evento.target : null;
      if (!alvo) return;
      // A figurinha da barra reagiria duas vezes (o clique dela vai também à grade).
      if (alvo.closest("[data-reaction-favorita]")) return;

      if (alvo.closest(`[${ESCOLHA_ATTR}]`)) return;
      const tipo = alvo
        .closest<HTMLElement>("[data-reaction-emoji]")
        ?.getAttribute("data-reaction-emoji");
      const grade = alvo.closest("div.grid.grid-cols-6");
      if (!tipo || !grade || grade.querySelector('button[title="+"]')) return;
      if (!grade.closest("[data-radix-popper-content-wrapper]")) return;
      const { favoritas, escolheu } = useReacoesFavoritasStore.getState();
      const atual = escolheu ? favoritas : [...FAVORITAS_PADRAO];
      if (!atual.includes(tipo) && atual.length >= FAVORITAS_MAX) return;
      useReacoesFavoritasStore.getState().alternar(tipo);
      avisar(LABELS.salvo);
    },
    true,
  );
}

/**
 * Mantém o seletor em dia com a fileira: a cada mudança do store (esta aba, outra aba ou escolha na
 * barra), a cada nó novo do React no documento, e nas duas primeiras passadas (antes e depois da
 * fileira guardada).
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
      if (estado.favoritas === anterior.favoritas && estado.escolheu === anterior.escolheu) return;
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
