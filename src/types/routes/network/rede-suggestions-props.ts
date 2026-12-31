import type { NetworkUser } from "@/types/application/network/network-user";
import type { NetworkInviteState } from "@/types/routes/network/network-invite-state";

export type RedeSuggestionsProps = {
  suggestions: NetworkUser[];
  loading: boolean;
  inviteStates: Record<string, NetworkInviteState>;
  onInvite: (userId: string) => void;
};
