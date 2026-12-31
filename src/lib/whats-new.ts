import type { AuthUser } from "@/types/application/auth/auth-user";

/**
 * O popup abre no feed, para quem já concluiu o onboarding, somente quando o changelog automático
 * está ativado nas configurações da conta e a versão publicada ainda não foi vista. A preferência
 * e a última versão vista vivem no backend, então valem em todos os aparelhos.
 */
export function shouldShowWhatsNew(
  pathname: string,
  user: Pick<AuthUser, "onboardingCompleted"> | null | undefined,
  version: string | null | undefined,
  enabled: boolean | null | undefined,
  lastSeen: string | null | undefined,
): boolean {
  if (pathname !== "/feed" || !user || user.onboardingCompleted === false || !version) return false;
  if (!enabled) return false;
  return lastSeen !== version;
}
