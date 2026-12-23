/**
 * Destino da sugestão: os públicos recebem a issue pela API do backend; `SUPPORT` (acesso, senha,
 * e-mail, 2FA) nunca vira issue pública — o moderador abre o formulário privado já preenchido.
 */
export type SuggestionTarget = "BACKEND" | "FRONTEND" | "DESIGN_SYSTEM" | "SUPPORT";
