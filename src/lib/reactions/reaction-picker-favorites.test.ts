// @vitest-environment jsdom
import { PURPLE_HEART_EMOJI, REACTION_PICKER_EMOJIS } from "@/constants/reaction-emojis";
import { REACTION_PICKER_EMOJIS as FIGURAS } from "@/constants/reaction-emojis";
import {
  HISTORICO_COMUM,
  REACOES_FAVORITAS_STORAGE_KEY,
  hidratarReacoesFavoritas,
  useReacoesFavoritasStore,
} from "@/stores/reacoes-favoritas.store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SEM_ESCUTA, attachReactionFavorites } from "./reaction-picker-favorites";

/** As cinco primeiras reações do compacto (as casas) e as que só abrem pelo "+" (SKULL em diante). */
const TIPOS = Object.keys(REACTION_PICKER_EMOJIS);
const DO_PAINEL = TIPOS.slice(5, 8);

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
    // O compacto põe o código do tipo na casa; a figura dele (o que o design system desenha) vem
    // como texto.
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

/**
 * O compacto como o site desenha (as cinco casas que o compacto mostra, na ordem do design system,
 * e o "+"): a casa é a primeira da grade. O painel do "+" é outro (`expandido`).
 */
function compacto(): { popover: HTMLElement; grade: HTMLElement } {
  const tipos = Object.keys(REACTION_PICKER_EMOJIS).slice(0, 5);
  return montarSeletor(false, tipos);
}

/** O compacto de verdade: a figura vem pelo CSS e o coração roxo chega como o caminho do arquivo. */
function montarComoODesignSystem(): { popover: HTMLElement; grade: HTMLElement } {
  const { popover, grade } = compacto();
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

/** As casas da fileira, na ordem em que o compacto as desenha (o `order` inline de cada uma). */
function casasMarcadas(grade: HTMLElement): string[] {
  return [...grade.querySelectorAll<HTMLElement>('[data-reaction-na-fileira="sim"]')]
    .sort((a, b) => Number(a.style.order) - Number(b.style.order))
    .map((el) => el.getAttribute("data-reaction-emoji") ?? "");
}

/** Põe o histórico de uma casa (o compacto de um post, de uma mensagem) no store, sem as outras. */
function guardar(casa: string, ultimas: string[], toques: Record<string, number> = {}): void {
  useReacoesFavoritasStore.setState({
    grades: {
      ...useReacoesFavoritasStore.getState().grades,
      [casa]: { ultimas: [...ultimas], toques },
    },
  });
}

/** O histórico guardado de uma casa (o que o store guarda dela). */
function guardado(casa: string) {
  return useReacoesFavoritasStore.getState().grades[casa];
}

/** Com o histórico guardado, o site só desenha as cinco casas do compacto (o resto é do "+"). */
const COMPACTO = Object.keys(REACTION_PICKER_EMOJIS).slice(0, 5);

describe("attachReactionFavorites", () => {
  beforeEach(() => {
    // O store da página é o mesmo do teste: começa onde o app começa (sem uso guardado no navegador).
    // A casa fica na lista (tirar as casas do `setState` tiraria também as ações do store), vazia;
    // uma casa fora do compacto (o coração roxo do teste da mensagem) some.
    useReacoesFavoritasStore.setState({ grades: {} });

    // Cada teste começa sem seletor na página e com a escuta de toque do teste anterior desligada.
    // A escuta guarda os nós que achou com ela valendo: reaproveitada no `document` limpo, ela
    // andaria a partir de um popover que não está mais na página.
    document.body.innerHTML = "";
    document.documentElement.removeAttribute(SEM_ESCUTA);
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
    const { popover, grade } = compacto();
    attachReactionFavorites(document);
    // A marca não existe, então o CSS não esconde nada: é o desenho do DS. O "+" só é levado ao fim
    // da fileira, e é isso que o põe depois das casas do DS.
    expect(popover.hasAttribute("data-reaction-favoritas-fileira")).toBe(false);
    expect(grade.querySelector<HTMLElement>('button[title="+"]')?.style.order).toBe("99");
  });

  // O relato: "selecionei 5 reações e só apareceu duas". O compacto mostra cinco casas sempre; só
  // depois de cinco reações diferentes no próprio compacto é que são as cinco do histórico.
  it("cinco reações usadas no compacto fazem o reduzido com as cinco, na ordem de uso", () => {
    guardar("LIKE", ["LAUGH", "LOVE", "ROFL", "LIKE", "HEART_PURPLE"]);
    const { grade } = compacto();
    attachReactionFavorites(document);
    expect(casasMarcadas(grade)).toEqual(["LAUGH", "LOVE", "ROFL", "LIKE", "HEART_PURPLE"]);
    expect(grade.style.getPropertyValue("grid-template-columns")).toMatch(/^repeat\(6, /);
  });

  it("o histórico de outra casa completa com as casas do design system, e não encolhe o reduzido", () => {
    // O que a pessoa usou na mensagem não é o histórico do post: o compacto do post fica com uma
    // usada na frente dele e as casas do design system completando as cinco.
    guardar("LIKE", ["LAUGH", "ROFL"]);
    const { popover, grade } = compacto();
    attachReactionFavorites(document);
    expect(popover.getAttribute("data-reaction-favoritas-fileira")).toBe("sim");
    expect(casasMarcadas(grade)).toEqual(["LAUGH", "ROFL", "LIKE", "HEART_PURPLE", "LOVE"]);
    expect(grade.style.getPropertyValue("grid-template-columns")).toMatch(/^repeat\(6, /);
  });

  it("o compacto de outra casa tem o próprio histórico", () => {
    // Dois seletores abertos (o do post e o da mensagem): cada um mostra a história da casa dele.
    guardar("LIKE", ["LAUGH", "LOVE"]);
    const post = compacto();
    attachReactionFavorites(document);
    // A figura que o design system desenha na primeira casa da grade é a casa: a da mensagem é o
    // coração roxo.
    const fora = Object.keys(FIGURAS)
      .filter((tipo) => tipo !== "HEART_PURPLE")
      .slice(0, 4);
    const mensagem = montarSeletor(false, ["HEART_PURPLE", ...fora]);
    attachReactionFavorites(document);
    expect(casasMarcadas(post.grade)).toEqual(["LAUGH", "LOVE", "LIKE", "HEART_PURPLE", "ROFL"]);
    // A casa da mensagem (HEART_PURPLE) não tem história: fica como o design system desenha.
    expect(mensagem.popover.hasAttribute("data-reaction-favoritas-fileira")).toBe(false);

    (mensagem.grade.querySelector('[data-reaction-emoji="ROFL"]') as HTMLElement).click();
    expect(guardado("HEART_PURPLE")?.ultimas).toEqual(["ROFL"]);
    // O toque da mensagem não mexeu no histórico do post.
    expect(guardado("LIKE")?.ultimas).toEqual(["LAUGH", "LOVE"]);
  });

  it("a fileira mostra toda última usada que já está no compacto, e só ela (a casa de fora sai)", () => {
    // Na qa, só o coração roxo aparecia: a grade do compacto saía com uma coluna só (as casas
    // caíam uma por linha, e o "+" ficava entre elas), e a casa de fora da fileira ocupava
    // coluna. A grade fica com as colunas do DS, e o que não está na fileira sai da grade pelo CSS.
    guardar("LIKE", ["LIKE", "HEART_PURPLE", "LOVE"]);
    const { popover, grade } = compacto();
    attachReactionFavorites(document);
    expect(casasMarcadas(grade)).toEqual(["LIKE", "HEART_PURPLE", "LOVE", "LAUGH", "ROFL"]);
    // O "+" não é reação: ele fica depois delas e não ganha a marca da fileira.
    const mais = grade.querySelector<HTMLElement>('button[title="+"]');
    expect(mais?.getAttribute("data-reaction-na-fileira")).toBeNull();
    // A grade não ganha fluxo próprio: as cinco casas e o "+" ocupam seis colunas, sem as vazias.
    expect(grade.style.getPropertyValue("grid-auto-flow")).toBe("");
    expect(grade.style.getPropertyValue("grid-template-columns")).toMatch(/^repeat\(6, /);
    // A fileira vale enquanto houver uso guardado, mesmo que só uma parte esteja no compacto.
    expect(popover.getAttribute("data-reaction-favoritas-fileira")).toBe("sim");
  });

  it('o "+" é o último da fileira, mesmo estando no meio das casas no DOM', () => {
    guardar("LIKE", ["LIKE", "HEART_PURPLE", "LAUGH", "ROFL", "LOVE"]);
    const { grade } = compacto();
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
      "LOVE",
      "+",
    ]);
    expect(grade.querySelector<HTMLElement>("button[title='+']")?.style.order).toBe("99");
  });

  it('sem uso guardado, o compacto fica com o desenho do DS: as primeiras casas e o "+"', () => {
    const { popover, grade } = compacto();
    attachReactionFavorites(document);
    expect(popover.hasAttribute("data-reaction-favoritas-fileira")).toBe(false);
    expect(grade.querySelector('button[title="+"]')).not.toBeNull();
    // Nenhuma casa recebe `order` do seletor e o empty state antigo não existe mais.
    expect(document.querySelector("[data-reaction-favoritas-vazio]")).toBeNull();
  });

  it("no compacto do DS, a casa fica como ele desenhou; o coração roxo sai do caminho do arquivo", () => {
    guardar("LIKE", ["HEART_PURPLE", "LIKE"]);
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

  it("as cinco últimas usadas da casa aparecem todas no compacto; o + abre a lista inteira", () => {
    // Dois dos tipos não estão entre as casas do compacto; eles só aparecem porque o painel do "+"
    // é o da grade inteira do design system.
    const gradeCompleta = [...TIPOS, "VIBE"];
    const escolhidas = ["LIKE", "HEART_PURPLE", ...DO_PAINEL.slice(0, 2), "ROFL"];
    // Só as casas do compacto são histórico: as do painel do "+" não entram nele.
    guardar("LIKE", escolhidas);
    const casas = escolhidas.filter((tipo) => COMPACTO.includes(tipo));
    // Compacto: as casas usadas entram nas primeiras colunas (o "+" vem depois delas no `order`), e
    // o desenho do design system completa as casas que faltam.
    const reduzido = compacto();
    attachReactionFavorites(document);
    expect(casasMarcadas(reduzido.grade)).toEqual([
      ...casas,
      ...COMPACTO.filter((tipo) => !casas.includes(tipo)),
    ]);
    const ordens = [...reduzido.grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")]
      .filter((el) => el.getAttribute("data-reaction-na-fileira") === "sim")
      .map((el) => Number(el.style.order))
      .sort((a, b) => a - b);
    expect(ordens).toEqual([0, 1, 2, 3, 4]);

    const expandido = montarSeletor(true, gradeCompleta);
    attachReactionFavorites(document);
    // O "+" é a lista inteira do design system: todas as reações, na ordem dele.
    expect(
      [...expandido.grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")].map((el) =>
        el.getAttribute("data-reaction-emoji"),
      ),
    ).toEqual(gradeCompleta);
  });

  it("usar uma reação no painel do + a leva para a frente do histórico da casa", () => {
    guardar("LIKE", ["LAUGH"]);
    const subscrever = useReacoesFavoritasStore.subscribe((estado, anterior) => {
      if (estado.grades !== anterior.grades) attachReactionFavorites(document);
    });
    try {
      // O "+" abre a mesma casa do compacto: a figura da primeira casa dele é a do compacto, e o
      // painel é a lista inteira do design system.
      const { grade } = montarSeletor(true, TIPOS);
      attachReactionFavorites(document);

      (grade.querySelector('[data-reaction-emoji="ROFL"]') as HTMLElement).click();
      expect(guardado("LIKE")?.ultimas).toEqual(["ROFL", "LAUGH"]);
      // O painel do "+" não muda com o uso: a fileira é do compacto.
      expect(grade.querySelector("[data-reaction-na-fileira]")).toBeNull();
      expect(grade.querySelector("[data-favorita]")).toBeNull();
      expect(grade.querySelector<HTMLElement>('[data-reaction-emoji="ROFL"]')?.style.order).toBe(
        "",
      );

      const reduzido = compacto();
      attachReactionFavorites(document);
      // A reação do "+" entra na frente do histórico, e as casas do design system completam.
      expect(casasMarcadas(reduzido.grade)).toEqual([
        "ROFL",
        "LAUGH",
        "LIKE",
        "HEART_PURPLE",
        "LOVE",
      ]);
    } finally {
      subscrever();
    }
  });

  it("usar uma reação do + que o compacto não tem entra no histórico da casa", () => {
    guardar("LIKE", ["LAUGH"]);
    const { grade } = montarSeletor(true, TIPOS);
    attachReactionFavorites(document);
    // A reação do painel do "+" só existe lá, mas a escolha é uso desta casa: ela vai para a frente
    // (a paginação aparece quando ela se repete no recorte).
    (grade.querySelector('[data-reaction-emoji="SKULL"]') as HTMLElement).click();
    expect(guardado("LIKE")?.ultimas).toEqual(["SKULL", "LAUGH"]);
  });

  it("as casas do + que o design system põe na grade também entram no histórico da casa", () => {
    const { popover, grade } = montarSeletor(false, TIPOS);
    grade.querySelector('button[title="+"]')?.remove();
    // O design system abriu o "+": as casas escondidas (SKULL, WOW, SAD) entraram na própria grade.
    for (const tipo of DO_PAINEL) {
      const botao = document.createElement("button");
      botao.setAttribute("data-reaction-emoji", tipo);
      grade.append(botao);
    }
    attachReactionFavorites(document);
    (popover.querySelector('[data-reaction-emoji="WOW"]') as HTMLElement).click();
    expect(guardado("LIKE")?.ultimas).toEqual(["WOW"]);
    expect(guardado(HISTORICO_COMUM)).toBeUndefined();
  });

  it("usar uma reação no próprio compacto a põe na frente, sem reação dobrada", () => {
    guardar("LIKE", ["ROFL", "LIKE", "LAUGH"]);
    const { grade } = compacto();
    attachReactionFavorites(document);

    // O compacto desenha as cinco do histórico: o toque numa delas só a sobe.
    (grade.querySelector('[data-reaction-emoji="ROFL"]') as HTMLElement).click();
    expect(guardado("LIKE")?.ultimas).toEqual(["ROFL", "LIKE", "LAUGH"]);

    // O compacto mostra a ordem nova na passada seguinte, com as casas do design system depois.
    attachReactionFavorites(document);
    expect(ordemNaGrade(grade).slice(0, 6)).toEqual([
      "ROFL",
      "LIKE",
      "LAUGH",
      "HEART_PURPLE",
      "LOVE",
      "+",
    ]);
  });

  it("o toque no compacto já põe a reação na frente, antes da reação ser postada", () => {
    // A passada do seletor roda quando o painel fecha na reação (antes da resposta da API): se o
    // histórico só mudasse no `usar`, a tocada sairia escondida do reduzido nessa passada.
    guardar("LIKE", ["LAUGH"]);
    const { grade } = compacto();
    attachReactionFavorites(document);
    (grade.querySelector('[data-reaction-emoji="ROFL"]') as HTMLElement).click();
    expect(guardado("LIKE")?.ultimas).toEqual(["ROFL", "LAUGH"]);
    expect(guardado("LIKE")?.toques?.ROFL).toBeGreaterThan(0);
  });

  it("o toque numa casa do compacto sobe ela na fileira daquela casa", () => {
    guardar("LIKE", [], { LAUGH: 1 });
    const { grade } = compacto();
    attachReactionFavorites(document);
    // Sem reação usada, a fileira não esconde nada; o histórico guardado da casa desenha a ordem.
    expect(guardado("LIKE")?.toques?.LAUGH).toBe(1);
    (grade.querySelector('[data-reaction-emoji="ROFL"]') as HTMLElement).click();
    expect(guardado("LIKE")?.toques?.ROFL).toBeGreaterThan(1);

    // Na publicação seguinte (a mesma casa), o que foi tocado vem antes das outras casas do DS.
    const proximo = compacto();
    attachReactionFavorites(document);
    expect(casasMarcadas(proximo.grade)).toEqual(["ROFL", "LAUGH", "LIKE", "HEART_PURPLE", "LOVE"]);
  });

  it("as casas complementadas vêm pela recência do toque, e depois pelo desenho do DS", () => {
    guardar("LIKE", ["LAUGH"], { LAUGH: 1, ROFL: 2 });
    const { grade } = compacto();
    attachReactionFavorites(document);
    // ROFL é o toque mais recente: vai na frente das casas de quem nunca foi tocado.
    expect(casasMarcadas(grade)).toEqual(["LAUGH", "ROFL", "LIKE", "HEART_PURPLE", "LOVE"]);
  });

  it("o toque fora do seletor não conta como reação usada", () => {
    // A pílula de quem reagiu no post desenha a reação, mas ela não tem casa do compacto em volta.
    guardar("LIKE", ["LIKE"]);
    const pilula = document.createElement("button");
    pilula.setAttribute("data-reaction-emoji", "LOVE");
    document.body.append(pilula);
    attachReactionFavorites(document);
    pilula.click();
    expect(useReacoesFavoritasStore.getState().grades).toEqual({
      LIKE: { ultimas: ["LIKE"], toques: {} },
    });
  });

  it("um compacto que virou painel deixou a fileira para trás: o painel volta ao desenho do DS", () => {
    // Mesmo popover: nasce compacto (com o "+", a fileira vale) e o React troca a grade sem o "+".
    guardar("LIKE", ["LAUGH", "LIKE"]);
    const { popover } = compacto();
    attachReactionFavorites(document);
    expect(popover.getAttribute("data-reaction-favoritas-fileira")).toBe("sim");

    popover.querySelector("button[title='+']")?.remove();
    attachReactionFavorites(document);
    const grade = popover.querySelector<HTMLElement>("div.grid") as HTMLElement;
    expect(popover.hasAttribute("data-reaction-favoritas-fileira")).toBe(false);
    expect(casasMarcadas(grade)).toEqual([]);
    expect(
      [...grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")].every(
        (el) => el.style.order === "",
      ),
    ).toBe(true);
  });

  it("o seletor de uma publicação nova não herda a fileira do anterior", () => {
    guardar("LIKE", ["LIKE", "LAUGH"]);
    useReacoesFavoritasStore.getState().usar("LIKE", "LOVE");
    const primeiro = document.createElement("div");
    primeiro.setAttribute("data-radix-popper-content-wrapper", "");
    primeiro.append(document.createElement("div"));
    document.body.append(primeiro);
    attachReactionFavorites(document);

    // Navegar para outra publicação tira o seletor antigo do documento; o novo nasce limpo.
    primeiro.remove();
    const segundo = compacto();
    attachReactionFavorites(document);
    expect(primeiro.querySelector('[data-reaction-emoji="LOVE"]')).toBeNull();
    expect(guardado("LIKE")?.ultimas).toEqual(["LOVE", "LIKE", "LAUGH"]);
    // A fileira real (o CSS reordena as casas): as últimas usadas na frente e as casas do design
    // system depois — não há resto do seletor anterior.
    expect(casasMarcadas(segundo.grade)).toEqual(["LOVE", "LIKE", "LAUGH", "HEART_PURPLE", "ROFL"]);
    expect(
      [...segundo.grade.querySelectorAll<HTMLElement>("[data-reaction-emoji]")]
        .filter((el) => el.getAttribute("data-reaction-na-fileira") !== "sim")
        .every((el) => el.style.order === ""),
    ).toBe(true);
  });

  it("antes do store carregar, desenha o padrão; o store carrega e a fileira das últimas aparece", async () => {
    window.localStorage.setItem(
      "enois-reacoes-favoritas",
      JSON.stringify({
        state: { grades: { LIKE: { ultimas: ["ROFL", "LAUGH"] } } },
        version: 0,
      }),
    );
    // Montagem (o app) com o store ainda no padrão: a passada do padrão vem, e depois a do disco.
    const { popover, grade } = compacto();
    attachReactionFavorites(document);
    await hidratarReacoesFavoritas();
    attachReactionFavorites(document);

    expect(guardado("LIKE")?.ultimas).toEqual(["ROFL", "LAUGH"]);
    expect(casasMarcadas(grade)).toEqual(["ROFL", "LAUGH", "LIKE", "HEART_PURPLE", "LOVE"]);
    expect(popover.getAttribute("data-reaction-favoritas-fileira")).toBe("sim");

    const expandido = montarSeletor(true, TIPOS);
    attachReactionFavorites(document);
    expect(expandido.grade.querySelector("[data-reaction-na-fileira]")).toBeNull();
    expect(
      [...expandido.grade.children].every((el) => (el as HTMLElement).style.order === ""),
    ).toBe(true);
    window.localStorage.clear();
  });

  it("quem já tinha favoritas: o formato antigo sai e o uso novo vira a fileira", async () => {
    // O que a estrela deixou no navegador: a lista escolhida à mão, e nenhum histórico ainda.
    window.localStorage.setItem(
      REACOES_FAVORITAS_STORAGE_KEY,
      JSON.stringify({
        state: { favoritas: ["LAUGH", "ROFL"], escolheu: true, ultimas: [] },
        version: 0,
      }),
    );
    const { popover, grade } = compacto();
    const desenhar = () => {
      attachReactionFavorites(document);
      return [...grade.querySelectorAll<HTMLElement>("[data-reaction-na-fileira]")]
        .sort((a, b) => Number(a.style.order) - Number(b.style.order))
        .map((el) => el.getAttribute("data-reaction-emoji"));
    };
    await hidratarReacoesFavoritas();
    // Sem uso, o reduzido é o desenho do DS: nenhuma casa é marcada nem escondida (o "desenhar"
    // lê só as cópias de outros testes; a regra é a marca não existir).
    expect([...grade.querySelectorAll("[data-reaction-na-fileira]")]).toHaveLength(0);
    expect(popover.hasAttribute("data-reaction-favoritas-fileira")).toBe(false);
    // A pessoa usa uma reação: é ela que o reduzido mostra, e não a favorita antiga.
    (grade.querySelector('[data-reaction-emoji="ROFL"]') as HTMLElement).click();
    expect(desenhar()).toEqual(["ROFL", "LIKE", "HEART_PURPLE", "LOVE", "LAUGH"]);
    expect(popover.getAttribute("data-reaction-favoritas-fileira")).toBe("sim");
    // Cinco casas e o "+": seis colunas (antes eram as seis do design system, com uma vazia).
    expect(grade.style.getPropertyValue("grid-template-columns")).toMatch(/^repeat\(6, /);
    expect(guardado("LIKE")?.ultimas).toEqual(["ROFL"]);
    expect(window.localStorage.getItem(REACOES_FAVORITAS_STORAGE_KEY)).not.toContain("favoritas");
  });

  it("a marca do app (`data-filled`) não faz a casa fora da fileira ficar na linha", () => {
    guardar("LIKE", ["ROFL", "LIKE"]);
    const { grade } = compacto();
    // O app marca as próprias casas com `data-filled`; só a marca da fileira é que as tira da linha.
    (grade.querySelector('[data-reaction-emoji="LOVE"]') as HTMLElement).setAttribute(
      "data-filled",
      "sim",
    );
    attachReactionFavorites(document);
    expect(casasMarcadas(grade)).toEqual(["ROFL", "LIKE", "HEART_PURPLE", "LOVE", "LAUGH"]);
    expect((grade.querySelector('[data-reaction-emoji="LOVE"]') as HTMLElement).style.order).toBe(
      "3",
    );
  });

  it("no painel do +, nenhuma reação é marcada (o desenho é o do DS)", () => {
    guardar("LIKE", ["LIKE"]);
    const { grade } = montarSeletor(true, TIPOS);
    attachReactionFavorites(document);
    expect(grade.querySelector("[data-favorita]")).toBeNull();
  });
});
