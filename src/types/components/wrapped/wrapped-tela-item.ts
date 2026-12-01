import type { WrappedTelaChave } from "./wrapped-tela-chave";

/** Uma tela na lista: a chave e o nome curto que aparece no ponto da navegação. */
export type WrappedTelaItem = { key: WrappedTelaChave; rotulo: string };
