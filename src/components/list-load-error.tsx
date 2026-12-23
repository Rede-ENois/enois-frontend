import { Button, EmptyState } from "@rede-enois/design-system/ui";
import { AlertTriangle } from "lucide-react";

/**
 * Falha de leitura no lugar do vazio.
 *
 * Uma lista cuja API falhou não é uma lista vazia: dizer "não há nada aqui" empurra a pessoa a
 * acreditar que o conteúdo sumiu (relatório da revisão do front, §7). O aviso diz que foi o
 * carregamento e oferece a tentativa de novo.
 */
export function ListLoadError({
  message,
  retryLabel,
  onRetry,
  retrying = false,
}: {
  message: string;
  retryLabel: string;
  onRetry: () => void;
  /** A recarga já está a caminho: o botão desabilita e o aviso não parece morto. */
  retrying?: boolean;
}) {
  return (
    <EmptyState icon={AlertTriangle} title={message}>
      <Button size="sm" variant="outline" disabled={retrying} onClick={onRetry}>
        {retryLabel}
      </Button>
    </EmptyState>
  );
}
