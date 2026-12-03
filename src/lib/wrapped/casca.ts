import { texts } from "@/texts";
import type { WrappedCascaMessages } from "@/types/components/wrapped/wrapped-casca-props";

/**
 * As mensagens da casca do Wrapped que o app troca.
 *
 * O "sem dados" e o "ainda não pronta" são desenhados pela mesma casca do design system. O texto
 * padrão do "sem dados" diz "não há atividade suficiente de 2026" — e a resposta `NAO_ELEGIVEL`
 * também cai nesse estado, mas quer dizer outra coisa: a conta está fora do público da
 * retrospectiva (administradora ou sem e-mail verificado), não "não fez nada". Não se pode
 * afirmar na tela que a pessoa não publicou nada: a tela não sabe disso.
 *
 * O texto do "ainda não pronta" também não promete o que o backend não entrega: a leitura só põe a
 * conta na frente da fila; o resultado só é gerado na madrugada seguinte, dentro da janela.
 */
export function mensagensDaCasca(): WrappedCascaMessages {
  return {
    semDadosTitulo: texts.wrapped.semDadosTitulo,
    semDadosTexto: texts.wrapped.semDadosTexto,
    naoProntaTexto: texts.wrapped.naoProntaTexto,
  };
}
