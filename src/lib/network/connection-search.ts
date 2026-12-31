import type { NetworkUser } from "@/types/application/network/network-user";

/** Lowercase without accents, so "joao" finds "João". */
function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * A connection matches the term by name or by @username, the way the person types it: the "@" is
 * optional and case and accents do not count.
 */
export function connectionMatches(
  user: Pick<NetworkUser, "name" | "username">,
  term: string,
): boolean {
  const wanted = fold(term.trim()).replace(/^@/, "");
  if (!wanted) return true;
  return [user.name, user.username].some((value) => fold(value).includes(wanted));
}

/** The connections that match the search, in the order they came from the server. */
export function filterConnections<T extends Pick<NetworkUser, "name" | "username">>(
  connections: readonly T[],
  term: string,
): T[] {
  return connections.filter((user) => connectionMatches(user, term));
}
