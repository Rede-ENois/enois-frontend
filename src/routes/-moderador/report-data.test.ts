import type { ModeratorPanelReportView } from "@/types/application/moderation/moderator-panel-report-view";
import { describe, expect, it } from "vitest";

import { toModerationReportData } from "./report-data";

const base: ModeratorPanelReportView = {
  reportId: "r-1",
  targetType: "POST",
  targetId: "p-1",
  reason: "SPAM",
  description: "muita propaganda",
  createdAt: "2026-12-20T15:30:00Z",
  reporter: "@denunciante",
  authorId: "u-9",
  author: "@autor",
  content: "compre agora",
  punishVotes: 1,
  dismissVotes: 0,
  myVote: null,
  quorum: 3,
  voteBlockedReason: null,
};

/** A ponte entre o modelo do painel e o cartão do design system. */
describe("fila de denúncias: dados do cartão", () => {
  it("leva o que o cartão usa e aponta a revisão completa", () => {
    const data = toModerationReportData(base);
    expect(data).toMatchObject({
      reportId: "r-1",
      reason: "SPAM",
      targetType: "POST",
      reporter: "@denunciante",
      author: "@autor",
      canPenalize: true,
      content: "compre agora",
      description: "muita propaganda",
      punishVotes: 1,
      dismissVotes: 0,
      quorum: 3,
      myVote: null,
      reviewHref: "/moderacao/r-1",
    });
    expect(typeof data.createdAtLabel).toBe("string");
  });

  it("não oferece punição quando o alvo é página empresarial ou o autor é desconhecido", () => {
    expect(toModerationReportData({ ...base, targetType: "COMPANY" }).canPenalize).toBe(false);
    expect(toModerationReportData({ ...base, authorId: null }).canPenalize).toBe(false);
  });
});
