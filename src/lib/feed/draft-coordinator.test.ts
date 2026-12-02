import type { DraftPostView } from "@/types/application/feed/draft-post-view";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DraftCoordinator } from "./draft-coordinator";

const saved = (id: string, content: string): DraftPostView => ({
  id,
  type: "INSIGHT",
  content,
  pageHtml: null,
  articleBody: null,
  topic: null,
  pollOptions: [],
  pollMultipleChoice: false,
  pollEndsAt: null,
  mentionedUserIds: [],
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
});

const harness = () => {
  vi.useFakeTimers();
  const other = saved("other", "outro rascunho");
  const records = new Map([[other.id, other]]);
  const cached = new Map(records);
  let active = true;
  let next = 0;
  const put = vi.fn(async (id: string | null, input: { content?: string }) => {
    const draft = saved(id ?? `draft-${++next}`, input.content ?? "");
    records.set(draft.id, draft);
    return draft;
  });
  const remove = vi.fn(async (id: string) => {
    records.delete(id);
  });
  const coordinator = new DraftCoordinator({
    active: () => active,
    save: put,
    discard: remove,
    changed: async (id, draft) => {
      if (draft) cached.set(id, draft);
      else cached.delete(id);
    },
  });
  const edit = (content: string) => {
    coordinator.markEdited();
    coordinator.update({ type: "INSIGHT", content }, !!content, !content);
  };
  return {
    coordinator,
    put,
    remove,
    edit,
    records,
    cached,
    other,
    deactivate: () => {
      active = false;
    },
  };
};

afterEach(() => vi.useRealTimers());

describe("persistência de rascunho", () => {
  it("espera a criação em trânsito, descarta pelo ID e consolida a próxima edição", async () => {
    const { coordinator, put, edit, records, cached, other } = harness();
    const old = saved("old", "apagar");
    let finish!: (draft: DraftPostView) => void;
    put.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    edit("apagar");
    await vi.advanceTimersByTimeAsync(1500);
    edit("");
    edit("intermediário");
    edit("definitivo");
    await vi.advanceTimersByTimeAsync(1500);
    expect([...records.values()]).toEqual([other]);
    records.set(old.id, old);
    finish(old);
    await vi.advanceTimersByTimeAsync(0);
    expect([...records.values()].map((draft) => draft.content)).toEqual([
      other.content,
      "definitivo",
    ]);
    expect(cached).toEqual(records);
    expect(coordinator.restore(old)?.content).toBe("definitivo");
  });

  it("mantém o editor vazio após falha de rede e repete o descarte do mesmo ID", async () => {
    const { coordinator, edit, remove, records, cached, other } = harness();
    edit("apagar");
    await vi.advanceTimersByTimeAsync(1500);
    remove.mockRejectedValueOnce(new Error("offline"));
    edit("");
    await vi.advanceTimersByTimeAsync(0);
    expect(coordinator.getSnapshot()).toEqual({ savedAt: null, error: "discard" });
    expect(coordinator.restore(saved("draft-1", "apagar"))).toBeNull();
    expect(records.has("draft-1")).toBe(true);
    coordinator.retry();
    await vi.advanceTimersByTimeAsync(0);
    expect([...records.values()]).toEqual([other]);
    expect(cached).toEqual(records);
    expect(coordinator.getSnapshot().error).toBeNull();
  });

  it("preserva artigo parcial sem sobrescrever o último artigo válido", async () => {
    const { coordinator, edit, records, other } = harness();
    edit("anterior");
    await vi.advanceTimersByTimeAsync(1500);
    coordinator.update({ type: "ARTICLE", content: "só o título" }, false, false);
    await vi.advanceTimersByTimeAsync(2000);
    expect(coordinator.restore(other)?.content).toBe("só o título");
    expect([...records.values()].map((draft) => draft.content)).toEqual([
      other.content,
      "anterior",
    ]);
  });

  it("não repete criação com resultado incerto nem executa escrita pendente em outra sessão", async () => {
    const { coordinator, edit, put, records, other, deactivate } = harness();
    put.mockRejectedValueOnce(new Error("resposta perdida"));
    edit("primeiro");
    await vi.advanceTimersByTimeAsync(1500);
    expect(coordinator.getSnapshot().error).toBe("creation-uncertain");
    edit("novo");
    await vi.advanceTimersByTimeAsync(1500);
    expect(put).toHaveBeenCalledTimes(1);
    expect([...records.values()]).toEqual([other]);
    const second = harness();
    second.edit("conta antiga");
    second.deactivate();
    await vi.advanceTimersByTimeAsync(1500);
    expect(second.put).not.toHaveBeenCalled();
    deactivate();
  });
});
