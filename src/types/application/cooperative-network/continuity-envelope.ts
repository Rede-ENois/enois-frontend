import type { ContinuityMessageBody } from "./continuity-message-body";

/** Envelope fechado `enois-cache:v1` trocado como quadro opaco no canal lógico `continuity`. */
export type ContinuityEnvelope = {
  v: 1;
  protocol: "enois-cache:v1";
  body: ContinuityMessageBody;
  signature: string;
};
