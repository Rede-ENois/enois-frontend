import type { ModeratorVoteBlockedReason } from "./moderator-vote-blocked-reason";

export type ModeratorPanelReportView = {
  reportId: string;
  targetType: string;
  targetId: string;
  reason: string;
  description: string | null;
  createdAt: string;
  reporter: string;
  authorId: string | null;
  author: string | null;
  content: string | null;
  punishVotes: number;
  dismissVotes: number;
  myVote: "PUNISH" | "DISMISS" | null;
  quorum: number;
  /** Por que quem olha não pode votar nesta denúncia; `null` quando pode. */
  voteBlockedReason: ModeratorVoteBlockedReason | null;
};
