import type { ReactElement } from "react";

/**
 * Campo-armadilha do backend (`website`, ver `HoneypotGuard`): humano não vê nem preenche; bot que
 * preenche o formulário recebe sucesso falso e é banido. Vive fora da tela e fora da tabulação, e
 * nunca tem `required`: quem usa leitor de tela não tropeça nele.
 *
 * O componente devolve os filhos como vieram — este app não desenha markup (regra
 * `local/no-front-markup`) e a caixa invisível é do design system:
 *
 *   <HoneypotField>
 *     <HiddenInput name="website" autoComplete="off" tabIndex={-1} aria-hidden />
 *   </HoneypotField>
 *
 * Os formulários do design system recebem o valor vazio por prop (o `website` do payload). Os que
 * são `<form>` de verdade no app levam o input e o `armHoneypot` no envio.
 */
export function HoneypotField(props: { children: ReactElement }) {
  return props.children;
}

/** Marca no `<form>` do app que ele tem um campo-armadilha por dentro. */
export const HONEYPOT_FORM_ATTRIBUTE = "data-honeypot-form";

/**
 * Preenche o campo invisível do formulário, como um bot que preenche cada campo faria. O backend
 * vê o valor, devolve sucesso falso e bane. Formulário sem o campo não muda nada.
 */
export function armHoneypot(form: HTMLFormElement | null): void {
  const field = form?.querySelector<HTMLInputElement>("[data-honeypot-field]");
  if (field && !field.value) field.value = "https://bot.example/preenchido";
}
