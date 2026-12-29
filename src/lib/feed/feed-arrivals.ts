import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import type { PageResponse } from "@/types/application/api/page-response";
import type { PostView } from "@/types/application/feed/post-view";
import type { HeldFeedPages } from "@/types/lib/feed/feed-arrivals";
import type { FeedPages } from "@/types/lib/feed/feed-pages";

import { withoutRepeatedPosts } from "./repeated-posts";

/**
 * Below this the reader is far enough down that the top of the feed is out of sight: posts that
 * arrived there are announced instead of appearing on their own.
 */
export const NEW_POSTS_NOTICE_SCROLL = 200;

/** Layout effect only on the client: segura a primeira página antes do primeiro paint. */
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Whether the first page, rewritten by a refresh, may be put in front of the reader's list without
 * asking. On "Tudo" and "Comunidade" the first page is the newest posts and only ever grows at the
 * top. On "Para você" the order is the backend's ranking: a refresh reshuffles it, and its first
 * page is not a set of new posts — it is the same feed in another order.
 */
export function adoptsFirstPage(tab: string): boolean {
  return tab === "ALL" || tab === "COMMUNITY" || tab === "CORPORATE";
}

/** How many posts at the top of the page the reader has not seen. */
export function countNewPosts(known: Set<string>, page: PageResponse<PostView>): number {
  let count = 0;
  for (const post of page.items) {
    if (known.has(post.id)) break;
    count++;
  }
  return count;
}

/**
 * Whether the first page that came back has to wait instead of entering the list: it changed, and the
 * reader is scrolled down. Inserted right away it would move every card down while the person reads.
 *
 * An empty list is not a change worth waiting for: it is the first load of a tab or filter. Neither is
 * a changed ranking (`adoptsFirstPage` false): the reader keeps the list they were reading and gets
 * the fresh order when they go back to the top.
 */
export function holdsFirstPage(
  previous: readonly Pick<PostView, "id">[],
  page: PageResponse<PostView>,
  chronological: boolean,
  scrollY: number,
): boolean {
  if (scrollY === 0 || previous.length === 0 || page.items.length === 0) return false;
  const known = new Set(previous.map((post) => post.id));
  if (chronological) return countNewPosts(known, page) > 0;
  return page.items.some((post) => !known.has(post.id)) || page.items[0].id !== previous[0].id;
}

/**
 * The pages the list renders: the first page the reader already had, followed by the pages loaded
 * after it. While a refresh waits, the new first page stays in the query cache — the reader keeps
 * exactly the list they were reading.
 *
 * Each post shows up once, where it first appears (`withoutRepeatedPosts`). Ids repeat in two ways
 * here: a refresh that brought posts to the top pushed the others down, so the page after the held
 * one starts with posts the reader already has; and a pure repost carries the id of the original,
 * which comes back a few pages later at its own date.
 */
export function pagesWithHeldFirst(
  data: FeedPages | undefined,
  held: HeldFeedPages | null,
): PageResponse<PostView>[] {
  if (!data) return [];
  const pages =
    held === null || held.pages.length === 0 ? data.pages : [held.pages[0], ...data.pages.slice(1)];
  return withoutRepeatedPosts(pages);
}

/**
 * Holds the first page that a refresh rewrote while the reader is scrolled down, and lets it in when
 * the reader takes it ("novos posts", which goes back to the top) or when they go back to the top
 * themselves.
 */
export function useFeedArrivals(data: FeedPages | undefined, tab: string, scope: string) {
  const [held, setHeld] = useState<HeldFeedPages | null>(null);
  const [notice, setNotice] = useState(false);
  const lastData = useRef<FeedPages | undefined>(undefined);

  useIsomorphicLayoutEffect(() => {
    const previous = lastData.current;
    lastData.current = data;
    if (held !== null || !data || data.pages.length === 0) return;
    const first = data.pages[0];
    const previousPosts = previous?.pages.flatMap((page) => page.items) ?? [];
    const chronological = adoptsFirstPage(tab);
    if (!holdsFirstPage(previousPosts, first, chronological, window.scrollY)) return;
    const known = new Set(previousPosts.map((post) => post.id));
    const count = chronological
      ? countNewPosts(known, first)
      : first.items.filter((post) => !known.has(post.id)).length;
    setHeld({ pages: previous?.pages ?? [first], count });
  }, [data, tab, held]);

  useIsomorphicLayoutEffect(() => {
    // Another tab or filter: whatever is held belongs to the one that left.
    setHeld(null);
  }, [scope]);

  const release = useCallback(() => {
    setHeld(null);
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  useEffect(() => {
    if (held === null) {
      setNotice(false);
      return;
    }
    // A reordered ranking can wait without a single new post: there is nothing to announce then.
    const announces = held.count > 0;
    const noticeAt = (scrollY: number) => announces && scrollY > NEW_POSTS_NOTICE_SCROLL;
    // One listener for both jobs: they were two, and every scroll event ran both.
    const onScroll = () => {
      // Back at the top, the posts that arrived are what the reader is going to see anyway. The
      // notice goes in the same event, so React commits both at once.
      if (window.scrollY === 0) {
        setHeld(null);
        setNotice(false);
      } else {
        setNotice(noticeAt(window.scrollY));
      }
    };
    setNotice(noticeAt(window.scrollY));
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [held]);

  return { pages: pagesWithHeldFirst(data, held), held, notice, release };
}
