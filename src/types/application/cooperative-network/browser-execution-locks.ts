/**
 * Mecanismo de coordenação entre abas para execução de jobs (etapa D).
 *
 * <p>Quando `navigator.locks` está disponível, usa um Web Lock exclusivo por job; caso
 * contrário, cai de volta para um lease com TTL no IndexedDB (`execution-leases`). Isso
 * impede que duas abas executem o mesmo job ao mesmo tempo de forma oportunística.</p>
 */
export type BrowserExecutionLocks = {
  acquire(jobId: string, ttlMs: number): Promise<boolean>;
  release(jobId: string): Promise<void>;
};
