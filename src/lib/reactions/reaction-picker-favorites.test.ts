// @vitest-environment jsdom
import { PURPLE_HEART_EMOJI, REACTION_PICKER_EMOJIS } from "@/constants/reaction-emojis";
import {
  REACOES_FAVORITAS_STORAGE_KEY,
  useReacoesFavoritasStore,
} from "@/stores/reacoes-favoritas.store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FAVORITAS_PADRAO } from "./favoritas";
import { LABELS, attachReactionFavorites, tirarAvisos } from "./reaction-picker-favorites";

const TIPOS = ["LIKE", "HEART_PURPLE", "LOVE", "LAUGH", "ROFL", "SKULL", "WOW", "SAD"];

/**
 * A casa como o design system a desenha no painel do "+": o `data-reaction-emoji` fica no próprio
 * botão e o texto é o valor de `REACTION_PICKER_EMOJIS` (o emoji, ou o caminho do coração roxo).
 */
function montarSeletor(
  expandido: boolean,
  tipos: readonly string[] = TIPOS,
): { popover: HTMLElement; grade: HTMLElement } {
  const wrapper = document.createElement("div");
  wrapper.setAttribute("data-radix-popper-content-wrapper", "");
  const popover = document.createElement("div");
  const grade = document.createElement("div");
  grade.className = "grid grid-cols-6";
  for (const tipo of tipos) {
    const botao = document.createElement("button");
    botao.setAttribute("data-reaction-emoji", tipo);
    botao.textContent = REACTION_PICKER_EMOJIS[tipo] ?? "";
    botao.title = tipo;
    grade.append(botao);
  }
  if (!expandido) {
    const mais = document.createElement("button");
    mais.title = "+";
    grade.append(mais);
  }
  popover.append(grade);
  wrapper.append(popover);
  document.body.append(wrapper);
  return { popover, grade };
}

/** Quem está favorita na grade, na ordem do store (a mesma do `data-reaction-na-fileira`). */
/** O compacto de verdade: a figura vem pelo CSS e o coração roxo chega como o caminho do arquivo. */
function montarComoODesignSystem(): { popover: HTMLElement; grade: HTMLElement } {
  const { popover, grade } = montarSeletor(false);
  for (const botao of grade.querySelectorAll<HTMLButtonElement>("button[data-reaction-emoji]")) {
    botao.removeAttribute("data-reaction-emoji");
  }
  grade.innerHTML = "";
  const figuras: [string, string][] = [
    ["LIKE", "👍"],
    ["HEART_PURPLE", "/emojis/enois/heart_purple.svg"],
    ["LOVE", "❤️"],
    ["LAUGH", "😂"],
    ["ROFL", "🤣"],
    ["+", "+"],
  ];
  for (const [tipo, figura] of figuras) {
    const botao = document.createElement("button");
    if (tipo !== "+") botao.dataset.reactionEmoji = tipo;
    else botao.title = "+";
    botao.textContent = figura;
    grade.append(botao);
  }
  return { popover, grade };
}

function marcadas(grade: HTMLElement): string[] {
  return [...grade.querySelectorAll<HTMLElement>('[data-reaction-na-fileira="sim"]')].map(
    (el) => el.getAttribute("data-reaction-emoji") ?? "",
  );
}

/** A ordem em que a grade expandida desenha as reações (o `order` inline e, depois, a do DOM). */
function ordemDaGrade(grade: HTMLElement): string[] {
  return [...grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")]
    .map((el) => ({ tipo: el.getAttribute("data-reaction-emoji") ?? "", order: el.style.order }))
    .sort((a, b) => {
      const oa = a.order ? Number(a.order) : Infinity;
      const ob = b.order ? Number(b.order) : Infinity;
      return oa !== ob ? oa - ob : 0;
    })
    .map((item) => item.tipo);
}

function fileiraDoModal(popover: HTMLElement): string[] {
  return [...popover.querySelectorAll<HTMLElement>("[data-reaction-favorita]")].map(
    (el) => el.getAttribute("data-reaction-favorita") ?? "",
  );
}

describe("attachReactionFavorites", () => {
  beforeEach(() => {
    // O store da página é o mesmo do teste: começa onde o app começa (a escolha guardada no navegador).
    useReacoesFavoritasStore.setState({ favoritas: [...FAVORITAS_PADRAO], escolheu: false });
  });

  afterEach(() => {
    // A escolha fica no navegador, e o gancho da página hidrata dela: o teste seguinte começaria
    // com a fileira que o teste anterior deixou.
    window.localStorage.removeItem(REACOES_FAVORITAS_STORAGE_KEY);
    tirarAvisos();
    // A escuta de toque fica: é uma por documento no app também, e removê-la aqui deixaria o
    // `document` com uma escuta por teste — cada uma alternaria a favorita do teste seguinte.
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("sem escolha, deixa o compacto do design system como está", () => {
    const { popover, grade } = montarSeletor(false);
    attachReactionFavorites(document);
    expect(marcadas(grade)).toEqual([]);
    expect(popover.hasAttribute("data-reaction-favoritas-fileira")).toBe(false);
  });

  it("no compacto, põe só as favoritas nas primeiras casas, na ordem da escolha", () => {
    useReacoesFavoritasStore.setState({ favoritas: ["LAUGH", "LIKE"], escolheu: true });
    const { popover, grade } = montarSeletor(false);
    attachReactionFavorites(document);
    expect(popover.getAttribute("data-reaction-favoritas-fileira")).toBe("sim");
    expect(marcadas(grade)).toEqual(["LIKE", "LAUGH"]);
    const risos = grade.querySelector<HTMLElement>('[data-reaction-emoji="LAUGH"]');
    expect(risos?.style.getPropertyValue("order")).toBe("0");
  });

  it('fileira vazia esconde todas as reações do compacto e deixa o "+" — que reabre a lista', () => {
    useReacoesFavoritasStore.setState({ favoritas: [], escolheu: true });
    const { popover, grade } = montarSeletor(false);
    attachReactionFavorites(document);
    expect(popover.getAttribute("data-reaction-favoritas-fileira")).toBe("sim");
    expect(marcadas(grade)).toEqual([]);
    expect(grade.querySelector('button[title="+"]')).not.toBeNull();
  });

  it("no compacto do DS, a casa fica como ele desenhou; o coração roxo sai do caminho do arquivo", () => {
    useReacoesFavoritasStore.setState({ favoritas: ["LIKE", "HEART_PURPLE"], escolheu: true });
    const { grade } = montarComoODesignSystem();
    attachReactionFavorites(document);
    const coracao = grade.querySelector<HTMLButtonElement>('[data-reaction-emoji="HEART_PURPLE"]');
    // O caminho é texto dentro da casa, e o CSS pinta pelo emoji dela.
    expect(coracao?.textContent).toBe(PURPLE_HEART_EMOJI);
    // A casa do design system é dele: o emoji fica onde está (o CSS pinta a figura por ela).
    const joinha = grade.querySelector<HTMLButtonElement>('[data-reaction-emoji="LIKE"]');
    expect(joinha?.textContent).toBe("👍");
    expect(joinha?.getAttribute("data-enois-reaction-glyph")).toBeNull();
    // Uma vez basta: a cada nó novo do React o hook roda de novo, e a casa não muda mais.
    attachReactionFavorites(document);
    expect(coracao?.textContent).toBe(PURPLE_HEART_EMOJI);
    expect(grade.querySelector('[data-reaction-emoji="LOVE"]')?.textContent).toBe("❤️");
  });

  it("no compacto do DS, o botão de figura que ficou sem texto fica como o site desenhou", () => {
    const { grade } = montarComoODesignSystem();
    const risos = grade.querySelector<HTMLButtonElement>('[data-reaction-emoji="LAUGH"]');
    if (risos) risos.textContent = "";
    attachReactionFavorites(document);
    // O CSS pinta a casa; escrever o emoji nela era o que a grade do "+" quebrava no 1º clique.
    expect(risos?.textContent).toBe("");
  });

  it("no modal, monta a barra da fileira com estrela e setas", () => {
    useReacoesFavoritasStore.setState({ favoritas: ["LIKE", "LAUGH", "LOVE"], escolheu: true });
    const { popover } = montarSeletor(true);
    attachReactionFavorites(document);
    const barra = popover.querySelector("[data-reaction-favoritas]");
    expect(barra).not.toBeNull();
    expect(fileiraDoModal(popover)).toEqual(["LIKE", "LAUGH", "LOVE"]);
    expect(barra?.querySelector("[data-reaction-favoritas-contagem]")?.textContent).toBe("3/5");
    const primeira = barra?.querySelector<HTMLElement>('[data-reaction-favorita="LIKE"]');
    expect(
      primeira?.querySelector<HTMLButtonElement>('button[aria-label="Mover para a esquerda"]')
        ?.disabled,
    ).toBe(true);
    expect(barra?.querySelector("[data-reaction-favoritas-vazio]")?.hasAttribute("hidden")).toBe(
      true,
    );
  });

  it("a barra desenha a figura da reação, não o nome do tipo (#1226)", () => {
    // A casa da grade só tem texto em bruto (o nome do tipo, antes do leitor de glifo): a barra
    // recebia esse texto, o CSS escondia e sobrava o quadrado com as setas.
    useReacoesFavoritasStore.setState({
      favoritas: ["LIKE", "LAUGH", "HEART_PURPLE"],
      escolheu: true,
    });
    const { popover } = montarSeletor(true);
    attachReactionFavorites(document);
    const icone = (tipo: string) =>
      popover.querySelector<HTMLElement>(
        `[data-reaction-favorita="${tipo}"] > [data-reaction-emoji]`,
      )?.textContent;
    // O texto é o do seletor (o que o CSS dela casa), e não a figura com o seletor de variação.
    expect(icone("LIKE")).toBe(REACTION_PICKER_EMOJIS.LIKE);
    expect(icone("LAUGH")).toBe(REACTION_PICKER_EMOJIS.LAUGH);
    // O coração roxo é o código que o leitor de glifo desenha (o caminho do arquivo não pinta).
    expect(icone("HEART_PURPLE")).toBe(":enois_heart_purple:");
  });

  it("a estrela da barra avisa pelo toast do app (a passada não cria nó no body)", () => {
    useReacoesFavoritasStore.setState({ favoritas: ["LIKE"], escolheu: true });
    const { popover } = montarSeletor(true);
    attachReactionFavorites(document);
    const antes = document.body.querySelectorAll("*").length;
    popover
      .querySelector<HTMLButtonElement>(
        `[data-reaction-favorita="LIKE"] button[aria-label="${LABELS.desfavoritar}"]`,
      )
      ?.click();
    expect(document.body.querySelectorAll("*").length).toBe(antes);
    expect(tirarAvisos()).toEqual([LABELS.salvo]);
  });

  it("a estrela tira da fileira e a seta troca a ordem", () => {
    useReacoesFavoritasStore.setState({ favoritas: ["LIKE", "LAUGH"], escolheu: true });
    const { popover } = montarSeletor(true);
    attachReactionFavorites(document);
    popover
      .querySelector<HTMLElement>(
        '[data-reaction-favorita="LAUGH"] button[aria-label="Mover para a esquerda"]',
      )
      ?.click();
    expect(useReacoesFavoritasStore.getState().favoritas).toEqual(["LAUGH", "LIKE"]);
    attachReactionFavorites(document);
    popover
      .querySelector<HTMLElement>(
        '[data-reaction-favorita="LAUGH"] button[aria-label="Tirar dos favoritos"]',
      )
      ?.click();
    expect(useReacoesFavoritasStore.getState().favoritas).toEqual(["LIKE"]);
    attachReactionFavorites(document);
    expect(fileiraDoModal(popover)).toEqual(["LIKE"]);
  });

  it("arrastar a casa põe a favorita na posição em que ela é solta", () => {
    useReacoesFavoritasStore.setState({ favoritas: ["LIKE", "LAUGH", "LOVE"], escolheu: true });
    const { popover } = montarSeletor(true);
    // O jsdom não faz layout: as casas são medidas pela posição na fileira e o `transform` do
    // arrasto (a casa arrastada precisa ser achada pela ordem do store, e a lista só se redesenha
    // depois de soltar).
    const ordem = ["LIKE", "LAUGH", "LOVE"];
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement,
    ) {
      const tipo = this.getAttribute("data-reaction-favorita") ?? "";
      const indice = ordem.indexOf(tipo);
      const deslocado = Number(
        /translateX\((-?\d+(?:\.\d+)?)px\)/.exec(this.style.transform)?.[1] ?? 0,
      );
      const left = 62 * indice + deslocado;
      const right = left + 58;
      return { left, right, top: 0, bottom: 36, width: 58, height: 36, x: left, y: 0 } as DOMRect;
    });
    const disparar = (alvo: EventTarget, tipo: string, clientX: number, clientY = 10) => {
      const evento = new Event(tipo, { bubbles: true });
      Object.assign(evento, { clientX, clientY, isPrimary: true, button: 0 });
      alvo.dispatchEvent(evento);
    };

    attachReactionFavorites(document);
    const casa = popover.querySelector<HTMLElement>('[data-reaction-favorita="LIKE"]');
    expect(casa).not.toBeNull();
    // Pega na casa (não nos botões), arrasta 130px para a direita e solta sobre a última casa.
    disparar(casa as HTMLElement, "pointerdown", 10);
    disparar(casa?.querySelector("[data-reaction-emoji]") as HTMLElement, "pointermove", 140);
    expect(casa?.getAttribute("data-arrastando")).toBe("sim");
    disparar(casa?.querySelector("[data-reaction-emoji]") as HTMLElement, "pointerup", 140);

    expect(useReacoesFavoritasStore.getState().favoritas).toEqual(["LAUGH", "LOVE", "LIKE"]);
    attachReactionFavorites(document);
    expect(fileiraDoModal(popover)).toEqual(["LAUGH", "LOVE", "LIKE"]);
    expect(popover.querySelector('[data-arrastando="sim"]')).toBeNull();
  });

  it("um deslize vertical ou um toque sem arrastar não muda a ordem", () => {
    useReacoesFavoritasStore.setState({ favoritas: ["LIKE", "LAUGH"], escolheu: true });
    const { popover } = montarSeletor(true);
    const disparar = (alvo: EventTarget, tipo: string, x: number, y = 10) => {
      const evento = new Event(tipo, { bubbles: true });
      Object.assign(evento, { clientX: x, clientY: y, isPrimary: true, button: 0 });
      alvo.dispatchEvent(evento);
    };

    attachReactionFavorites(document);
    const casa = popover.querySelector<HTMLElement>('[data-reaction-favorita="LIKE"]');
    const icone = casa?.querySelector("[data-reaction-emoji]") as HTMLElement;
    disparar(casa as HTMLElement, "pointerdown", 10);
    disparar(icone, "pointermove", 14, 120);
    disparar(icone, "pointerup", 14, 120);
    disparar(casa as HTMLElement, "pointerdown", 10);
    disparar(icone, "pointerup", 10);

    expect(useReacoesFavoritasStore.getState().favoritas).toEqual(["LIKE", "LAUGH"]);
  });

  it("cinco favoritas, duas das quais fora da primeira fileira, aparecem todas: no compacto e no +", () => {
    // O relato: 5 favoritas configuradas, só 2 na primeira linha e no seletor do "+"; as outras 3
    // só voltavam ao resetar. Dois dos tipos (WOW, SAD) não estão entre as seis reações que o
    // compacto do design system desenha antes do "+".
    const gradeCompleta = [...TIPOS, "VIBE"];
    useReacoesFavoritasStore.setState({
      favoritas: ["LIKE", "HEART_PURPLE", "WOW", "SAD", "VIBE"],
      escolheu: true,
    });

    const escolhidas = ["LIKE", "HEART_PURPLE", "WOW", "SAD", "VIBE"];
    // Compacto: as cinco entram nas primeiras casas (o "+" que vem depois delas no `order`); as
    // reações de fora da fileira continuam no DOM, escondidas, para o leitor de tela.
    const compacto = montarSeletor(false, gradeCompleta);
    attachReactionFavorites(document);
    expect(marcadas(compacto.grade)).toEqual(escolhidas);
    expect(
      [...compacto.grade.querySelectorAll<HTMLElement>('[data-reaction-na-fileira="sim"]')].map(
        (el) => el.style.order,
      ),
    ).toEqual(["0", "1", "2", "3", "4"]);

    const expandido = montarSeletor(true, gradeCompleta);
    attachReactionFavorites(document);
    // A grade do "+" mostrava só as reações do design system; agora as favoritas vêm na frente.
    expect(ordemDaGrade(expandido.grade).slice(0, 5)).toEqual(escolhidas);
    expect(fileiraDoModal(expandido.popover)).toEqual(escolhidas);
    expect(expandido.grade.querySelectorAll("[data-reaction-emoji]")).toHaveLength(
      gradeCompleta.length,
    );
  });

  it("reagir pelo próprio seletor põe a favorita nova na fileira na hora", () => {
    useReacoesFavoritasStore.setState({ favoritas: ["LIKE"], escolheu: true });
    const subscrever = useReacoesFavoritasStore.subscribe((estado, anterior) => {
      if (estado.favoritas !== anterior.favoritas) attachReactionFavorites(document);
    });
    try {
      const { popover, grade } = montarSeletor(true);
      attachReactionFavorites(document);

      (grade.querySelector('[data-reaction-emoji="ROFL"]') as HTMLElement).click();
      expect(useReacoesFavoritasStore.getState().favoritas).toEqual(["LIKE", "ROFL"]);
      expect(fileiraDoModal(popover)).toEqual(["LIKE", "ROFL"]);
      expect(ordemDaGrade(grade).slice(0, 2)).toEqual(["LIKE", "ROFL"]);
    } finally {
      subscrever();
    }
  });

  it("o seletor reaberto mostra a mesma fileira que o store", () => {
    useReacoesFavoritasStore.setState({ favoritas: ["LIKE", "ROFL"], escolheu: true });
    const reaberto = montarSeletor(true);
    attachReactionFavorites(document);
    expect(fileiraDoModal(reaberto.popover)).toEqual(["LIKE", "ROFL"]);
  });

  it("o seletor de uma publicação nova não herda a fileira do anterior", () => {
    useReacoesFavoritasStore.setState({ favoritas: ["LIKE", "LAUGH"], escolheu: true });
    useReacoesFavoritasStore.getState().alternar("LOVE");
    const primeiro = document.createElement("div");
    primeiro.setAttribute("data-radix-popper-content-wrapper", "");
    primeiro.append(document.createElement("div"));
    document.body.append(primeiro);
    attachReactionFavorites(document);

    // Navegar para outra publicação tira o seletor antigo do documento; o novo nasce limpo.
    primeiro.remove();
    const segundo = montarSeletor(false);
    attachReactionFavorites(document);
    expect(primeiro.querySelector('[data-reaction-emoji="LOVE"]')).toBeNull();
    expect(useReacoesFavoritasStore.getState().favoritas).toEqual(["LIKE", "LAUGH", "LOVE"]);
    // A fileira real (o CSS reordena as casas): só as favoritas ficam marcadas, cada uma na sua
    // posição — não há resto do seletor anterior.
    expect(
      [...segundo.grade.querySelectorAll<HTMLElement>('[data-reaction-na-fileira="sim"]')]
        .sort((a, b) => Number(a.style.order) - Number(b.style.order))
        .map((el) => el.getAttribute("data-reaction-emoji")),
    ).toEqual(["LIKE", "LAUGH", "LOVE"]);
    expect(
      [...segundo.grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")]
        .filter((el) => el.getAttribute("data-reaction-na-fileira") !== "sim")
        .every((el) => el.style.order === ""),
    ).toBe(true);
  });

  it("antes do store carregar, desenha o padrão; o store carrega e a fileira da escolha aparece", async () => {
    window.localStorage.setItem(
      "enois-reacoes-favoritas",
      JSON.stringify({ state: { favoritas: ["WOW", "LAUGH"], escolheu: true }, version: 0 }),
    );
    // Montagem (o app) com o store ainda no padrão: a passada do padrão vem, e depois a do disco.
    const { popover, grade } = montarSeletor(false);
    attachReactionFavorites(document);
    await useReacoesFavoritasStore.persist.rehydrate();
    attachReactionFavorites(document);

    expect(useReacoesFavoritasStore.getState().favoritas).toEqual(["WOW", "LAUGH"]);
    expect(
      [...grade.querySelectorAll<HTMLElement>('[data-reaction-na-fileira="sim"]')]
        .sort((a, b) => Number(a.style.order) - Number(b.style.order))
        .map((el) => el.getAttribute("data-reaction-emoji")),
    ).toEqual(["WOW", "LAUGH"]);
    expect(popover.getAttribute("data-reaction-favoritas-fileira")).toBe("sim");

    const expandido = montarSeletor(true);
    attachReactionFavorites(document);
    expect(fileiraDoModal(expandido.popover)).toEqual(["WOW", "LAUGH"]);
    window.localStorage.clear();
  });

  it("a marca do app (`data-filled`) não faz a casa fora da fileira ficar na linha", () => {
    useReacoesFavoritasStore.setState({ favoritas: ["LIKE", "WOW"], escolheu: true });
    const { grade } = montarSeletor(false);
    // O app marca as próprias casas com `data-filled`; só a marca da fileira é que as tira da linha.
    (grade.querySelector('[data-reaction-emoji="LOVE"]') as HTMLElement).setAttribute(
      "data-filled",
      "sim",
    );
    attachReactionFavorites(document);
    expect(marcadas(grade)).toEqual(["LIKE", "WOW"]);
  });

  it("no modal, marca a grade com quem é favorita", () => {
    useReacoesFavoritasStore.setState({ favoritas: ["LIKE"], escolheu: true });
    const { grade } = montarSeletor(true);
    attachReactionFavorites(document);
    expect(grade.querySelector('[data-reaction-emoji="LIKE"]')?.getAttribute("data-favorita")).toBe(
      "sim",
    );
    expect(grade.querySelector('[data-reaction-emoji="LOVE"]')?.getAttribute("data-favorita")).toBe(
      "nao",
    );
  });
});
