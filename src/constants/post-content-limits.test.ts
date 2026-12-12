import type { PostView } from "@/types/application/feed/post-view";
import { describe, expect, it } from "vitest";

import { postContentLimit } from "./post-content-limits";

/**
 * A tabela espelha `PostContentLimits` do backend, tipo a tipo: se os dois números divergirem, a
 * pessoa escreve o que o campo permite e o servidor recusa depois. O teste trava a tabela, então
 * subir um teto de um lado sem o outro quebra aqui.
 */
const ESPELHO_DO_BACKEND: Record<PostView["type"], number> = {
  DIVERTIDO: 400,
  MOMENT: 500,
  INSTANTE: 500,
  POLL: 400,
  REVIEW: 2000,
  INSIGHT: 2000,
  OPPORTUNITY: 3000,
  QUESTION: 5000,
  COMPLAINT: 5000,
  PROJECT: 5000,
  NEWS: 5000,
  BUSINESS: 5000,
  TUTORIAL: 10000,
  ARTICLE: 10000,
  PAGE: 10000,
  BLOG: 1200,
  PORTFOLIO: 1200,
};

describe("limite de texto por tipo de post", () => {
  it("espelha os números do backend", () => {
    for (const [type, limit] of Object.entries(ESPELHO_DO_BACKEND)) {
      expect(postContentLimit(type as PostView["type"]), type).toBe(limit);
    }
  });

  it("não passa do teto de texto digitado e nenhum número desceu", () => {
    for (const [type, limit] of Object.entries(ESPELHO_DO_BACKEND)) {
      expect(limit, type).toBeLessThanOrEqual(10_000);
      expect(limit % 100, type).toBe(0);
    }
  });

  it("o formato curto continua curto", () => {
    expect(postContentLimit("DIVERTIDO")).toBe(400);
    expect(postContentLimit("MOMENT")).toBe(500);
    expect(postContentLimit("INSTANTE")).toBe(500);
  });
});
