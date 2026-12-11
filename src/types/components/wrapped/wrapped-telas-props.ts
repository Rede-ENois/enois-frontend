import type { WrappedVitrine } from "@/types/components/wrapped/wrapped-vitrine";
import type { WrappedEstado } from "@rede-enois/design-system/domain";

/** O container entrega tudo pronto: o estado da casca, a vitrine, o nome de quem abre e as ações. */
export type WrappedTelasProps = {
  estado: WrappedEstado;
  vitrine: WrappedVitrine | null;
  nome: string;
  onRetry: () => void;
  onShare: () => void;
};
