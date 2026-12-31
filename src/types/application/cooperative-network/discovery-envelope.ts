import type { DiscoveryMessageBody } from "./discovery-message-body";

/** Envelope fechado `enois-discovery:v1` transportado como quadro opaco no canal `discovery`. */
export type DiscoveryEnvelope = {
  v: 1;
  protocol: "enois-discovery:v1";
  body: DiscoveryMessageBody;
  signature: string;
};
