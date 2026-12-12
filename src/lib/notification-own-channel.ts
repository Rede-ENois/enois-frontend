/**
 * Tipos de aviso que têm canal próprio e por isso ficam fora da lista do sino: mensagens vivem no
 * dock e no balão; convites de conexão, na aba Solicitações. Em maiúsculas, como o servidor guarda.
 */
export const OWN_CHANNEL_KINDS: readonly string[] = [
  "CONNECTION_REQUEST",
  "NEW_MESSAGE",
  "NEW_WORK_MESSAGE",
];

export function hasOwnChannel(kind: string): boolean {
  return OWN_CHANNEL_KINDS.includes(kind.toUpperCase());
}
