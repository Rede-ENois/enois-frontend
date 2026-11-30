import { PURPLE_HEART_REACTION } from "@/types/application/reaction/any-reaction-type";
import { describe, expect, it } from "vitest";

import {
  FAVORITAS_MAX,
  FAVORITAS_PADRAO,
  ehTipoDeReacao,
  fileiraDasUltimas,
  reacaoDoCodigo,
  usarReacao,
} from "./favoritas";

const MUITAS = Array.from({ length: FAVORITAS_MAX + 2 }, (_, i) => `REACAO${i}`);

describe("ehTipoDeReacao", () => {
  it("aceita o tipo de reação e o coração roxo", () => {
    expect(ehTipoDeReacao("LIKE")).toBe(true);
    expect(ehTipoDeReacao(PURPLE_HEART_REACTION)).toBe(true);
  });

  it("recusa o que não é reação", () => {
    for (const valor of [null, 3, "", "like", "LIKE!", "/emojis/enois/like.svg", "A".repeat(41)]) {
      expect(ehTipoDeReacao(valor)).toBe(false);
    }
  });
});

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
    const cinco = ["A", "B", "C", "D", "E"];
    expect(usarReacao(cinco, "F")).toEqual(["F", "A", "B", "C", "D"]);
    expect(usarReacao(cinco, "E")).toEqual(["E", "A", "B", "C", "D"]);
    expect(usarReacao(cinco, "E")).toHaveLength(FAVORITAS_MAX);
  });

  it("de fileira vazia, a primeira usada entra sozinha", () => {
    expect(usarReacao([], "HEART_PURPLE")).toEqual(["HEART_PURPLE"]);
  });
});

describe("fileiraDasUltimas", () => {
  const SELETOR = ["LIKE", "HEART_PURPLE", "LOVE", "LAUGH", "ROFL", "WOW"];

  it("sem uso guardado, mostra o padrão (joinha e coração roxo)", () => {
    expect(fileiraDasUltimas([], SELETOR)).toEqual([...FAVORITAS_PADRAO]);
  });

  it("mostra as últimas usadas na ordem delas", () => {
    expect(fileiraDasUltimas(["WOW", "LIKE", "LAUGH"], SELETOR)).toEqual(["WOW", "LIKE", "LAUGH"]);
  });

  it("ignora reação que o seletor não tem mais e repetição guardada", () => {
    expect(fileiraDasUltimas(["APOSENTADA", "LOVE", "LOVE", "WOW"], SELETOR)).toEqual([
      "LOVE",
      "WOW",
    ]);
  });

  it("nada válido guardado cai no padrão", () => {
    expect(fileiraDasUltimas(["APOSENTADA"], SELETOR)).toEqual([...FAVORITAS_PADRAO]);
  });
});
