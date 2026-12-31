# Experiências interativas — auditoria e reconstrução

## Onda 1 — Auditoria dos 15 jogos anteriores

| Jogo                | Veredito   | Motivo                                                                                                   |
| ------------------- | ---------- | -------------------------------------------------------------------------------------------------------- |
| Senha do Inferno    | REFAZER    | virou desafio progressivo de 7 regras com 3 tentativas e falha explícita por regra                       |
| Mistureba           | REFAZER    | deixou de ser caça-palavras e virou crafting: 11 receitas, combustível limitado e descoberta progressiva |
| Torrar Tudo         | REFAZER    | virou simulação de orçamento R$ 100 com 6 compras, felicidade, meta de gasto e ofertas variadas          |
| Na Mosca            | REFAZER    | alvos encolhem com velocidade crescente, 10 rodadas e 3 vidas                                            |
| Tá Ligado?          | REFAZER    | memória por níveis (sequência cresce), 3 vidas e pontuação por nível                                     |
| Mete Marcha         | REFAZER    | corrida de 12 palavras em 30s; erro tira 2s e zera combo                                                 |
| Deu Ruim            | REFAZER    | cozinha sob pressão: ordem da receita, 45s, 3 erros encerram                                             |
| Tá Quente / Tá Frio | REFAZER    | 3 rodadas com faixas crescentes (100/200/500) e 6 palpites por rodada                                    |
| E Agora, José?      | SUBSTITUIR | era só dilema sem consequência; removido da coleção                                                      |
| Que Loucura!        | SUBSTITUIR | quiz de intruso simples demais; removido                                                                 |
| Boa Sorte Aí        | SUBSTITUIR | cara ou coroa sem habilidade; removido                                                                   |
| Boca Livre          | SUBSTITUIR | gerador de frases sem objetivo; removido                                                                 |
| Se Vira!            | SUBSTITUIR | múltipla escolha com resposta óbvia; removido                                                            |
| Sem Caô             | SUBSTITUIR | pergunta e resposta simples; removido                                                                    |
| Vale a Pena?        | SUBSTITUIR | comparação de preços isolada; removido                                                                   |

## Ondas seguintes

- **Onda 2–3:** mecânicas reconstruídas nos 8 jogos mantidos, com objetivo explícito, risco, progressão e reinício.
- **Onda 4:** recorde local por jogo, ranking no backend (`/experiences/scores` e `/experiences/leaderboard`) e compartilhamento de resultado. A emissão de Faíscas para estas experiências não foi ligada (sem regra econômica aprovada); não há valores financeiros calculados no frontend.
- **Onda 5–6:** regras puras isoladas em `src/lib/experiencias/regras.ts` com testes unitários; testes de UI para abertura e consequência de erro.
- **Onda 7:** pendente de nova rodada de QA em navegador real e revisão de balanceamento com jogadores.
