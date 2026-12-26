/** Campos do formulário de punição (direta ou por proposta de votação). */
export type SanctionFormViewProps = {
  title: string;
  description: string;
  usernameLabel: string;
  usernameAriaLabel: string;
  usernamePlaceholder: string;
  username: string;
  onUsername: (value: string) => void;
  typeLabel: string;
  type: "RESTRICTION" | "BAN";
  onType: (value: "RESTRICTION" | "BAN") => void;
  reasonLabel: string;
  reasonAriaLabel: string;
  reasonPlaceholder: string;
  reason: string;
  onReason: (value: string) => void;
  submitLabel: string;
  submitDisabled: boolean;
  onSubmit: () => void;
};
