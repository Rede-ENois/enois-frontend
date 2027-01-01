import type { CallTopology } from "@rede-enois/design-system/domain";

/** Vizinhos diretos escolhidos para esta ponta e o modo correspondente. */
export type CallTopologyPlan = {
  topology: CallTopology;
  peers: string[];
};
