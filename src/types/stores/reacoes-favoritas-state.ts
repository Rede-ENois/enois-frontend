/**
 * As últimas reações que a pessoa usou, na ordem (a primeira é a mais recente).
 *
 * É daqui que o seletor compacto monta a fileira: nada é escolhido à mão, a reação que ela toca vai
 * para a frente. `usar` é chamado pelo seletor inteiro (compacto e painel do "+").
 */
export interface ReacoesFavoritasState {
  ultimas: string[];

  usar: (tipo: string) => void;
}
