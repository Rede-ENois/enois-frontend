// @vitest-environment jsdom
import { PURPLE_HEART_EMOJI, REACTION_PICKER_EMOJIS } from "@/constants/reaction-emojis";
import {
  REACOES_FAVORITAS_STORAGE_KEY,
  hidratarReacoesFavoritas,
  useReacoesFavoritasStore,
} from "@/stores/reacoes-favoritas.store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { attachReactionFavorites } from "./reaction-picker-favorites";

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
  // Como no design system: o "+" não fica no fim do DOM, mas no meio das casas.
  if (!expandido) {
    const mais = grade.querySelector<HTMLElement>('button[title="+"]');
    const meio = grade.children[3];
    if (mais && meio) grade.insertBefore(mais, meio);
  }
  popover.append(grade);
  wrapper.append(popover);
  document.body.append(wrapper);
  return { popover, grade };
}

/** A ordem em que a grade desenha (o `order` inline; quem não tem fica no fim). */
function ordemNaGrade(grade: HTMLElement): string[] {
  return [...grade.children]
    .map((el, i) => ({
      nome: el.getAttribute("data-reaction-emoji") ?? (el as HTMLElement).title,
      ordem: Number((el as HTMLElement).style.order || Infinity),
      i,
    }))
    .sort((a, b) => a.ordem - b.ordem || a.i - b.i)
    .map((item) => item.nome);
}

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

describe("attachReactionFavorites", () => {
  beforeEach(() => {
    // O store da página é o mesmo do teste: começa onde o app começa (sem uso guardado no navegador).
    useReacoesFavoritasStore.setState({ ultimas: [] });
  });

  afterEach(() => {
    // A fileira fica no navegador, e o gancho da página hidrata dela: o teste seguinte começaria
    // com o uso que o teste anterior deixou.
    window.localStorage.removeItem(REACOES_FAVORITAS_STORAGE_KEY);
    // A escuta de toque fica: é uma por documento no app também, e removê-la aqui deixaria o
    // `document` com uma escuta por teste — cada uma gravaria o uso de novo.
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("sem uso guardado, deixa o compacto do design system como está", () => {
    const { popover, grade } = montarSeletor(false);
    attachReactionFavorites(document);
    // A marca não existe, então o CSS não esconde nada: é o desenho do DS. O "+" só é levado ao fim
    // da fileira, e é isso que o põe depois das casas do DS.
    expect(popover.hasAttribute("data-reaction-favoritas-fileira")).toBe(false);
    expect(grade.querySelector<HTMLElement>('button[title="+"]')?.style.order).toBe("99");
  });

  it("no compacto, põe as últimas usadas nas primeiras casas, a mais recente primeiro", () => {
    useReacoesFavoritasStore.setState({ ultimas: ["LAUGH", "LIKE"] });
    const { popover, grade } = montarSeletor(false);
    attachReactionFavorites(document);
    expect(popover.getAttribute("data-reaction-favoritas-fileira")).toBe("sim");
    expect(marcadas(grade)).toEqual(["LIKE", "LAUGH"]);
    const risos = grade.querySelector<HTMLElement>('[data-reaction-emoji="LAUGH"]');
    expect(risos?.style.getPropertyValue("order")).toBe("0");
    // Duas usadas e o "+": três colunas, sem as vazias da grade do design system.
    expect(grade.style.getPropertyValue("grid-template-columns")).toMatch(/^repeat\(3, /);
  });

  it("a fileira mostra toda última usada que já está no compacto, e só ela (a casa de fora sai)", () => {
    // Na qa, só o coração roxo aparecia: a grade do compacto saía com uma coluna só (as casas
    // caíam uma por linha, e o "+" ficava entre elas), e a casa de fora da fileira ocupava
    // coluna. A grade fica com as colunas do DS, e o que não está na fileira sai da grade pelo CSS.
    useReacoesFavoritasStore.setState({ ultimas: ["LIKE", "HEART_PURPLE", "LOVE"] });
    const { popover, grade } = montarSeletor(false);
    attachReactionFavorites(document);
    expect(marcadas(grade)).toEqual(["LIKE", "HEART_PURPLE", "LOVE"]);
    // O "+" não é reação: ele fica depois delas e não ganha a marca da fileira.
    const mais = grade.querySelector<HTMLElement>('button[title="+"]');
    expect(mais?.getAttribute("data-reaction-na-fileira")).toBeNull();
    // A grade não ganha fluxo próprio: as três usadas e o "+" ocupam quatro colunas, sem as vazias.
    expect(grade.style.getPropertyValue("grid-auto-flow")).toBe("");
    expect(grade.style.getPropertyValue("grid-template-columns")).toMatch(/^repeat\(4, /);
    // A fileira vale enquanto houver uso guardado, mesmo que só uma parte esteja no compacto.
    expect(popover.getAttribute("data-reaction-favoritas-fileira")).toBe("sim");
  });

  it('o "+" é o último da fileira, mesmo estando no meio das casas no DOM', () => {
    useReacoesFavoritasStore.setState({
      ultimas: ["LIKE", "HEART_PURPLE", "LAUGH", "ROFL", "WOW"],
    });
    const { grade } = montarSeletor(false);
    // O "+" nasce no DOM antes de LAUGH, ROFL e WOW.
    expect([...grade.children].indexOf(grade.querySelector("button[title='+']") as Element)).toBe(
      3,
    );
    attachReactionFavorites(document);
    // A grade tem uma coluna por casa desenhada, sem as vazias de depois do "+".
    expect(grade.style.getPropertyValue("grid-template-columns")).toMatch(/^repeat\(6, /);
    expect(ordemNaGrade(grade).slice(0, 6)).toEqual([
      "LIKE",
      "HEART_PURPLE",
      "LAUGH",
      "ROFL",
      "WOW",
      "+",
    ]);
    expect(grade.querySelector<HTMLElement>("button[title='+']")?.style.order).toBe("99");
  });

  it('sem uso guardado, o compacto fica com o desenho do DS: as primeiras casas e o "+"', () => {
    const { popover, grade } = montarSeletor(false);
    attachReactionFavorites(document);
    expect(popover.hasAttribute("data-reaction-favoritas-fileira")).toBe(false);
    expect(grade.querySelector('button[title="+"]')).not.toBeNull();
    // Nenhuma casa recebe `order` do seletor e o empty state antigo não existe mais.
    expect(document.querySelector("[data-reaction-favoritas-vazio]")).toBeNull();
  });

  it("no compacto do DS, a casa fica como ele desenhou; o coração roxo sai do caminho do arquivo", () => {
    useReacoesFavoritasStore.setState({ ultimas: ["HEART_PURPLE", "LIKE"] });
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

  it("as cinco últimas usadas aparecem todas no compacto; o + abre a lista inteira sem mexer nela", () => {
    // Dois dos tipos (WOW, SAD) não estão entre as seis reações que o compacto do design system
    // desenha antes do "+"; eles só aparecem porque a fileira vale.
    const gradeCompleta = [...TIPOS, "VIBE"];
    useReacoesFavoritasStore.setState({
      ultimas: ["LIKE", "HEART_PURPLE", "WOW", "SAD", "VIBE"],
    });

    const escolhidas = ["LIKE", "HEART_PURPLE", "WOW", "SAD", "VIBE"];
    // Compacto: as cinco entram nas primeiras casas (o "+" vem depois delas no `order`); as
    // reações de fora da fileira continuam no DOM e o CSS as esconde.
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
    // O "+" é a lista inteira do design system: todas as reações, na ordem dele.
    expect(
      [...expandido.grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")].map((el) =>
        el.getAttribute("data-reaction-emoji"),
      ),
    ).toEqual(gradeCompleta);
  });

  it("usar uma reação no painel do + a leva para a frente das últimas e o compacto se ajeita", () => {
    useReacoesFavoritasStore.setState({ ultimas: ["LIKE"] });
    const subscrever = useReacoesFavoritasStore.subscribe((estado, anterior) => {
      if (estado.ultimas !== anterior.ultimas) attachReactionFavorites(document);
    });
    try {
      const { grade } = montarSeletor(true);
      attachReactionFavorites(document);

      (grade.querySelector('[data-reaction-emoji="ROFL"]') as HTMLElement).click();
      expect(useReacoesFavoritasStore.getState().ultimas).toEqual(["ROFL", "LIKE"]);
      // O painel do "+" não muda com o uso: a fileira é do compacto.
      expect(grade.querySelector("[data-reaction-na-fileira]")).toBeNull();
      expect(grade.querySelector("[data-favorita]")).toBeNull();
      expect(grade.querySelector<HTMLElement>('[data-reaction-emoji="ROFL"]')?.style.order).toBe(
        "",
      );

      const compacto = montarSeletor(false);
      attachReactionFavorites(document);
      expect(marcadas(compacto.grade)).toEqual(["LIKE", "ROFL"]);
    } finally {
      subscrever();
    }
  });

  it("usar uma reação no próprio compacto a põe na frente, sem reação dobrada", () => {
    useReacoesFavoritasStore.setState({ ultimas: ["LIKE", "LAUGH"] });
    const { grade } = montarSeletor(false);
    attachReactionFavorites(document);

    (grade.querySelector('[data-reaction-emoji="ROFL"]') as HTMLElement).click();
    expect(useReacoesFavoritasStore.getState().ultimas).toEqual(["ROFL", "LIKE", "LAUGH"]);

    // O compacto mostra a ordem nova na passada seguinte.
    attachReactionFavorites(document);
    expect(ordemNaGrade(grade).slice(0, 4)).toEqual(["ROFL", "LIKE", "LAUGH", "+"]);
  });

  it("o toque fora do seletor não conta como reação usada", () => {
    const pilula = document.createElement("button");
    pilula.setAttribute("data-reaction-emoji", "LOVE");
    document.body.append(pilula);
    attachReactionFavorites(document);
    pilula.click();
    expect(useReacoesFavoritasStore.getState().ultimas).toEqual([]);
  });

  it("um compacto que virou painel deixou a fileira para trás: o painel volta ao desenho do DS", () => {
    // Mesmo popover: nasce compacto (com o "+", a fileira vale) e o React troca a grade sem o "+".
    useReacoesFavoritasStore.setState({ ultimas: ["LAUGH", "LIKE"] });
    const { popover } = montarSeletor(false);
    attachReactionFavorites(document);
    expect(popover.getAttribute("data-reaction-favoritas-fileira")).toBe("sim");

    popover.querySelector("button[title='+']")?.remove();
    attachReactionFavorites(document);
    const grade = popover.querySelector<HTMLElement>("div.grid") as HTMLElement;
    expect(popover.hasAttribute("data-reaction-favoritas-fileira")).toBe(false);
    expect(marcadas(grade)).toEqual([]);
    expect(
      [...grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")].every(
        (el) => el.style.order === "",
      ),
    ).toBe(true);
  });

  it("o seletor de uma publicação nova não herda a fileira do anterior", () => {
    useReacoesFavoritasStore.setState({ ultimas: ["LIKE", "LAUGH"] });
    useReacoesFavoritasStore.getState().usar("LOVE");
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
    expect(useReacoesFavoritasStore.getState().ultimas).toEqual(["LOVE", "LIKE", "LAUGH"]);
    // A fileira real (o CSS reordena as casas): só as últimas usadas ficam marcadas, cada uma na
    // sua posição — não há resto do seletor anterior.
    expect(
      [...segundo.grade.querySelectorAll<HTMLElement>('[data-reaction-na-fileira="sim"]')]
        .sort((a, b) => Number(a.style.order) - Number(b.style.order))
        .map((el) => el.getAttribute("data-reaction-emoji")),
    ).toEqual(["LOVE", "LIKE", "LAUGH"]);
    expect(
      [...segundo.grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")]
        .filter((el) => el.getAttribute("data-reaction-na-fileira") !== "sim")
        .every((el) => el.style.order === ""),
    ).toBe(true);
  });

  it("antes do store carregar, desenha o padrão; o store carrega e a fileira das últimas aparece", async () => {
    window.localStorage.setItem(
      "enois-reacoes-favoritas",
      JSON.stringify({ state: { ultimas: ["WOW", "LAUGH"] }, version: 0 }),
    );
    // Montagem (o app) com o store ainda no padrão: a passada do padrão vem, e depois a do disco.
    const { popover, grade } = montarSeletor(false);
    attachReactionFavorites(document);
    await useReacoesFavoritasStore.persist.rehydrate();
    attachReactionFavorites(document);

    expect(useReacoesFavoritasStore.getState().ultimas).toEqual(["WOW", "LAUGH"]);
    expect(
      [...grade.querySelectorAll<HTMLElement>('[data-reaction-na-fileira="sim"]')]
        .sort((a, b) => Number(a.style.order) - Number(b.style.order))
        .map((el) => el.getAttribute("data-reaction-emoji")),
    ).toEqual(["WOW", "LAUGH"]);
    expect(popover.getAttribute("data-reaction-favoritas-fileira")).toBe("sim");

    const expandido = montarSeletor(true);
    attachReactionFavorites(document);
    expect(expandido.grade.querySelector("[data-reaction-na-fileira]")).toBeNull();
    expect(
      [...expandido.grade.children].every((el) => (el as HTMLElement).style.order === ""),
    ).toBe(true);
    window.localStorage.clear();
  });

  it("quem já tinha favoritas: o formato antigo sai e o uso novo vira a fileira", async () => {
    // O que a estrela deixou no navegador: a lista escolhida à mão, e nenhuma "última" ainda.
    window.localStorage.setItem(
      REACOES_FAVORITAS_STORAGE_KEY,
      JSON.stringify({
        state: { favoritas: ["LAUGH", "ROFL"], escolheu: true, ultimas: [] },
        version: 0,
      }),
    );
    const { popover, grade } = montarSeletor(false);
    const desenhar = () => {
      attachReactionFavorites(document);
      return [...grade.querySelectorAll<HTMLElement>("[data-reaction-na-fileira]")]
        .sort((a, b) => Number(a.style.order) - Number(b.style.order))
        .map((el) => el.getAttribute("data-reaction-emoji"));
    };
    await hidratarReacoesFavoritas();
    expect(desenhar()).toEqual([]);
    expect(popover.hasAttribute("data-reaction-favoritas-fileira")).toBe(false);
    // A pessoa usa uma reação: é ela que o reduzido mostra, e não a favorita antiga.
    grade
      .querySelector<HTMLElement>('[data-reaction-emoji="LOVE"]')
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(desenhar()).toEqual(["LOVE"]);
    expect(popover.getAttribute("data-reaction-favoritas-fileira")).toBe("sim");
    // Uma usada e o "+": duas colunas (antes eram as seis do design system, com quatro vazias).
    expect(grade.style.getPropertyValue("grid-template-columns")).toMatch(/^repeat\(2, /);
    expect(useReacoesFavoritasStore.getState().ultimas).toEqual(["LOVE"]);
    expect(window.localStorage.getItem(REACOES_FAVORITAS_STORAGE_KEY)).not.toContain("favoritas");
  });

  it("a marca do app (`data-filled`) não faz a casa fora da fileira ficar na linha", () => {
    useReacoesFavoritasStore.setState({ ultimas: ["WOW", "LIKE"] });
    const { grade } = montarSeletor(false);
    // O app marca as próprias casas com `data-filled`; só a marca da fileira é que as tira da linha.
    (grade.querySelector('[data-reaction-emoji="LOVE"]') as HTMLElement).setAttribute(
      "data-filled",
      "sim",
    );
    attachReactionFavorites(document);
    expect(marcadas(grade)).toEqual(["LIKE", "WOW"]);
  });

  it("no painel do +, nenhuma reação é marcada (o desenho é o do DS)", () => {
    useReacoesFavoritasStore.setState({ ultimas: ["LIKE"] });
    const { grade } = montarSeletor(true);
    attachReactionFavorites(document);
    expect(grade.querySelector("[data-favorita]")).toBeNull();
  });
});
