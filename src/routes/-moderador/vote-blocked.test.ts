import { texts } from "@/texts";
import type { ModeratorPanelReportView } from "@/types/application/moderation/moderator-panel-report-view";
import { describe, expect, it } from "vitest";

import { reportVoteBlockedMessage, voteBlockedMessage, voteFailureReason } from "./vote-blocked";

/**
 * O voto do moderador na fila de denúncias.
 *
 * <p>Antes, os botões apareciam sempre e a recusa só vinha depois do clique, num aviso genérico
 * ("não foi possível registrar o voto") que não dizia que o moderador tinha denunciado o próprio
 * conteúdo. A regra mora no back (`voteBlockedReason`); aqui só se garante que o motivo que chega
 * vira o texto certo, na linha certa.</p>
 */
function report(overrides: Partial<ModeratorPanelReportView> = {}): ModeratorPanelReportView {
  return {
    reportId: "r1",
    targetType: "POST",
    targetId: "p1",
    reason: "SPAM",
    description: null,
    createdAt: "2026-12-14T12:00:00Z",
    reporter: "ana",
    authorId: "b1",
    author: "bia",
    content: "texto",
    punishVotes: 0,
    dismissVotes: 0,
    myVote: null,
    quorum: 3,
    voteBlockedReason: null,
    ...overrides,
  };
}

describe("painel de moderador: por que o voto está bloqueado", () => {
  it("todo motivo que o back pode mandar tem texto próprio", () => {
    const textos = [
      voteBlockedMessage("REPORT_IS_YOURS"),
      voteBlockedMessage("AUTHOR_CANNOT_VOTE"),
      voteBlockedMessage("ALREADY_REVIEWED"),
    ];
    for (const texto of textos) expect(texto).toBeTruthy();
    // Nenhum cai no mesmo texto genérico: o motivo é o ponto.
    expect(new Set(textos).size).toBe(textos.length);
  });

  it("o motivo que chega no item é o que a linha mostra", () => {
    expect(reportVoteBlockedMessage(report({ voteBlockedReason: "REPORT_IS_YOURS" }))).toBe(
      texts.errors.apiMessages.REPORT_IS_YOURS,
    );
    expect(reportVoteBlockedMessage(report({ voteBlockedReason: "AUTHOR_CANNOT_VOTE" }))).toBe(
      texts.errors.apiMessages.AUTHOR_CANNOT_VOTE,
    );
  });

  it("denúncia liberada não mostra motivo", () => {
    expect(reportVoteBlockedMessage(report())).toBeNull();
  });

  it("o 409 já revisado vindo do clique aparece só na denúncia que falhou", () => {
    const failedVote = { reportId: "r1", reason: "ALREADY_REVIEWED" as const };
    expect(reportVoteBlockedMessage(report(), failedVote)).toBe(
      texts.errors.apiMessages.ALREADY_REVIEWED,
    );
    expect(reportVoteBlockedMessage(report({ reportId: "r2" }), failedVote)).toBeNull();
  });

  it("o motivo do back vence o do clique anterior", () => {
    expect(
      reportVoteBlockedMessage(report({ voteBlockedReason: "AUTHOR_CANNOT_VOTE" }), {
        reportId: "r1",
        reason: "ALREADY_REVIEWED",
      }),
    ).toBe(texts.errors.apiMessages.AUTHOR_CANNOT_VOTE);
  });

  it("só os códigos de recusa do voto viram motivo", () => {
    expect(voteFailureReason({ code: "REPORT_IS_YOURS" })).toBe("REPORT_IS_YOURS");
    expect(voteFailureReason({ code: "AUTHOR_CANNOT_VOTE" })).toBe("AUTHOR_CANNOT_VOTE");
    expect(voteFailureReason({ code: "ALREADY_REVIEWED" })).toBe("ALREADY_REVIEWED");
    expect(voteFailureReason({ code: "INVALID_VOTE" })).toBeNull();
    expect(voteFailureReason(new Error("rede caiu"))).toBeNull();
    expect(voteFailureReason(null)).toBeNull();
    expect(voteFailureReason(undefined)).toBeNull();
  });
});
