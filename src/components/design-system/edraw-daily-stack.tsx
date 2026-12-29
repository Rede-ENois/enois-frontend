import type { ReactNode } from "react";

/** Empilha o painel diário e o Édraw com o mesmo respiro vertical das seções do DS. */
export function EdrawDailyStack({ children }: { children: ReactNode }) {
  return <div className="space-y-6">{children}</div>;
}
