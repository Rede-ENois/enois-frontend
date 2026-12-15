/** Os códigos de erro do back quando o voto é recusado, usados como motivo bloqueante. */
export type ModeratorVoteBlockedReason =
  "REPORT_IS_YOURS" | "AUTHOR_CANNOT_VOTE" | "ALREADY_REVIEWED";
