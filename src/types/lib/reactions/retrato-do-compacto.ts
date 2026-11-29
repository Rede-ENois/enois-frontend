/**
 * O que a passada do compacto do seletor quer no DOM, sem ter tocado em nada: a fileira das
 * favoritas (ou `null` para deixar o desenho do design system) e o texto novo das figurinhas.
 */
export type RetratoDoCompacto = { fileira: string[] | null; texto: Map<HTMLElement, string> };
