import type { PostView } from "@/types/application/feed/post-view";
import type { ProfilePinProps } from "@/types/routes/profile/profile-pin-props";

export type ProfilePostsListProps = ProfilePinProps & {
  posts: PostView[];
  pinnedId: string | null;
};
