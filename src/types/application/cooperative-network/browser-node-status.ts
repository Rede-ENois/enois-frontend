/** Estados possíveis de um nó BROWSER no Control Plane. */
export type BrowserNodeStatus =
  "ACTIVE" | "PENDING_APPROVAL" | "SUSPENDED" | "QUARANTINED" | "REVOKED";
