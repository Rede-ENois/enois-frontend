import { useMessages } from "@rede-enois/design-system";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@rede-enois/design-system/ui";
import { HeartPulse } from "lucide-react";

import { HealthyUsagePanel } from "@/components/design-system/healthy-usage-panel";

/**
 * Uso saudável em diálogo (o mesmo conteúdo de `HealthyUsagePanel`, agora reusado também pela
 * página única de "Aparência e personalização"): o lembrete de pausa, a personalização e, na
 * segunda aba, os avisos e as preferências de notificação da conta. Cada abertura monta o
 * painel do zero para reler o que está no aparelho e na conta.
 */
export function HealthyUsageDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const messages = useMessages().healthyUsageDialog;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-normal">
            <HeartPulse className="h-5 w-5 text-primary" />
            {messages.title}
          </DialogTitle>
        </DialogHeader>

        {open && <HealthyUsagePanel key="aberto" onSaved={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}
