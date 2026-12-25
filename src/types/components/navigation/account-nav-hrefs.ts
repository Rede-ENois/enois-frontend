import type { ReactNode } from "react";

export type AccountNavHrefs = {
  wallet: string;
  account: string;
  support: string;
  /** Present only for whoever moderates. */
  moderator?: string;
};
