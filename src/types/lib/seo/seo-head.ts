import type { JSX } from "react";

/** O nó `script:ld+json` do router para um objeto JSON-LD. */
export type JsonLdMeta = {
  "script:ld+json": Record<string, unknown>;
} & JSX.IntrinsicElements["meta"];
