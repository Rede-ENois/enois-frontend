/**
 * Categorias legadas da URL de /games. Hoje /games mostra só os jogos da comunidade; "diarios"
 * redireciona para a tela própria de Palavras (/palavras) e "edraw" para a tela própria do Édraw
 * (/edraw). Os valores ficam no tipo para reconhecer e redirecionar os endereços antigos.
 */
export type GamesCategory = "comunidade" | "diarios" | "edraw";
