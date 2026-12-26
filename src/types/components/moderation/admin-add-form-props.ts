/** Linha do formulário de promoção a admin: input + botão. */
export type AdminAddFormProps = {
  value: string;
  onValue: (value: string) => void;
  placeholder: string;
  label: string;
  submitLabel: string;
  submitDisabled: boolean;
  onSubmit: () => void;
};
