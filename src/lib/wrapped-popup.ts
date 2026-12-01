import { useWrappedPopupStore } from "@/stores/wrapped-popup.store";
import type { WrappedResposta } from "@/types/application/wrapped/wrapped-resposta";

/**
 * Fuso da janela do Wrapped: o mesmo do backend (`America/Sao_Paulo`). Quem decide se a
 * retrospectiva pode ser vista é o servidor (`FORA_DA_JANELA`); o front só repete a data para não
 * pedir uma ida e volta por tela aberta nos outros meses.
 */
const FUSO = "America/Sao_Paulo";

function mesEmSaoPaulo(instante: Date): number {
  const mes = new Intl.DateTimeFormat("en", { timeZone: FUSO, month: "numeric" }).format(instante);
  return Number(mes);
}

/**
 * A retrospectiva do ano aparece de 1º de dezembro 00:00 até 1º de janeiro 00:00 (fuso de São
 * Paulo), como o backend. Em janeiro o mês é 1 e a janela já fechou.
 */
export function dentroDaJanelaDoWrapped(agora: Date = new Date()): boolean {
  return mesEmSaoPaulo(agora) === 12;
}

/** Fechado uma vez no navegador, o popup do ano não abre mais (ver `wrapped-popup.store`). */
export function fecharPopupDoWrapped(ano: number): void {
  useWrappedPopupStore.getState().fechar(ano);
}

/** Telas onde o convite vale, por preferência: o perfil primeiro, o feed e a home depois. */
const TELAS = ["/perfil", "/feed", "/"];

function naTelaDePerfil(pathname: string, base: string): boolean {
  return base === "/perfil"
    ? pathname === base || pathname.startsWith(`${base}/`)
    : pathname === base;
}

/** Quem está na retrospectiva não precisa de um popup mandando abrir o que já está aberto. */
function naRetrospectiva(pathname: string): boolean {
  return pathname === "/wrapped" || pathname.startsWith("/wrapped/");
}

/** O ano já foi fechado neste navegador? */
export function foiFechado(ano: number): boolean {
  return useWrappedPopupStore.getState().fechados.includes(ano);
}

/**
 * Quando o popup do Wrapped abre: em dezembro, para a pessoa logada que chegou ao feed (o
 * onboarding terminado é o que põe alguém lá), no perfil, uma vez por navegador e ano.
 */
export function deveAbrirPopupDoWrapped(
  pathname: string,
  ano: number,
  user: object | null | undefined,
  resposta: WrappedResposta | null | undefined,
  agora: Date = new Date(),
): boolean {
  if (!user) return false;
  if (!dentroDaJanelaDoWrapped(agora) || naRetrospectiva(pathname)) return false;
  if (!TELAS.some((base) => naTelaDePerfil(pathname, base))) return false;
  if (!resposta || !temOQueMostrar(resposta)) return false;
  return !foiFechado(ano);
}

/**
 * Há retrospectiva para convidar? `NOT_READY` está a caminho (o servidor diz que a conta tem
 * fila), então o convite vale; `READY` só com retrospectiva de verdade — sem atividade a resposta
 * vem marcada como `dadosInsuficientes` e o popup seria o de "ano quieto", que ninguém precisa ver.
 */
export function temOQueMostrar(resposta: WrappedResposta): boolean {
  if (resposta.status === "NOT_READY") return true;
  return (
    resposta.status === "READY" && !resposta.dadosInsuficientes && resposta.retrospectiva != null
  );
}
