export type MicroProjectFields = {
  title: string;
  problem: string;
  scope?: string;
  deliverables: string;
  acceptanceCriteria: string;
  budget?: string;
  deadline?: string;
  /** Campo-armadilha do backend (`HoneypotGuard`): só o link do honeypot preenche. */
  website?: string;
};
