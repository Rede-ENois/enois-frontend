import { type FormEvent, useState } from "react";

import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";

import { texts } from "@/texts";
import { Button, Label, PasswordInput } from "@rede-enois/design-system/ui";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { z } from "zod";

import { ApiError, authApi } from "@/lib/api";
import { ogMetas } from "@/lib/seo";

import { AuthHero } from "@/components/auth-hero";

export const Route = createFileRoute("/auth/reset")({
  validateSearch: (search: Record<string, unknown>): { token?: string } => ({
    token: typeof search.token === "string" ? search.token : undefined,
  }),
  head: () => ({
    meta: [
      { title: texts.auth.seo.resetTitle },
      { name: "description", content: texts.auth.seo.resetDescription },
      ...ogMetas(texts.auth.seo.resetTitle, texts.auth.seo.resetDescription),
    ],
  }),
  component: ResetPassword,
});

const resetSchema = z.object({
  password: z.string().min(8, texts.auth.validation.passwordMin).max(128),
});

/**
 * Depois do reset, as chaves das mensagens no servidor ainda estão fechadas com a senha antiga —
 * a que a pessoa esqueceu. Quem chega aqui neste aparelho (é ele que tem a privada em claro)
 * recifra com a senha nova, e o passado continua legível em qualquer aparelho depois disso.
 *
 * O reset devolve sessão (ou renova a que o link trouxe), então a recifragem roda com autorização.
 * Num aparelho sem chaves o no-op é normal; se a recifragem falhar, a senha já foi trocada e o
 * aviso aparece na tela de sucesso em vez de esconder a falha.
 */
async function rewrapMessageKeys(newPassword: string): Promise<boolean> {
  try {
    const { reencryptAllAndUpload } = await import("@/lib/e2e/key-manager");
    await reencryptAllAndUpload(newPassword);
    return true;
  } catch {
    return false;
  }
}

function ResetPassword() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const token = search.token ?? "";
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);
  // Se a recifragem das chaves não puder acontecer aqui, a tela de sucesso diz o que fazer.
  const [keysRewrapped, setKeysRewrapped] = useState(true);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = resetSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as string] = issue.message;
      setErrors(next);
      return;
    }
    if (!token) {
      setErrors({ form: texts.auth.reset.invalidLink });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      // A pública do par ativo sela a recifragem pendente, lida antes: redefinir a senha derruba a
      // sessão, e depois dela a próxima tela autenticada é um login — a privada do mesmo par abre
      // o envelope lá.
      const { registrarRecifragemPendente } = await import("@/lib/e2e/key-manager");
      const { guardarEnvelopeDaRecifragem, chavePublicaDaConta, descartarEnvelopeDaRecifragem } =
        await import("@/stores/senha-recifragem.store");
      const chaveDeAbertura = await chavePublicaDaConta().catch(() => null);
      await authApi.resetPassword(token, parsed.data.password);
      const recifradas = await rewrapMessageKeys(parsed.data.password);
      setKeysRewrapped(recifradas);
      // O que a recifragem não levou fica para o próximo login reenviar, com a senha nova guardada
      // SÓ dentro do envelope (a privada do par ativo o abre depois do relogin).
      if (!recifradas && chaveDeAbertura) {
        await registrarRecifragemPendente();
        await guardarEnvelopeDaRecifragem(parsed.data.password, chaveDeAbertura);
      } else {
        descartarEnvelopeDaRecifragem();
      }
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && err.code === "TOKEN_ALREADY_USED") {
        setErrors({ form: texts.auth.reset.usedLink });
      } else if (err instanceof ApiError) {
        setErrors({ form: err.message });
      } else {
        setErrors({ form: texts.errors.unexpected });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 min-h-screen lg:grid-cols-2">
      {/* Brand side */}
      <aside
        className="relative hidden flex-col justify-between overflow-hidden p-10 text-primary-foreground lg:flex"
        style={{ background: "var(--gradient-primary)" }}
      >
        <div
          aria-hidden
          className="absolute -right-20 -top-20 h-96 w-96 rounded-full bg-primary-foreground/10 blur-3xl"
        />
        <div
          aria-hidden
          className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-primary-foreground/10 blur-3xl"
        />

        <Link to="/" className="relative flex items-center gap-2">
          <img src="/brand/mark-primary.svg" alt="" className="h-9 w-9 shrink-0" />

          <span className="text-lg font-semibold tracking-tight">
            <>{texts.brand.prefix}</>

            <span className="gradient-text">{texts.brand.accent}</span>
          </span>
        </Link>

        <AuthHero />
      </aside>

      {/* Form side */}
      <section className="flex flex-col px-6 py-10 sm:px-12">
        <div className="flex items-center justify-between lg:hidden">
          <Link to="/" className="flex items-center gap-2">
            <img src="/brand/mark-primary.svg" alt="" className="h-9 w-9 shrink-0" />

            <span className="font-semibold tracking-tight">
              <>{texts.brand.prefix}</>

              <span className="gradient-text">{texts.brand.accent}</span>
            </span>
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          {done ? (
            <div className="text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />

              <h1 className="mt-4 text-2xl font-semibold tracking-tight">
                {texts.auth.reset.successTitle}
              </h1>

              <p className="mt-2 text-sm text-muted-foreground">
                {texts.auth.reset.successDescription}
                {!keysRewrapped ? ` ${texts.auth.reset.keysNotRewrapped}` : ""}
              </p>

              <Button
                className="mt-6 w-full gap-2 rounded-full"
                onClick={() => navigate({ to: "/entrar", search: { tab: "login" } })}
              >
                <>{texts.auth.reset.enterNow}</>

                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">{texts.auth.reset.title}</h1>

              <p className="mt-1 text-sm text-muted-foreground">{texts.auth.reset.description}</p>

              <form method="post" onSubmit={submit} className="mt-6 space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label className="text-sm font-medium">{texts.auth.fields.newPassword}</Label>

                  <PasswordInput
                    name="password"
                    revealed={show}
                    onToggle={() => setShow((value) => !value)}
                    placeholder={texts.auth.placeholders.newPassword}
                    autoComplete="new-password"
                    required
                    maxLength={128}
                  />
                  {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
                </div>

                {errors.form && (
                  <p className="rounded-xl bg-destructive/10 px-4 py-2 text-sm text-destructive">
                    {errors.form}
                  </p>
                )}
                <Button type="submit" className="w-full gap-2 rounded-full" disabled={loading}>
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <>{texts.auth.reset.action}</>

                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>

              <p className="mt-6 text-center text-xs text-muted-foreground">
                <>{texts.auth.reset.remembered}</>

                <Link
                  to="/entrar"
                  search={{ tab: "login" }}
                  className="text-primary underline underline-offset-2"
                >
                  {texts.common.enter}
                </Link>
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
