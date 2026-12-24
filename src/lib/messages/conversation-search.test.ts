import type { Conversation } from "@/types/application/message/conversation";
import { describe, expect, it } from "vitest";

import { conversationMatchesQuery } from "./conversation-search";

const conv = (over: Partial<Conversation>): Conversation => ({
  id: "c1",
  kind: "DIRECT",
  title: null,
  participantIds: ["me", "u2"],
  lastMessage: "oi",
  time: null,
  unread: 0,
  ...over,
});

const names: Record<string, string> = { u2: "Ana Beatriz", u3: "Carlos" };
const nameOf = (id: string) => names[id] ?? null;

describe("busca da caixa de conversas", () => {
  it("consulta vazia mostra tudo", () => {
    expect(conversationMatchesQuery(conv({}), "   ", nameOf, "me")).toBe(true);
  });

  it("acha a DM pelo nome do outro participante", () => {
    expect(conversationMatchesQuery(conv({}), "ana", nameOf, "me")).toBe(true);
    expect(conversationMatchesQuery(conv({}), "Ana", nameOf, "me")).toBe(true);
    expect(conversationMatchesQuery(conv({}), "beat", nameOf, "me")).toBe(true);
  });

  it("acha grupo pelo título", () => {
    const g = conv({
      kind: "GROUP",
      title: "Corrida da manhã",
      participantIds: ["me", "u2", "u3"],
    });
    expect(conversationMatchesQuery(g, "corrida", nameOf, "me")).toBe(true);
  });

  it("acha pela identidade profissional mesmo sem perfil social em cache", () => {
    const pro = conv({
      identities: {
        u9: { identity: "CORPORATE", name: "Studio Pixel", username: "studiopixel", avatar: "" },
      },
      participantIds: ["me", "u9"],
    });
    expect(conversationMatchesQuery(pro, "studiopixel", () => null, "me")).toBe(true);
  });

  it("não casa texto que não está em nome nenhum", () => {
    expect(conversationMatchesQuery(conv({}), "zzz", nameOf, "me")).toBe(false);
  });

  it("ignora o próprio nome do usuário ao casar", () => {
    const names2: Record<string, string> = { me: "Ana", u2: "Bruno" };
    expect(conversationMatchesQuery(conv({}), "Ana", (id) => names2[id] ?? null, "me")).toBe(false);
  });
});
