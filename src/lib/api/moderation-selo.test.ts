import { afterEach, describe, expect, it, vi } from "vitest";

const post = vi.fn();

vi.mock("@/lib/api-client", async (importarOriginal) => {
  const original = await importarOriginal<typeof import("@/lib/api-client")>();
  return {
    ...original,
    api: {
      ...original.api,
      post: (path: string, body: unknown): unknown => post(path, body),
    },
  };
});

const { moderationApi } = await import("./moderation");

describe("moderationApi.adminGrantSupporterSeal", () => {
  afterEach(() => {
    post.mockReset();
  });

  // O backend lê o motivo de `{"reason": ...}` (SealRequest) e recusa com 400 REASON_REQUIRED o corpo
  // que não trouxer o campo — mandar a string crua voltava o selo para o erro do painel.
  it("manda o motivo como corpo JSON, no formato que o backend lê", async () => {
    const motivo = "Pix chegou por outra conta";

    await moderationApi.adminGrantSupporterSeal("alvo", motivo);

    expect(post).toHaveBeenCalledWith("/admin/doacoes/sele/alvo", { reason: motivo });
  });
});
