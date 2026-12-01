import { describe, expect, it } from "vitest";

import { DIAS_SEMANA_ORDEM, posicaoNoGrafico } from "./rotulos";
import { hora, mesesDaConta, numero } from "./series";

/**
 * As contas dos gráficos: as telas não podem mentir nem quebrar com uma série curta ou vazia — o
 * backend manda o que aconteceu, e o app só desenha.
 */

describe("series", () => {
  it("a série mês a mês completa os 12 meses com o vazio", () => {
    const vazio = { total: 0, publicacoes: 0, comentarios: 0, recebidas: 0, feitas: 0 };
    const meses = mesesDaConta(
      [{ total: 3, publicacoes: 3, comentarios: 0, recebidas: 0, feitas: 0 }],
      vazio,
    );
    expect(meses).toHaveLength(12);
    expect(meses[0].total).toBe(3);
    expect(meses[11]).toEqual(vazio);
  });

  it("o número ganha ponto de milhar sem locale", () => {
    expect(numero(7)).toBe("7");
    expect(numero(1500)).toBe("1.500");
    expect(numero(1234567)).toBe("1.234.567");
  });

  it("a hora do pico aparece como 20h e some quando não houve pico", () => {
    expect(hora(20)).toBe("20h");
    expect(hora(0)).toBe("0h");
    expect(hora(null)).toBeNull();
  });

  it("o dia mais ativo acha a posição no gráfico (segunda primeiro, domingo por último)", () => {
    expect(posicaoNoGrafico(1)).toBe(0);
    expect(posicaoNoGrafico(0)).toBe(6);
    expect(posicaoNoGrafico(null)).toBeNull();
    expect(posicaoNoGrafico(9)).toBeNull();
    expect(DIAS_SEMANA_ORDEM).toHaveLength(7);
  });
});
