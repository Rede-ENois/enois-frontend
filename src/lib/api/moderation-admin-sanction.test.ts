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

describe("moderationApi.adminSanctionUser", () => {
  afterEach(() => {
    post.mockReset();
  });

  it("envia a duração em dias no corpo da suspensão", async () => {
    await moderationApi.adminSanctionUser("alvo", "SUSPENDED", "Conduta repetida.", 30);

    expect(post).toHaveBeenCalledWith("/admin/moderation/users/alvo/sanction", {
      type: "SUSPENDED",
      reason: "Conduta repetida.",
      days: 30,
    });
  });

  it("não inclui days quando a sanção não tem duração explícita", async () => {
    await moderationApi.adminSanctionUser("alvo", "PERMABAN", "Conduta grave.");

    expect(post).toHaveBeenCalledWith("/admin/moderation/users/alvo/sanction", {
      type: "PERMABAN",
      reason: "Conduta grave.",
    });
  });
});
