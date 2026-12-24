/** Resultado da transferência administrativa de dono (POST /admin/moderation/{...}/transfer). */
export type AdminOwnershipTransfer = {
  id: string;
  previousOwnerId: string;
  newOwnerId: string;
  outcome: "TRANSFERRED";
};
