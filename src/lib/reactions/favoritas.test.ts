import { REACTION_PICKER_EMOJIS } from "@/constants/reaction-emojis";
import { describe, expect, it } from "vitest";

import {
  FAVORITAS_MAX,
  casasDoCompacto,
  fileiraDasUltimas,
  fileiraDoCompacto,
  reacaoDoCodigo,
  usarReacao,
} from "./favoritas";

const MUITAS = Array.from({ length: FAVORITAS_MAX + 2 }, (_, i) => `REACAO${i}`);

describe("reacaoDoCodigo", () => {
  it("lê o código da reação e o código como ele se escreve no texto", () => {
    expect(reacaoDoCodigo("HEART_PURPLE")).toBe("HEART_PURPLE");
    expect(reacaoDoCodigo(" heart_purple ")).toBe("HEART_PURPLE");
    expect(reacaoDoCodigo(":enois_heart_purple:")).toBe("HEART_PURPLE");
    expect(reacaoDoCodigo(":enois_like:")).toBe("LIKE");
  });

  // O texto publicado guarda o caminho do arquivo (`/emojis/enois/heart_purple.svg`), e é ele que
  // a lista de quem reagiu e as views do DS desenham no lugar da figura: o caminho volta a ser
  // reconhecido como a reação, e não como texto (a #1202 trocou o caminho pelo código sem manter
  // os dois, e o texto publicado passou a mostrar o endereço).
  it("lê o arquivo da figura como a reação dela", () => {
    expect(reacaoDoCodigo("/emojis/enois/heart_purple.svg")).toBe("HEART_PURPLE");
    expect(reacaoDoCodigo("/emojis/enois/like.webp")).toBe("LIKE");
    expect(reacaoDoCodigo(" /emojis/enois/heart_purple.svg ")).toBe("HEART_PURPLE");
  });

  it("não confunde texto comum com reação", () => {
    expect(reacaoDoCodigo("Marina Rocha")).toBeNull();
    expect(reacaoDoCodigo("/emojis/enois/outro.svg")).toBeNull();
    expect(reacaoDoCodigo("/emojis/enois/heart_purple.svg?x=1")).toBeNull();
    expect(reacaoDoCodigo("meu /emojis/enois/heart_purple.svg")).toBeNull();
    expect(reacaoDoCodigo(":enois_outra_coisa:")).toBeNull();
    expect(reacaoDoCodigo("")).toBeNull();
    expect(reacaoDoCodigo(null)).toBeNull();
  });
});

describe("usarReacao", () => {
  it("põe a reação usada na frente", () => {
    expect(usarReacao(["LIKE", "LAUGH"], "LOVE")).toEqual(["LOVE", "LIKE", "LAUGH"]);
  });

  it("a reação que já estava lá sobe para a frente, sem repetir", () => {
    expect(usarReacao(["LIKE", "LAUGH", "LOVE"], "LAUGH")).toEqual(["LAUGH", "LIKE", "LOVE"]);
  });

  it("guarda no máximo cinco: a mais antiga sai", () => {
    const cinco = ["LIKE", "LOVE", "LAUGH", "ROFL", "HEART_PURPLE"];
    expect(usarReacao(cinco, "LIKE")).toEqual(["LIKE", "LOVE", "LAUGH", "ROFL", "HEART_PURPLE"]);
    // A reação nova entra na frente e a mais antiga sai pelo fim.
    expect(usarReacao(cinco, "HEART_PURPLE")).toEqual([
      "HEART_PURPLE",
      "LIKE",
      "LOVE",
      "LAUGH",
      "ROFL",
    ]);
    expect(usarReacao(cinco, "HEART_PURPLE")).toHaveLength(FAVORITAS_MAX);
  });

  // O coração roxo é oficial; o resto fora do seletor (arquivo antigo) não ocupava casa e uma das
  // recém-usadas saía. É isso que fazia "usei cinco, só tem duas" com lista longa no navegador.
  it("tira da lista o código que não é reação do site", () => {
    expect(usarReacao(["APOSENTADA", "HEART_PURPLE", "LIKE"], "LOVE")).toEqual([
      "LOVE",
      "HEART_PURPLE",
      "LIKE",
    ]);
    const grande = Array.from({ length: FAVORITAS_MAX + 3 }, (_, i) => `INEXISTENTE${i}`);
    expect(usarReacao([...grande, "LIKE"], "LOVE")).toEqual(["LOVE", "LIKE"]);
  });

  it("de fileira vazia, a primeira usada entra sozinha", () => {
    expect(usarReacao([], "HEART_PURPLE")).toEqual(["HEART_PURPLE"]);
  });
});

describe("fileiraDasUltimas", () => {
  it("sem uso no compacto, não há fileira (o compacto fica como o design system desenha)", () => {
    expect(fileiraDasUltimas([])).toEqual([]);
  });

  it("mostra as últimas usadas do compacto na ordem delas", () => {
    expect(fileiraDasUltimas(["ROFL", "LIKE", "LAUGH"])).toEqual(["ROFL", "LIKE", "LAUGH"]);
  });

  // Cada casa do compacto está no design system: o histórico de uma casa nunca tem reação fora
  // dele (o `usar` e o `tocar` só guardam casa), e o que é casa fica como está.
  it("não perde casa do design system", () => {
    const casas = Object.keys(REACTION_PICKER_EMOJIS).slice(0, FAVORITAS_MAX);
    expect(fileiraDasUltimas(casas)).toEqual(casas);
    const [primeira] = casasDoCompacto();
    expect(fileiraDasUltimas([primeira])).toEqual([primeira]);
  });

  // "SAD" é uma reação de verdade, e o texto "SAD" não é o começo de "SADISMO" nenhum: o que não
  // está entre as casas do compacto sai, independente de ser oficial ou não.
  it("a casa do compacto é a do design system, mesmo reação de verdade", () => {
    expect(fileiraDasUltimas(["SAD", "WOW", "LAUGH"])).toEqual(["LAUGH"]);
  });

  it("a reação do painel do + (fora das casas do compacto) não entra na fileira", () => {
    expect(fileiraDasUltimas(["VIBE", "LOVE", "SKULL", "WOW"])).toEqual(["LOVE"]);
    expect(fileiraDasUltimas(["APOSENTADA"])).toEqual([]);
  });
});

describe("fileiraDoCompacto", () => {
  // As casas do compacto do design system: as cinco do desenho dele, na ordem dele.
  const grade = (ultimas: string[], toques: Record<string, number> = {}) => ({ ultimas, toques });

  it("o histórico do compacto vem na frente, e as casas do design system completam até cinco", () => {
    expect(fileiraDoCompacto(grade(["LAUGH", "LIKE"]), casasDoCompacto())).toEqual([
      "LAUGH",
      "LIKE",
      "HEART_PURPLE",
      "LOVE",
      "ROFL",
    ]);
  });

  it("o que foi tocado no compacto vem antes das casas que nunca foram tocadas", () => {
    expect(fileiraDoCompacto(grade(["LIKE"], { ROFL: 1, LAUGH: 2 }), casasDoCompacto())).toEqual([
      "LIKE",
      "LAUGH",
      "ROFL",
      "HEART_PURPLE",
      "LOVE",
    ]);
  });

  it("sem o compacto na página, a fileira é só o design system", () => {
    expect(fileiraDoCompacto(undefined, casasDoCompacto())).toEqual(casasDoCompacto());
  });
});
