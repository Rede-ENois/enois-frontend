import type { AdminEntityKind } from "@/types/application/admin-entity/admin-entity-kind";

export type AdminTransferOwnerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: AdminEntityKind;
  entityId: string;
  entityName: string;
  ownerId: string;
  onTransferred: () => void;
};
