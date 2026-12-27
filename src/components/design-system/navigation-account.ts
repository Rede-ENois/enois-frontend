import { useQuery } from "@tanstack/react-query";

import type { AccountNavHrefs } from "@/types/components/navigation/account-nav-hrefs";

import { moderationApi } from "@/lib/api";
import { hasSessionFlag } from "@/lib/session";

/** As mesmas rotas do menu da conta: carteira, conta e segurança e suporte. */
export const ACCOUNT_NAV_HREFS: AccountNavHrefs = {
  wallet: "/carteira",
  support: "/suporte",
  account: "/configuracoes/conta",
};

/** Whether the person moderates (and so can open the moderator panel). */
export function useModeratorHref(): string | undefined {
  const { data: moderator } = useQuery({
    queryKey: ["moderator", "me"],
    queryFn: () => moderationApi.me(),
    enabled: hasSessionFlag(),
    retry: false,
    staleTime: 600_000,
  });
  return moderator && (moderator.moderator || moderator.admin) ? "/moderador" : undefined;
}

/** Os destinos fixos da seção Conta mais o painel de moderador, quando existe. */
export function useAccountNavHrefs(): AccountNavHrefs {
  const moderator = useModeratorHref();
  return { ...ACCOUNT_NAV_HREFS, moderator };
}
