import type { NetworkUser } from "@/types/application/network/network-user";

export type RedeConnectionsProps = {
  connections: NetworkUser[];
  onRemove: (user: NetworkUser) => void;
};
