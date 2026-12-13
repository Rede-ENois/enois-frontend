/**
 * O envelope da senha nova que a troca (ou redefinição) de senha deixa na aba para o login
 * retomar a recifragem pendente — ver `stores/senha-recifragem.store`.
 */
export interface SenhaRecifragemEnvelope {
  readonly versao: 1;
  /** `{ k: chave AES crua (32 bytes), iv }` em JSON, cifrado em RSA-OAEP para a pública da conta. */
  readonly cabeca: string;
  /** A senha nova cifrada em AES-256-GCM pela chave da cabeça. */
  readonly cifrado: string;
}
