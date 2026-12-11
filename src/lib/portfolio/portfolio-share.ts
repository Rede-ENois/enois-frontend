import { useEffect, useRef, useState } from "react";

import type { PortfolioShareStatus } from "@rede-enois/design-system/domain";

import { portfolioHref } from "./portfolio-teaser";

/** Quanto tempo o "copiado"/"compartilhado" (ou o erro) fica na tela antes de voltar ao normal. */
const RESET_MS = 3000;

/** O endereço absoluto da vitrine: é ele que vai no menu do sistema e na área de transferência. */
export function portfolioShareUrl(username: string, origin = window.location.origin): string {
  return new URL(portfolioHref(username), origin).toString();
}

/**
 * Compartilha pelo menu nativo quando existe; senão copia. Fechar o menu nativo (AbortError) não
 * é erro: a pessoa só desistiu, então o estado volta a "idle".
 */
export async function sharePortfolioUrl(url: string, title: string): Promise<PortfolioShareStatus> {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title, url });
      return "shared";
    } catch (error) {
      return error instanceof DOMException && error.name === "AbortError" ? "idle" : "error";
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "error";
  }
}

/**
 * O botão de compartilhar de uma vitrine, com o resultado voltando a "idle" depois de alguns
 * segundos. O endereço é montado na hora do toque: só faz sentido a partir da página em que a
 * pessoa está.
 */
export function usePortfolioShare(username: string, title: string) {
  const [status, setStatus] = useState<PortfolioShareStatus>("idle");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const share = async () => {
    window.clearTimeout(timer.current);
    const next = await sharePortfolioUrl(portfolioShareUrl(username), title);
    setStatus(next);
    if (next !== "idle") timer.current = window.setTimeout(() => setStatus("idle"), RESET_MS);
  };

  return { status, share };
}
