/** Rodada emitida pelo servidor: o id e o horário são a base da validação do resultado. */
export type ExperienciasRunStartResponse = {
  runId: string;
  game: string;
  seed: number;
  startedAt: number;
};
