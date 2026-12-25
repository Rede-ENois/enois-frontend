import type { AccountNavHrefs } from "@/types/components/navigation/account-nav-hrefs";

export type AccountNavSectionProps = {
  collapsed?: boolean;
  hrefs: AccountNavHrefs;
  onNavigate?: () => void;
};
