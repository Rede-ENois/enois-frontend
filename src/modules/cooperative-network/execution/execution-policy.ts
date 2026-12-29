import type { BrowserExecutionPolicy } from "@/types/application/cooperative-network/browser-execution-policy";

export const MIN_TASK_TIMEOUT_MS = 10;
export const MIN_TASK_CPU_MS = 1;
export const MAX_IDEMPOTENCY_KEY_LENGTH = 128;

/**
 * Teto local do executor do navegador (Etapa C).
 *
 * <p>Fila e histórico limitados em itens e bytes; cada tarefa tem teto de entrada/saída (memória),
 * timeout de parede e orçamento de CPU. O pedido nunca aumenta estes números — só pode pedir menos.
 * `limits.bandwidthMbps` continua sendo teto de tráfego de rede e será aplicado no transporte (F);
 * aqui o que existe é teto de bytes de payload/fila, sem tráfego de rede.</p>
 */
export const DEFAULT_EXECUTION_POLICY: BrowserExecutionPolicy = {
  maxQueueItems: 50,
  maxQueueBytes: 2 * 1024 * 1024,
  maxInputBytes: 512 * 1024,
  maxOutputBytes: 64 * 1024,
  defaultTimeoutMs: 10_000,
  maxTimeoutMs: 30_000,
  defaultCpuMs: 5_000,
  maxCpuMs: 10_000,
  maxAttempts: 3,
  maxTerminalJobs: 100,
};
