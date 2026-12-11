import type { UseMutationResult } from "@tanstack/react-query";

import type { PostView } from "@/types/application/feed/post-view";

/** A fixação do post no próprio perfil (#1139): a mutação que alterna e as props dos cards. */
export type ProfilePinProps = {
  isOwnProfile: boolean;
  togglePin: UseMutationResult<unknown, unknown, PostView>;
};
