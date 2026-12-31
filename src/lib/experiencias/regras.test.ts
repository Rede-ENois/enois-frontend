import { describe, expect, it } from "vitest";

import {
  BATIDAS_RITMO,
  CIRCUITO_TAMANHO,
  ITENS_LEILAO,
  LEILAO_LOTES,
  RECEITAS,
  REGRAS_SENHA,
  RITMO_NOTAS,
  circuitoResolvido,
  criarLotesLeilao,
  dicaTemperatura,
  gerarCircuito,
  gerarSequencia,
  girarMascara,
  julgarTempo,
  misturar,
  ofertasTorrar,
  pontuacaoCircuito,
  pontuacaoDeuRuim,
  pontuacaoLigado,
  pontuacaoMistureba,
  pontuacaoNaMosca,
  pontuacaoPeixe,
  pontuacaoQuente,
  pontuacaoSenha,
  pontuacaoTorrada,
  proximoLance,
  regrasQueFalharam,
  responderLance,
  tamanhoSequencia,
} from "./regras";

function rngFixo(valores: number[]) {
  let i = 0;
  return () => {
    const valor = valores[i % valores.length]!;
    i += 1;
    return valor;
  };
}

describe("regras das experiências", () => {
  it("mistura é comutativa, aceita cadeia e não inventa receita", () => {
    expect(misturar("Fogo", "Agua")).toBe("Vapor");
    expect(misturar("Lama", "Fogo")).toBe("Tijolo");
    expect(misturar("Fogo", "Planta")).toBe("Churrasco");
    expect(misturar("Ar", "Fumaca")).toBe("Nuvem");
    expect(misturar("Chuva", "Nuvem")).toBe("Tempestade");
    expect(misturar("Fogo", "Fogo")).toBeNull();
    expect(misturar("Ar", "Tijolo")).toBeNull();
    expect(RECEITAS.length).toBeGreaterThanOrEqual(12);
    expect(pontuacaoMistureba(8, 5)).toBe(925);
  });

  it("senha progressiva acusa cada regra pendente e pontua", () => {
    expect(regrasQueFalharam("abc", 5)).toEqual([0, 1, 2, 3, 4]);
    expect(regrasQueFalharam("Senh1!xyz", 5)).toEqual([]);
    expect(regrasQueFalharam("Ssenh1!x2", 7)).toEqual([6]);
    expect(REGRAS_SENHA).toHaveLength(7);
    expect(pontuacaoSenha(7, true, 3)).toBe(775);
    expect(pontuacaoSenha(3, false, 0)).toBe(300);
  });

  it("na mosca pontua por precisão relativa", () => {
    expect(pontuacaoNaMosca(0.1).pontos).toBe(100);
    expect(pontuacaoNaMosca(0.5).pontos).toBe(70);
    expect(pontuacaoNaMosca(0.9).pontos).toBe(40);
    expect(pontuacaoNaMosca(1.2).pontos).toBe(0);
  });

  it("torrar tudo paga contas, recompensa felicidade e sobra", () => {
    expect(pontuacaoTorrada(30, 20, true)).toBe(304);
    expect(pontuacaoTorrada(30, 20, false)).toBe(150);
    const ofertas = ofertasTorrar(rngFixo([0.1, 0.5, 0.9, 0.3]));
    expect(ofertas).toHaveLength(8);
    expect(ofertas.every((rodada) => rodada.length === 3)).toBe(true);
    expect(new Set(ofertas[0]!.map((p) => p.id)).size).toBe(3);
  });

  it("marcha, ligado e deu ruim têm pontuação proporcional", () => {
    expect(pontuacaoQuente(1)).toBe(110);
    expect(pontuacaoQuente(6)).toBe(60);
    expect(pontuacaoLigado(8)).toBe(400);
    expect(pontuacaoDeuRuim(10, 2)).toBe(400);
    expect(tamanhoSequencia(1)).toBe(3);
    const sequencia = gerarSequencia(12, rngFixo([0.1, 0.2, 0.3, 0.9]));
    expect(sequencia).toHaveLength(12);
    expect(sequencia.every((v) => v >= 0 && v < 4)).toBe(true);
  });

  it("dica de temperatura cobre os cinco níveis", () => {
    expect(dicaTemperatura(0, 100).rotulo).toContain("Acertou");
    expect(dicaTemperatura(1, 100).nivel).toBe(4);
    expect(dicaTemperatura(4, 100).nivel).toBe(3);
    expect(dicaTemperatura(12, 100).nivel).toBe(2);
    expect(dicaTemperatura(25, 100).nivel).toBe(1);
    expect(dicaTemperatura(80, 100).nivel).toBe(0);
  });

  it("bateria tem 36 notas crescentes e julgamento por janela", () => {
    expect(BATIDAS_RITMO).toHaveLength(RITMO_NOTAS);
    for (let i = 1; i < BATIDAS_RITMO.length; i += 1) {
      expect(BATIDAS_RITMO[i]!).toBeGreaterThan(BATIDAS_RITMO[i - 1]!);
    }
    expect(julgarTempo(40).pontos).toBe(100);
    expect(julgarTempo(-150).pontos).toBe(60);
    expect(julgarTempo(240).pontos).toBe(30);
    expect(julgarTempo(400).pontos).toBe(0);
  });

  it("pescaria dá bônus para tensão baixa", () => {
    expect(pontuacaoPeixe(200, 60)).toBe(300);
    expect(pontuacaoPeixe(200, 90)).toBe(200);
  });

  it("circuito gira máscara, gera tabuleiro solucionável e pontua", () => {
    expect(girarMascara(1)).toBe(2);
    expect(girarMascara(2)).toBe(4);
    expect(girarMascara(8)).toBe(1);
    for (let i = 0; i < 20; i += 1) {
      const tabuleiro = gerarCircuito(rngFixo([0.1 * (i % 9), 0.37, 0.81, 0.55, 0.23]));
      expect(tabuleiro).toHaveLength(CIRCUITO_TAMANHO * CIRCUITO_TAMANHO);
      expect(circuitoResolvido(tabuleiro, CIRCUITO_TAMANHO)).toBe(false);
    }
    expect(pontuacaoCircuito(8, 50)).toBe(1000);
    expect(pontuacaoCircuito(30, 0)).toBe(280);
  });

  it("leilão sorteia 5 lotes e bots cobrem conforme o limite", () => {
    const lotes = criarLotesLeilao(rngFixo([0.2, 0.7, 0.4]));
    expect(lotes).toHaveLength(LEILAO_LOTES);
    expect(new Set(lotes.map((l) => l.item.nome)).size).toBe(LEILAO_LOTES);
    for (const lote of lotes) {
      expect(lote.valor).toBeGreaterThanOrEqual(lote.item.minimo);
      expect(lote.valor).toBeLessThanOrEqual(lote.item.maximo);
      expect(ITENS_LEILAO).toContain(lote.item);
    }
    const lote = { ...lotes[0]!, lanceInicial: 20, limiteBot1: 50, limiteBot2: 80 };
    expect(proximoLance(lote, 0)).toBe(20);
    expect(responderLance(lote, 30)).toEqual({ arrematado: false, lanceAtual: 40, bot: 2 });
    expect(responderLance(lote, 80)).toEqual({ arrematado: true, lanceAtual: 80, bot: null });
  });
});
