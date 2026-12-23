// Entrada para a conta profissional no menu da conta (issue #1411). A interface PROFISSIONAL só
// aparece no menu quando o perfil está ACTIVE; sem este convite, quem ainda não criou o perfil não
// tem como chegar às vagas, serviços e mentoria sem adivinhar a rota /profissional.
import { texts } from "@/texts";
import type { AccountMenuProfessionalLinkProps } from "@/types/components/account/account-menu-professional-link-props";
import { AppLink } from "@rede-enois/design-system/ui";
import { Briefcase } from "lucide-react";

export function AccountMenuProfessionalLink({ onNavigate }: AccountMenuProfessionalLinkProps) {
  return (
    <div className="px-2">
      <AppLink
        href="/profissional"
        onClick={onNavigate}
        className="flex h-10 items-center justify-center gap-2 rounded-full bg-surface-2 text-sm font-bold text-text-strong transition hover:text-primary"
      >
        <Briefcase aria-hidden className="h-[18px] w-[18px]" />

        <>{texts.navigation.items.professionalProfile}</>
      </AppLink>
    </div>
  );
}
