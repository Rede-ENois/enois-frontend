/** Formulário de nomeação direta de moderador. */
export type AddModeratorFormViewProps = {
  title: string;
  description: string;
  usernameLabel: string;
  username: string;
  onUsername: (value: string) => void;
  usernamePlaceholder: string;
  noteLabel: string;
  note: string;
  onNote: (value: string) => void;
  notePlaceholder: string;
  submitLabel: string;
  submitDisabled: boolean;
  onSubmit: () => void;
};
