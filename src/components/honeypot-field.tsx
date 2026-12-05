import { cloneElement, createElement, isValidElement } from "react";
import type { FormEvent, ReactElement, ReactNode } from "react";

import type { PropsDeElemento } from "@/types/components/honeypot/props-de-elemento";
import type { PropsDoCampoArmadilha } from "@/types/components/honeypot/props-do-campo-armadilha";
import type { ValorDoCampoArmadilha } from "@/types/components/honeypot/valor-do-campo-armadilha";

/** O nome do campo no corpo da escrita: o mesmo do `HoneypotGuard` no backend. */
export const HONEYPOT_FIELD = "website";

/** O valor de quem não é bot: o campo existe, vazio, e o backend não o trata como preenchido. */
export const HONEYPOT_VALUE = "";

/** O atributo do `<input>` escondido; o link (`armHoneypot`) o encontra por ele. */
const FIELD_ATTRIBUTE = "data-honeypot-field";

/**
 * Campo-armadilha do backend (`website`, ver `HoneypotGuard`): humano não vê nem preenche; bot que
 * preenche o formulário recebe sucesso falso e é banido. Vive fora da tela e fora da tabulação, e
 * nunca tem `required`: quem usa leitor de tela não tropeça nele.
 *
 * O componente não desenha markup de tela (regra `local/no-front-markup`): ele devolve os filhos
 * com uma cópia do `<form>` real que está lá dentro, acrescida do campo invisível e de um
 * `onSubmit` que roda antes do `onSubmit` de quem usa — é nele que o valor do bot é lido:
 *
 *   <HoneypotField onSubmit={(event, website) => { event.preventDefault(); save.mutate(website); }}>
 *     <form onSubmit={save}>...</form>
 *   </HoneypotField>
 *
 * Sem `onSubmit`, o campo também entra no `<form>` (o `<input>` fica no `FormData` de quem lê o
 * formulário inteiro). Só a cópia do componente recebe o campo: quem usa continua a passá-lo pelo
 * `onSubmit` de dentro.
 */
export function HoneypotField(props: PropsDoCampoArmadilha): ReactElement {
  return wrapForm(props.children as ReactNode, props.onSubmit) ?? (props.children as ReactElement);
}

/** Procura o `<form>` do app e devolve a cópia dele com o campo e o hook do envio. */
function wrapForm(
  children: ReactNode,
  onSubmit: ValorDoCampoArmadilha | undefined,
): ReactElement | null {
  if (Array.isArray(children)) {
    for (const child of children) {
      const done = wrapForm(child, onSubmit);
      if (done) return done;
    }
    return null;
  }
  if (!isValidElement(children)) return null;

  const props = children.props as PropsDeElemento;
  if (children.type === "form") {
    const original = props.onSubmit as ((event: FormEvent<HTMLFormElement>) => void) | undefined;
    if (original !== undefined && typeof original !== "function") {
      throw new TypeError(`onSubmit do formulário não é função: ${String(original)}`);
    }
    const pass = (event: FormEvent<HTMLFormElement>) => {
      const form = event.currentTarget as HTMLFormElement;
      const field = form.elements.namedItem(HONEYPOT_FIELD);
      onSubmit?.(event, field instanceof HTMLInputElement ? field.value : HONEYPOT_VALUE);
      // O envio de dentro continua sendo o de sempre; o evento é o mesmo, sem duplicar.
      if (typeof original === "function") {
        original(event);
      }
    };
    return cloneElement(
      children as ReactElement<PropsDeElemento>,
      { onSubmit: pass },
      ...toArray(props.children),
      createElement(InputArmadilha, { key: "honeypot" }),
    );
  }
  return wrapForm(props.children as ReactNode | undefined, onSubmit);
}

function toArray(children: unknown): ReactNode[] {
  if (children === null || children === undefined) return [];
  return Array.isArray(children) ? children : [children as ReactNode];
}

/** O campo invisível, no mesmo formato dos formulários antigos (fora da tela e da tabulação). */
function InputArmadilha() {
  return createElement("input", {
    type: "text",
    name: HONEYPOT_FIELD,
    tabIndex: -1,
    autoComplete: "off",
    "aria-hidden": "true",
    hidden: true,
    [FIELD_ATTRIBUTE]: "",
  });
}

/**
 * Preenche o campo invisível do formulário, como um bot que preenche cada campo faria. O backend
 * vê o valor, devolve sucesso falso e bane. Formulário sem o campo não muda nada.
 */
export function armHoneypot(form: HTMLFormElement | null): void {
  const campo = form?.querySelector<HTMLInputElement>(`[${FIELD_ATTRIBUTE}]`);
  if (campo && !campo.value) campo.value = "https://bot.example/preenchido";
}
