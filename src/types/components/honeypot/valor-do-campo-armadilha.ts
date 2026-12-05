import type { FormEvent } from "react";

/** O envio, com o valor do campo-armadilha ("" para gente; o bot que o preenche fica com o texto). */
export type ValorDoCampoArmadilha = (event: FormEvent<HTMLFormElement>, website: string) => void;
