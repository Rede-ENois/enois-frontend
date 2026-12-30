import type { BrowserTaskKind } from "@/types/application/cooperative-network/browser-task-kind";
import type { BrowserTaskResult } from "@/types/application/cooperative-network/browser-task-result";

import { validateTaskResult } from "../execution/task-contract";
import { CooperativeNetworkError } from "../runtime/cooperative-error";

/**
 * Validação independente do resultado remoto (etapa G): a forma passa pelo contrato local fechado
 * e, além da assinatura do par, o digest e o tamanho precisam bater com o payload que o próprio
 * solicitante decodificou e verificou. Um par malicioso ou com bug não consegue devolver outro
 * resultado só assinando o envelope.
 */
export function validateRemoteSuccessResult(input: {
  kind: BrowserTaskKind;
  result: BrowserTaskResult | null;
  expectedDigestBase64Url: string;
  expectedByteLength: number;
}): BrowserTaskResult {
  let result: BrowserTaskResult;
  try {
    result = validateTaskResult(input.kind, input.result);
  } catch {
    throw new CooperativeNetworkError(
      "REMOTE_RESULT_INVALID",
      "Resultado remoto fora do contrato tipado da tarefa.",
    );
  }
  if (
    result.kind !== input.kind ||
    result.byteLength !== input.expectedByteLength ||
    result.digestBase64Url !== input.expectedDigestBase64Url
  ) {
    throw new CooperativeNetworkError(
      "REMOTE_RESULT_INVALID",
      "Resultado remoto diverge do payload verificado localmente.",
    );
  }
  return result;
}
