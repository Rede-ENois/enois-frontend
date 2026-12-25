import { useEffect, useState } from "react";

import { subscribeLiteFlags } from "@/lib/lite-mode";

/**
 * Estado vivo de uma chave do aparelho (valores do `localStorage` lidos por `read`).
 *
 * Quem grava avisa por `subscribeLiteFlags`, então a mesma chave aberta em dois lugares —
 * a aba de "Aparência do perfil" e o "Uso saudável" de Conta — mostra o mesmo valor sem
 * recarregar, inclusive quando a mudança vem de outra aba do navegador.
 */
export function useDeviceSwitch(read: () => boolean): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(read);

  useEffect(() => {
    const sync = () => setOn(read());
    sync();
    return subscribeLiteFlags(sync);
  }, [read]);

  return [on, setOn];
}
