import type { InterfaceContext } from "@rede-enois/design-system/domain";

/** The Social / Profissional switcher data the menu renders at its top. */
export type MenuSwitcher = {
  value: InterfaceContext;
  onChange: (next: InterfaceContext) => void;
  professionalSetupHref?: string | null;
};
