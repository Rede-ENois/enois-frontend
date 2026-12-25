/**
 * Cartão de aviso de erro das telas de conta/moderação: o mesmo bloco que as rotas já usavam,
 * agora numa view só. Mora aqui porque desenha markup e a regra `no-front-markup` proíbe isso
 * na rota.
 */
export function InlineErrorNotice({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-border-soft bg-surface-card p-6 text-sm text-text-subtle">
      {message}
    </div>
  );
}
