/**
 * Operações internas que o worker isolado do Browser Node sabe executar.
 *
 * <p>É uma allowlist fechada: nada de eval, Function, importScripts ou código recebido da rede.
 * Uma tarefa só roda se o tipo estiver aqui e o payload passar na validação estrita.</p>
 */
export type BrowserTaskKind = "SHA256_DIGEST";
