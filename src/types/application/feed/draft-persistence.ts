import type { DraftPostInput } from "./draft-post-input";
import type { DraftPostView } from "./draft-post-view";

export type DraftPersistence = {
  active: () => boolean;
  save: (id: string | null, input: DraftPostInput) => Promise<DraftPostView>;
  discard: (id: string) => Promise<void>;
  changed: (id: string, draft: DraftPostView | null) => Promise<void>;
};
