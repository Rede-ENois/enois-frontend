import type { ReactNode } from "react";

import type { ValorDoCampoArmadilha } from "@/types/components/honeypot/valor-do-campo-armadilha";

export type PropsDoCampoArmadilha = {
  children: ReactNode;
  onSubmit?: ValorDoCampoArmadilha;
  /** O mesmo envio que o `<form>` de dentro recebe nos testes: `event.currentTarget` é o form. */
};
