# Experiências interativas — reconstrução

## O que existe agora

12 jogos originais em `/experiencias`, cada um com objetivo explícito, regras na tela inicial,
consequência para o erro, progressão, recorde local + ranking no backend e uma mecânica própria:

| Jogo                | Gênero     | Mecânica                                                | Consequência                                                                    |
| ------------------- | ---------- | ------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Mistureba           | Descoberta | combine 2 elementos; 18 receitas em cadeia              | erro ou repetição gasta 2 de combustível; novo gasta 1                          |
| Senha do Inferno    | Raciocínio | 7 regras progressivas interdependentes                  | 3 tentativas; falha mostra a regra e custa 1                                    |
| Na Mosca            | Precisão   | 10 alvos móveis que encolhem e têm tempo                | clique fora ou fuga custa 1 de 3 vidas                                          |
| Torrar Tudo         | Simulação  | R$ 100, 8 rodadas, 3 ofertas por rodada                 | contas de luz (R$ 25) e água (R$ 35) no fim das rodadas 3 e 6; não pagar quebra |
| Mete Marcha         | Digitação  | 12 palavras em 35s com combo                            | erro tira 2s e zera o combo                                                     |
| Tá Ligado?          | Memória    | 8 níveis, sequência cresce de 3 até 10 luzes            | erro custa 1 de 3 vidas e repete o nível com nova ordem                         |
| Deu Ruim            | Tempo      | 4 receitas com passos embaralhados em 60s               | passo errado tira 3s e 1 de 3 vidas                                             |
| Tá Quente / Tá Frio | Dedução    | 3 rodadas (1–100, 1–200, 1–500), 6 palpites e 25s       | dica de calor; tempo ou palpites esgotados encerram a rodada                    |
| Bateria             | Ritmo      | 36 notas em ~21s com janelas de timing                  | nota perdida zera o combo; precisão entra no resultado                          |
| Pescaria            | Tensão     | 6 iscas; fisgar na janela de 900ms e recolher segurando | tensão 100 arrebenta a linha e perde o peixe                                    |
| Circuito            | Lógica     | grade 5×5 de tubos para girar e ligar a lâmpada em 75s  | tempo esgotado encerra; giros extras tiram pontos                               |
| Leilão              | Estratégia | 5 lotes com valor estimado oculto e 2 bots              | cobrir acima do valor dá prejuízo; carteira final é a pontuação                 |

Os 7 quizzes rasos anteriores (E Agora José?, Que Loucura!, Boa Sorte Aí, Boca Livre, Se Vira!,
Sem Caô e Vale a Pena?) foram removidos em vez de mantidos para encher lista.

## Faíscas

- `GET /experiences/rewards` devolve o valor real da recompensa calculado no backend pela cotação
  vigente (mesma regra dos jogos diários: R$ 0,50 de participação convertidos em faíscas).
- `POST /experiences/scores` valida jogo e faixa de pontuação, guarda o recorde e, para contas
  verificadas com mais de 7 dias, paga **uma vez por jogo ao dia** a recompensa de participação
  quando a pontuação atinge a meta daquele jogo (`experiencias:<jogo>:<dia>:<userId>` no ledger).
- O frontend só exibe o valor devolvido pelo backend e o status do pagamento (`GRANTED`,
  `ALREADY_CLAIMED`, `INELIGIBLE`, `BELOW_GOAL`); não calcula recompensa nem cria moeda paralela.

## Testes

- Regras puras em `src/lib/experiencias/regras.ts` com 10 testes (`regras.test.ts`), incluindo
  geração de circuitos sempre solucionáveis e resposta dos bots do leilão.
- UI em `experiencias-minigames.test.tsx`: lista os 12 jogos, abre e joga Mistureba, Torrar Tudo,
  Circuito e Leilão.
- Backend: `ExperienceScoreTests` cobre faixa de pontuação, ranking, idempotência diária da
  recompensa, conta nova inelegível e tabela de premiação.
- Smoke em Chromium real (Playwright) com as 12 telas iniciais e de jogo em 1280×900 e 390×844.
