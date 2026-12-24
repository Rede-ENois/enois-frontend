import type { Message } from "@/types/application/message/message";
import { describe, expect, it } from "vitest";

import { applyReactionToggle } from "./message-reactions";

const msg = (over: Partial<Message>): Message => ({
  id: "m1",
  conversationId: "c1",
  from: "u2",
  text: "oi",
  mediaIds: [],
  time: "2026-12-23T00:00:00Z",
  ...over,
});

describe("alternar reação no cache da thread", () => {
  it("reage de primeira: cria a contagem e marca a minha", () => {
    const next = applyReactionToggle(msg({}), "🔥");
    expect(next.myReaction).toBe("🔥");
    expect(next.reactions).toEqual({ "🔥": 1 });
  });

  it("tocar no mesmo emoji remove (o backend alterna)", () => {
    const reagida = msg({ myReaction: "🔥", reactions: { "🔥": 3 } });
    const next = applyReactionToggle(reagida, "🔥");
    expect(next.myReaction).toBeNull();
    expect(next.reactions).toEqual({ "🔥": 2 });
  });

  it("minha última reação some do mapa, não fica em zero", () => {
    const soMinha = msg({ myReaction: "🔥", reactions: { "🔥": 1 } });
    const next = applyReactionToggle(soMinha, "🔥");
    expect(next.reactions).toEqual({});
    expect(next.myReaction).toBeNull();
  });

  it("trocar de emoji desconta o anterior e soma o novo", () => {
    const antiga = msg({ myReaction: "👍", reactions: { "👍": 2, "🔥": 1 } });
    const next = applyReactionToggle(antiga, "🔥");
    expect(next.myReaction).toBe("🔥");
    expect(next.reactions).toEqual({ "👍": 1, "🔥": 2 });
  });
});
