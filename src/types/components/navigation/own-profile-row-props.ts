import type { Profile } from "@/types/application/profile/profile";

export type OwnProfileRowProps = {
  profile: Profile;
  onNavigate?: () => void;
};
