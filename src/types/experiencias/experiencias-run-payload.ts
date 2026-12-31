/** O que guardamos de uma partida para reenviar no retry sem perder a rodada nem os erros. */
export type ExperienciasRunPayload = {
  score: number;
  durationMs: number;
  mistakes: number;
  runId: string;
};
