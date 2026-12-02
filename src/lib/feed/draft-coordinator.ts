import type { DraftPersistence } from "@/types/application/feed/draft-persistence";
import type { DraftPostInput } from "@/types/application/feed/draft-post-input";
import type { DraftPostView } from "@/types/application/feed/draft-post-view";

export class DraftCoordinator {
  private listeners = new Set<() => void>();
  private saved: DraftPostView | null = null;
  private edited = false;
  private local: DraftPostInput | null = null;
  private pending: DraftPostInput | null = null;
  private discarding = false;
  private running = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private status: "save" | "discard" | "creation-uncertain" | null = null;
  private snapshot = { savedAt: null as string | null, error: this.status };

  constructor(private persistence: DraftPersistence) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.snapshot;

  private notify() {
    this.snapshot = {
      savedAt:
        this.discarding || this.status === "discard" ? null : (this.saved?.updatedAt ?? null),
      error: this.status,
    };
    for (const listener of this.listeners) listener();
  }

  restore(draft: DraftPostView | null) {
    if (this.edited) return this.local;
    this.saved = draft;
    this.notify();
    return draft;
  }

  hasEdited() {
    return this.edited;
  }

  markEdited = () => {
    this.edited = true;
  };

  update(input: DraftPostInput, valid: boolean, empty: boolean) {
    if (!this.edited || !this.persistence.active()) return;
    if (empty) {
      if (this.local || (this.saved && !this.discarding)) this.discard();
      return;
    }
    if (this.local && payloadKey(this.local) === payloadKey(input)) return;
    this.local = input;
    this.pending = null;
    clearTimeout(this.timer);
    if (!valid || this.status === "creation-uncertain") return;
    if (
      !this.running &&
      !this.discarding &&
      this.saved &&
      payloadKey(this.saved) === payloadKey(input)
    )
      return;
    this.timer = setTimeout(() => {
      this.pending = input;
      void this.flush();
    }, 1500);
  }

  discard = () => {
    this.edited = true;
    this.local = null;
    this.pending = null;
    clearTimeout(this.timer);
    if (this.saved || this.running) this.discarding = true;
    if (this.status === "discard") this.status = null;
    this.notify();
    void this.flush();
  };

  retry = () => {
    if (this.status !== "discard") return;
    this.status = null;
    this.discarding = true;
    this.notify();
    void this.flush();
  };

  private async flush() {
    if (this.running || this.status === "discard" || !this.persistence.active()) return;
    this.running = true;
    try {
      while (this.persistence.active()) {
        if (this.discarding) {
          const id = this.saved?.id;
          if (id) {
            try {
              await this.persistence.discard(id);
            } catch {
              this.status = "discard";
              this.notify();
              return;
            }
            if (!this.persistence.active()) return;
            this.saved = null;
            await this.persistence.changed(id, null);
          }
          this.discarding = false;
          if (this.status !== "creation-uncertain") this.status = null;
          this.notify();
          continue;
        }
        const input = this.pending;
        if (!input || this.status === "creation-uncertain") return;
        this.pending = null;
        const id = this.saved?.id ?? null;
        try {
          const draft = await this.persistence.save(id, input);
          if (!this.persistence.active()) return;
          this.saved = draft;
          this.status = null;
          if (!this.discarding) await this.persistence.changed(draft.id, draft);
        } catch (error) {
          // A failed create may have reached the server. A second create could duplicate it.
          const rejected =
            error instanceof Error &&
            "status" in error &&
            typeof error.status === "number" &&
            error.status >= 400 &&
            error.status < 500 &&
            error.status !== 408;
          this.status = id || rejected ? "save" : "creation-uncertain";
        }
        this.notify();
      }
    } finally {
      this.running = false;
    }
  }
}

function payloadKey(draft: DraftPostInput | DraftPostView) {
  return JSON.stringify([
    draft.type,
    draft.content ?? "",
    draft.pageHtml ?? "",
    draft.articleBody ?? "",
    draft.topic ?? "",
    draft.pollOptions ?? [],
    draft.pollMultipleChoice ?? false,
    draft.pollEndsAt ?? "",
    draft.mentionedUserIds ?? [],
  ]);
}
