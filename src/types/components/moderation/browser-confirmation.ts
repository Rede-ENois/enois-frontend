import type { BrowserAdminRow } from "@/types/application/network/browser-admin-row";

/** Ação administrativa pendente de confirmação para um navegador voluntário. */
export type BrowserModerationConfirmation = {
  kind: "suspend" | "resume";
  row: BrowserAdminRow;
};
