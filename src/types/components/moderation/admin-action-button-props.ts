/** Botão pequeno padrão das listas administrativas. */
export type AdminActionButtonProps = {
  label: string;
  destructive?: boolean;
  disabled?: boolean;
  onClick: () => void;
};
