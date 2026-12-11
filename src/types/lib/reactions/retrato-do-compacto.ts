/**
 * O que a passada do compacto do seletor quer no DOM, sem ter tocado em nada: a fileira das últimas
 * reações usadas, na ordem, e o texto novo das figurinhas.
 */
export type RetratoDoCompacto = { fileira: string[]; texto: Map<HTMLElement, string> };
