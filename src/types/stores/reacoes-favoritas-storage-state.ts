/**
 * O que o navegador guarda da fileira: o histórico de cada casa do compacto, sem as ações do store.
 *
 * Lido de volta às cegas (o arquivo é editável e sobrevive a versões antigas), então o campo pode
 * vir com qualquer coisa — de `null` a uma lista com mil códigos.
 */
export interface ReacoesFavoritasStorageState {
  grades?: unknown;
}
