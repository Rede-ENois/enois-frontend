import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api-client";

import { disputeErrorMessage } from "./dispute-error-message";

describe("disputeErrorMessage", () => {
  it("traduz os códigos do backend para o que a pessoa precisa fazer", () => {
    expect(disputeErrorMessage(new ApiError(409, "REVERSAL_NOT_POSSIBLE", "..."))).toContain(
      "saldo para devolver",
    );
    expect(disputeErrorMessage(new ApiError(409, "DISPUTE_ALREADY_DECIDED", "..."))).toContain(
      "já foi decidida",
    );
    expect(disputeErrorMessage(new ApiError(400, "DECISION_NOTE_REQUIRED", "..."))).toContain(
      "nota da decisão",
    );
    expect(disputeErrorMessage(new ApiError(404, "DISPUTE_NOT_FOUND", "..."))).toContain(
      "Recarregue",
    );
  });

  it("403 fala de permissão e o resto cai no genérico", () => {
    expect(disputeErrorMessage(new ApiError(403, "FORBIDDEN", "..."))).toContain(
      "Só administração",
    );
    expect(disputeErrorMessage(new ApiError(500, "INTERNAL", "..."))).toBe(
      "Não foi possível decidir a contestação.",
    );
    expect(disputeErrorMessage(new Error("boom"))).toBe("Não foi possível decidir a contestação.");
  });
});
