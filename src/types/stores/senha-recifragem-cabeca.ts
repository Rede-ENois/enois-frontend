/**
 * O que a cifra da cabeça do envelope da recifragem protege: a chave AES crua e o `iv` da senha
 * — ver `types/stores/senha-recifragem-envelope.ts`.
 */
export interface SenhaRecifragemCabeca {
  readonly k: string;
  readonly iv: string;
}
