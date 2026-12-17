import { type FormEvent, useEffect, useState } from "react";

import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";

import { texts } from "@/texts";
import { Button, Label, PasswordInput } from "@rede-enois/design-system/ui";
import { ArrowLeft, CheckCircle2, KeyRound, Loader2 } from "lucide-react";

import { useIsAuthenticated } from "@/lib/use-auth";

import { AppContainer } from "@/components/app-container";

const MIN_LENGTH = 8;

export const Route = createFileRoute("/mensagens/redefinir-senha")({
  head: () => ({ meta: [{ title: texts.messages.redefinirSenha.seoTitle }] }),
  component: RedefinirSenhaDaCriptografia,
});

/**
 * Redefine a senha da criptografia — a que abre as conversas — sem mexer na senha do login.
 *
 * O banner de chaves só conseguia reabrir a privada com a senha que a cifrou: quem deixou a senha
 * do login diferente da da criptografia e esqueceu esta última ficava sem saída. Este aparelho,
 * porém, guarda a privada em claro: aqui dá para recifrá-la com uma senha nova. O caminho de
 * redefinir por e-mail continua valendo para a senha do login; o que reabre as conversas num
 * aparelho novo depois disso é esta senha.
 */
// A tela de redefinir a senha do login (auth.reset) é do app; esta segue o mesmo desenho.
function RedefinirSenhaDaCriptografia() {
  const navigate = useNavigate();
  const authenticated = useIsAuthenticated();
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasKeys, setHasKeys] = useState<boolean | null>(null);
  const [show, setShow] = useState(false);

  // A marca da aba sobrevive à recarga da própria rota: é ela que mostra "deu certo" ao voltar da troca.
  useEffect(() => {
    void (async () => {
      const { senhaRedefinidaNaAba } = await import("@/stores/senha-criptografia-redefinida.store");
      const { hasLocalKeys } = await import("@/lib/e2e/key-manager");
      if (senhaRedefinidaNaAba()) {
        setDone(true);
        return;
      }
      setHasKeys(await hasLocalKeys());
    })();
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const senha = String(form.get("password") ?? "");
    const confirmacao = String(form.get("confirmation") ?? "");
    if (senha.length < MIN_LENGTH) {
      setError(texts.messages.redefinirSenha.tooShort);
      return;
    }
    if (senha !== confirmacao) {
      setError(texts.messages.redefinirSenha.mismatch);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const { redefinirSenhaDaCriptografia } = await import("@/lib/e2e/key-manager");
      const ok = await redefinirSenhaDaCriptografia(senha, confirmacao);
      if (ok) setDone(true);
      else setError(texts.messages.redefinirSenha.failed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppContainer>
      <div className="mx-auto w-full max-w-md py-6">
        <Link
          to="/mensagens"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />

          <>{texts.messages.redefinirSenha.back}</>
        </Link>

        {done ? (
          <div className="mt-8 text-center" data-e2e-redefinida="true">
            <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />

            <h1 className="mt-4 text-2xl font-semibold tracking-tight">
              {texts.messages.redefinirSenha.doneTitle}
            </h1>

            <p className="mt-2 text-sm text-muted-foreground">
              {texts.messages.redefinirSenha.doneDescription}
            </p>

            <Button
              className="mt-6 w-full gap-2 rounded-full"
              onClick={() => {
                void import("@/stores/senha-criptografia-redefinida.store").then(
                  ({ limparSenhaRedefinidaNaAba }) => {
                    limparSenhaRedefinidaNaAba();
                    navigate({ to: "/mensagens", reloadDocument: true });
                  },
                );
              }}
            >
              <>{texts.messages.redefinirSenha.backToMessages}</>
            </Button>
          </div>
        ) : (
          <div className="mt-6">
            <KeyRound className="h-10 w-10 text-primary" />

            <h1 className="mt-3 text-2xl font-semibold tracking-tight">
              {texts.messages.redefinirSenha.title}
            </h1>

            <p className="mt-2 text-sm text-muted-foreground">
              {texts.messages.redefinirSenha.description}
            </p>

            {authenticated === false && (
              <p className="mt-4 rounded-xl bg-destructive/10 px-4 py-2 text-sm text-destructive">
                {texts.messages.redefinirSenha.needSession}
              </p>
            )}

            {authenticated && hasKeys === false && (
              <p
                className="mt-4 rounded-xl bg-muted px-4 py-2 text-sm text-muted-foreground"
                data-e2e-sem-chaves="true"
              >
                {texts.messages.redefinirSenha.noKeysHere}
              </p>
            )}

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">
                  {texts.messages.redefinirSenha.newLabel}
                </Label>

                <PasswordInput
                  name="password"
                  revealed={show}
                  onToggle={() => setShow((value) => !value)}
                  placeholder={texts.messages.redefinirSenha.newPlaceholder}
                  autoComplete="new-password"
                  required
                  maxLength={128}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm font-medium">
                  {texts.messages.redefinirSenha.confirmLabel}
                </Label>

                <PasswordInput
                  name="confirmation"
                  revealed={show}
                  onToggle={() => setShow((value) => !value)}
                  placeholder={texts.messages.redefinirSenha.confirmPlaceholder}
                  autoComplete="new-password"
                  required
                  maxLength={128}
                />
              </div>

              <p className="text-xs text-muted-foreground">
                {texts.messages.redefinirSenha.notAccountPassword}
              </p>

              {error && (
                <p
                  className="rounded-xl bg-destructive/10 px-4 py-2 text-sm text-destructive"
                  data-e2e-erro="true"
                >
                  {error}
                </p>
              )}

              <Button
                type="submit"
                className="w-full gap-2 rounded-full"
                disabled={loading || !authenticated || hasKeys === null}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>{texts.messages.redefinirSenha.action}</>
                )}
              </Button>
            </form>
          </div>
        )}
      </div>
    </AppContainer>
  );
}
