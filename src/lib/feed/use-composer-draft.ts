import { useSyncExternalStore } from "react";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";

import type { DraftPostView } from "@/types/application/feed/draft-post-view";

import { feedApi } from "@/lib/api";
import { ApiError } from "@/lib/api-client";
import { hasSessionFlag } from "@/lib/session";
import { getSessionKey, subscribeSessionKey, useSessionKey } from "@/lib/session-key";

import { DraftCoordinator } from "./draft-coordinator";

const coordinators = new WeakMap<QueryClient, Map<string | null, DraftCoordinator>>();
const draftsKey = ["feed", "drafts"] as const;

export function useComposerDraft(enabled: boolean) {
  const client = useQueryClient();
  const session = useSessionKey();
  const key = [...draftsKey, session] as const;
  let sessions = coordinators.get(client);
  if (!sessions) {
    sessions = new Map();
    coordinators.set(client, sessions);
  }
  let coordinator = sessions.get(session);
  if (!coordinator) {
    const active = () => getSessionKey() === session && hasSessionFlag();
    async function whileActive<T>(request: (signal: AbortSignal) => Promise<T>) {
      const controller = new AbortController();
      const check = () => {
        if (!active()) controller.abort();
      };
      const unsubscribe = subscribeSessionKey(check);
      try {
        check();
        return await request(controller.signal);
      } finally {
        unsubscribe();
      }
    }
    coordinator = new DraftCoordinator({
      active,
      save: (id, input) =>
        whileActive(
          async (signal) =>
            (
              await (id
                ? feedApi.saveDraftById(id, input, signal)
                : feedApi.createDraft(input, signal))
            ).draft,
        ),
      discard: (id) =>
        whileActive(async (signal) => {
          try {
            await feedApi.discardDraftById(id, signal);
          } catch (error) {
            // A prior request may have deleted it before the response was lost.
            if (!(error instanceof ApiError && error.code === "DRAFT_NOT_FOUND")) throw error;
          }
        }),
      changed: async (id, draft) => {
        await Promise.all([
          client.cancelQueries({ queryKey: key, exact: true }),
          client.cancelQueries({ queryKey: draftsKey, exact: true }),
        ]);
        if (!active()) return;
        const update = (list: { drafts: DraftPostView[] } | undefined) => {
          if (!list) return undefined;
          const remaining = list.drafts.filter((item) => item.id !== id);
          return { drafts: draft ? [draft, ...remaining] : remaining };
        };
        client.setQueryData(key, update);
        client.setQueryData(draftsKey, update);
      },
    });
    sessions.clear();
    sessions.set(session, coordinator);
  }
  const query = useQuery({
    queryKey: key,
    enabled: enabled && !coordinator.hasEdited(),
    refetchOnMount: "always",
    queryFn: ({ signal }) => feedApi.drafts(signal),
  });
  const status = useSyncExternalStore(
    coordinator.subscribe,
    coordinator.getSnapshot,
    coordinator.getSnapshot,
  );
  return { coordinator, query, status };
}
