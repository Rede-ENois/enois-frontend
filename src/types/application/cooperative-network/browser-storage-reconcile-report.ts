/** Relatório determinístico de reconciliação de fragmentos com um par. */
export type BrowserStorageReconcileReport = {
  peerNodeId: string;
  checked: number;
  uploaded: number;
  released: number;
  conflicts: number;
  expired: number;
  failed: number;
};
