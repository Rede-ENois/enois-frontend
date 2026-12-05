// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { armHoneypot } from "./honeypot-field";

const formWithField = () => {
  const form = document.createElement("form");
  const field = document.createElement("input");
  field.setAttribute("data-honeypot-field", "");
  field.value = "";
  form.append(field);
  return { form, field };
};

describe("armHoneypot", () => {
  it("preenche o campo invisível do formulário como um bot que preenche tudo", () => {
    const { form, field } = formWithField();
    armHoneypot(form);
    expect(field.value).toBe("https://bot.example/preenchido");
  });

  it("formulário sem o campo e envio repetido não mudam nada", () => {
    const { form, field } = formWithField();
    expect(() => armHoneypot(document.createElement("form"))).not.toThrow();
    expect(() => armHoneypot(null)).not.toThrow();
    field.value = "texto de gente";
    armHoneypot(form);
    expect(field.value).toBe("texto de gente");
  });
});
