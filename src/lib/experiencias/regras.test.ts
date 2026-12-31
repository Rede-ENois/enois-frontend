import { describe, expect, it } from "vitest";

import {
  dicaTemperatura,
  misturar,
  pontuacaoNaMosca,
  pontuacaoTorrada,
  regrasQueFalharam,
} from "./regras";

describe("regras das experiências", () => {
  it("mistura é comutativa e inexistente não vira receita", () => {
    expect(misturar("Fogo", "Agua")).toBe("Vapor");
    expect(misturar("Fogo", "Fogo")).toBeNull();
    expect(misturar("Ar", "Tijolo")).toBeNull();
  });

  it("senha progressiva acusa cada regra pendente", () => {
    expect(regrasQueFalharam("abc", 5)).toEqual([0, 1, 2, 3, 4]);
    expect(regrasQueFalharam("Senh1!xyz", 5)).toEqual([]);
    expect(regrasQueFalharam("Ssenh1!x2", 7)).toEqual([6]);
  });

  it("pontuação do alvo e da torrada recompensa precisão e meta", () => {
    expect(pontuacaoNaMosca(90).pontos).toBe(100);
    expect(pontuacaoNaMosca(10).pontos).toBe(10);
    expect(pontuacaoTorrada(5, 80, 100)).toBe(104);
    expect(pontuacaoTorrada(5, 10, 100)).toBe(68);
  });

  it("dica de temperatura cobre quente, morno, frio e acerto", () => {
    expect(dicaTemperatura(0)).toBe("Acertou!");
    expect(dicaTemperatura(5)).toBe("Tá quente!");
    expect(dicaTemperatura(20)).toBe("Tá morno.");
    expect(dicaTemperatura(50)).toBe("Tá frio.");
  });
});
