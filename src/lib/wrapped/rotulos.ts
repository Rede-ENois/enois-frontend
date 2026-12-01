/**
 * Os rótulos da retrospectiva no app (o DS tem os mesmos, mas a experiência da página é do app e
 * as telas não alcançam as mensagens internas do DS). Mês e dia vêm em índice 0–11 / 0–6.
 */
export const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

export const MESES_CURTOS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
] as const;

/** Domingo é 0, como no backend. */
export const DIAS_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"] as const;

/** A ordem de leitura do gráfico por semana: segunda primeiro, como o calendário do app. */
export const DIAS_SEMANA_ORDEM = [1, 2, 3, 4, 5, 6, 0] as const;

/** O índice do dia mais ativo na ordem do gráfico (null quando não houve atividade). */
export function posicaoNoGrafico(diaDaSemana: number | null): number | null {
  if (diaDaSemana == null) return null;
  const posicao = DIAS_SEMANA_ORDEM.indexOf(diaDaSemana as 0);
  return posicao < 0 ? null : posicao;
}

export const PERFIL: Record<
  "DEBATEDOR" | "ESPECIALISTA" | "OBSERVADOR" | "CRIADOR" | "COMUNITARIO",
  string
> = {
  DEBATEDOR: "O debatedor",
  ESPECIALISTA: "O especialista",
  OBSERVADOR: "O observador",
  CRIADOR: "O criador",
  COMUNITARIO: "Quem movimenta as comunidades",
};
