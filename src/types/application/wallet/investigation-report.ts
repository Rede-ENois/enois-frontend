/** A denúncia ligada à contestação (é por ela que quem recebeu é restringido no "procede"). */
export type InvestigationReport = {
  id: string;
  reason: string;
  status: string;
  createdAt: string;
};
