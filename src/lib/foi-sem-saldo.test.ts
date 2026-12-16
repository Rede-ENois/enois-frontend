import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api-client";
import { foiSemSaldo } from "@/lib/foi-sem-saldo";

describe("foiSemSaldo", () => {
  it("reconhece o código da recusa por saldo", () => {
    expect(foiSemSaldo(new ApiError(400, "INSUFFICIENT_SPARKS", "Faíscas insuficientes."))).toBe(
      true,
    );
  });

  it("reconhece pela forma, sem depender da classe (o mock da API entrega outra cópia)", () => {
    expect(foiSemSaldo({ code: "INSUFFICIENT_SPARKS" })).toBe(true);
  });

  it("outro erro não é falta de saldo", () => {
    expect(foiSemSaldo(new ApiError(500, "INTERNAL", "Falhou"))).toBe(false);
    expect(foiSemSaldo(new Error("rede"))).toBe(false);
    expect(foiSemSaldo(null)).toBe(false);
    expect(foiSemSaldo("INSUFFICIENT_SPARKS")).toBe(false);
  });
});
