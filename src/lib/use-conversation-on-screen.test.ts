// @vitest-environment jsdom
import { QueryClient } from "@tanstack/react-query";

import { afterEach, describe, expect, it, vi } from "vitest";

import { markConversationRead } from "./use-conversation-on-screen";

const mocks = vi.hoisted(() => ({ markAsRead: vi.fn() }));

vi.mock("@/lib/api", () => ({
  messagesApi: { markAsRead: mocks.markAsRead },
}));

afterEach(() => {
  vi.restoreAllMocks();
  mocks.markAsRead.mockReset();
});

/**
 * Ler a conversa no chat limpa o aviso do sino/menu.
 *
 * O back marca os avisos da conversa quando ela é lida, mas o resumo do menu (e o do sino) tinha
 * `staleTime` de 30s e só era buscado no próximo evento da stream ou no polling largo: com o chat
 * aberto, a mensagem lida continuava contando. O chamado de suporte (#1393) descreveu exatamente
 * isso — "essas notificações não saem, mesmo que já li todas".
 */
describe("ler a conversa no chat", () => {
  it("pede de novo o resumo dos avisos quando a leitura termina", async () => {
    mocks.markAsRead.mockResolvedValue(undefined);
    const queryClient = new QueryClient();
    const refetch = vi.spyOn(queryClient, "refetchQueries");
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    await markConversationRead(queryClient, "c1");

    expect(mocks.markAsRead).toHaveBeenCalledWith("c1");
    // O resumo é uma chamada só para o menu, a lista de grupos e o sino: todos sob `notifications`.
    expect(refetch).toHaveBeenCalledWith({ queryKey: ["notifications"], type: "active" });
    // A lista de conversas continua por invalidação (as páginas na tela se ajustam sozinhas).
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["conversations"] });
  });

  it("leitura que falha não mexe no resumo", async () => {
    mocks.markAsRead.mockRejectedValue(new Error("offline"));
    const queryClient = new QueryClient();
    const refetch = vi.spyOn(queryClient, "refetchQueries");

    await expect(markConversationRead(queryClient, "c1")).rejects.toThrow("offline");

    expect(refetch).not.toHaveBeenCalled();
  });

  it("faz a leitura antes de buscar o resumo: o back precisa ter marcado primeiro", async () => {
    const order: string[] = [];
    mocks.markAsRead.mockImplementation(async () => {
      order.push("markAsRead");
    });
    const queryClient = new QueryClient();
    vi.spyOn(queryClient, "refetchQueries").mockImplementation(async () => {
      order.push("refetch");
    });

    await markConversationRead(queryClient, "c1");

    // A lista de conversas também é revalidada, sem esperar nada: o pedido do resumo vem depois.
    expect(order[0]).toBe("markAsRead");
    expect(order.slice(1).every((step) => step === "refetch")).toBe(true);
    expect(order.length).toBeGreaterThan(1);
  });
});
