import { texts } from "@/texts";
import { Button } from "@rede-enois/design-system/ui";

export function NewGroupButton({ onClick, open = false }: { onClick: () => void; open?: boolean }) {
  // Aberto, o mesmo botão fecha: antes não havia como recolher o formulário de grupo.
  return (
    <Button size="sm" variant="outline" onClick={onClick} data-new-group="" aria-expanded={open}>
      {open ? texts.messages.back : texts.messages.newGroup}
    </Button>
  );
}
