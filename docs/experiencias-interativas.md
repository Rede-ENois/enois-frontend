# Experiências interativas — plano incremental da reconstrução

**Decisão do mantenedor (2026-12-31):** a entrega anterior de `/experiencias` (8 minigames
reconstruídos sobre o mesmo cartão/formulário) foi descartada. A nova sessão segue em etapas,
como o plano da rede distribuída: primeiro o corte, depois um contrato de faíscas confiável, depois
**um jogo piloto muito bem feito**, depois o segundo jogo. Referência de qualidade: os brinquedos
interativos do neal.fun — uma interação gostosa, resposta imediata, vontade de jogar de novo —, não
uma lista de formulários com cronômetro.

## O que deu errado na versão descartada (para não repetir)

- **Clonou nome, não mecânica:** todos os 8 jogos eram botão/input/texto com timer, sem o verbo
  central de cada brinquedo (mirar, arrastar, explorar, lembrar, digitar de verdade).
- **Zero game feel:** sem som, animação, partículas, transição, aleatoriedade ou feedback tátil.
- **Regras quebradas:** receitas inalcançáveis, vitória da Senha exibindo derrota, limpeza de
  timer quebrando a fuga do Na Mosca, soft-lock no Torrar, segredos fixos e exploits de clique.
- **Contrato defasado:** o backend tinha limites de pontuação de jogos antigos; jogar bem fazia o
  recorde ser rejeitado em silêncio (`.catch(() => undefined)`).
- **Sem consequência real:** “ganhar faíscas” não existia; recorde/ranking locais e frágeis.
- **Sem QA de jogo:** 1014 linhas num arquivo só, 3 testes de UI, documento admitia “Onda 7
  pendente de QA em navegador real e balanceamento”. Foi protótipo para produção.

## Princípios (valem para todo jogo desta reconstrução)

1. **Brinquedo antes de placar.** A pessoa entende em uma frase e joga sem ler manual.
2. **Um verbo central por jogo.** Se o jogo é só escolher opção e apertar “validar”, ele não entra.
3. **Resposta em menos de 100 ms.** Acerto/erro tem som, animação e mudança de estado imediata.
4. **Sessão curta e rejogável.** Partidas curtas, aleatoriedade ou variação real entre partidas.
5. **Mobile first.** Dá para jogar com uma mão a 390 px, sem scroll durante a partida, teclado nativo
   quando fizer sentido e sem timer começando antes de o input estar pronto.
6. **Feedback honesto.** Erro de rede/recompensa aparece na tela com tentativa; nunca é engolido.
7. **Faísca é contrato do servidor.** O cliente envia resultado; o servidor valida jogo, faixa de
   pontuação, duração e erros, paga um prêmio pequeno e devolve ao cofre o que foi perdido.
8. **Playwright é o portão.** Todo jogo tem motor puro testado em unidade + teste em Chrome real
   jogando (clique/toque/pad, pontuação sobe, fim, recompensa/perda e reinício) antes da `qa`.
9. **Um jogo de cada vez.** Nada de placeholder “em breve”, jogo pela metade ou telas iguais.
10. **View no design system.** Motor, view, sons e microcopy do jogo moram em
    `@rede-enois/design-system`; o app só orquestra dados, rotas, carteira e aparelho.

## Economia (revisada após o playtest do Na Mosca)

- **Prêmio diário pequeno e fixo:** **5 faíscas por jogo ao dia** (5000 mf; R$ 0,05 pela cotação
  inicial de 100 faíscas = R$ 1,00), pago uma vez por jogo/dia ao bater a meta, só para conta
  verificada e estabelecida. O prêmio anterior de R$ 0,50 (50 faíscas na cotação inicial) foi
  considerado alto demais para brincadeiras curtas e caiu 10×.
- **Perda volta para o cofre:** nos jogos com risco, cada erro devolve faíscas do saldo da pessoa
  para a tesouraria (`GAME_LOSS` + espelho no cofre), limitado ao saldo disponível (nunca fica
  negativo). No Eco são **2 faíscas por erro**, até 3 erros por partida (máximo 6 faíscas), com
  referência idempotente por rodada (`runId`) — retry da mesma rodada não cobra de novo. Quem não
  tem saldo não perde nada e continua podendo jogar.
- **Na Mosca não tem perda de faíscas:** o piloto continua só ganhando o prêmio diário de 5 faíscas.

## Arquitetura

- **Design system (`@rede-enois/design-system/domain`):** motores puros (`lib/games/na-mosca.ts`,
  `lib/games/eco.ts`), views `NaMosca`, `Eco`, `ExperienciasHub`, sons WebAudio sintetizados,
  mensagens (`messages.naMosca`, `messages.eco`, `messages.experienciasHub`) e CSS com tokens /
  `prefers-reduced-motion`.
- **Frontend:** hub `/experiencias` + rota filha `/experiencias/$jogo` (`na_mosca` e `eco`),
  container `useExperienciaSessao` (regras do servidor, recorde/som persistidos, envio idempotente
  com `runId`, `mistakes`, estados de recompensa e perda), `src/lib/api/experiencias.ts` e tipos
  em `src/types/experiencias/`.
- **Backend:** catálogo fechado `Experiencia` (`na_mosca`, `eco`), `GET /experiencias/regras`,
  `POST /experiencias/resultado`, recompensa via `CoinService.reward`, perda via
  `CoinService.loseToTreasury`; `V425` removeu a tabela antiga `experience_scores`.

## Etapas

| Etapa | Entrega | Critério de aceite | Estado |
| --- | --- | --- | --- |
| **A — Corte** | Remover os 8 minigames antigos (frontend), `ExperienceScoreController`/tests antigos e `experience_scores` (`V425`); item do Explorar atualizado. | Nada do código antigo fica; rota e `routeTree` coerentes; migration idempotente. | entregue |
| **B — Faíscas com contrato** | `Experiencia`, `GET /experiencias/regras`, `POST /experiencias/resultado`; prêmio diário pequeno e idempotente; perda por erro devolvida ao cofre com idempotência por rodada. | Testes de 401/400, faixa/duração/erros, pagamento único por jogo/dia, conta nova, perda com saldo e sem saldo, retry idempotente, lançamentos no ledger. | entregue — backend #1477 e #1478 |
| **C — Piloto Na Mosca** | Clicker infinito: sem cronômetro, 3 vidas (mosca que escapa ou vespa acertada custa vida), moscas mais rápidas/menores com o tempo, vespas a partir de 8 s, ouro 3×, combo, som, partículas, teclado e toque, tela final, recorde local e recompensa de 5 faíscas. | Motor puro + view em jsdom + Playwright real (desktop e 390 px) cobrindo vidas, pontuação, fim por fuga, recompensa, reload/recorde e reinício. | entregue — DS #572/#573, ajustes pós-playtest neste PR |
| **D — Hub e segundo brinquedo** | Hub `/experiencias` com cartões e rotas `/experiencias/na_mosca` e `/experiencias/eco`; **Eco** (Simon de 4 pads com som, sequência aleatória, níveis crescentes, 3 vidas, teclado 1–4 e perda de 2 faíscas por erro devolvidas ao cofre). | Dois jogos com verbos diferentes (mirar vs memorizar); Playwright real dos dois + hub; nenhum placeholder; perda exibida na tela final. | entregue — DS #573 + este PR |
| **E — Progressão e social** | Ranking server-side com tabela própria e ordenação estável; compartilhar resultado; sequência diária; validação mais forte no servidor para placar/erros; regras de abuso/limites. | Ranking confiável sem confiar em score do cliente; testes de concorrência; UI de top sem corrida com o envio. | próxima |
| **F — Biblioteca e polimento** | Até 4 jogos, cada um com identidade e interação próprias; extrair shell reutilizável (HUD, arena, fim, som) no DS; acessibilidade (teclado/reduzido movimento), tema claro/escuro, playtest humano. | Checklist de jogo abaixo cumprido; Playwright mobile+desktop+temas; playtest registrado no doc. | depois de E |

## Checklist de aceite de cada jogo (portão de diversão)

- [x] Explico o jogo em **uma frase** e a pessoa joga sem tutorial longo. *(Na Mosca e Eco)*
- [x] A interação principal responde em **<100 ms** com som + animação + estado. *(Na Mosca e Eco)*
- [x] Tem **variação real** (RNG/seed) e uma razão para jogar de novo. *(Na Mosca e Eco)*
- [x] Roda a **390 px** e no desktop, mouse/toque/teclado, sem scroll durante a partida. *(Na Mosca e Eco)*
- [x] Som pode ser mutado; movimento reduzido respeitado (`prefers-reduced-motion`). *(Na Mosca e Eco)*
- [x] Fim de partida mostra pontuação, recorde, estatísticas e **resultado da faísca** (ganhou,
      já resgatou hoje, abaixo da meta, conta inelegível, login ou erro com tentar de novo); no Eco
      mostra também quanto foi devolvido ao cofre. *(Na Mosca e Eco)*
- [x] Motor puro com testes de unidade dos casos-limite; Playwright real no Chrome. *(Na Mosca e Eco)*
- [x] Nenhum `catch` silencioso, nenhum texto “em breve”, nenhum jogo que seja formulário. *(Na Mosca e Eco)*

## Contrato de faíscas (etapas B/D)

- `GET /experiencias/regras` → `{ games: [{ id, goal, rewardMf, minDurationMs, maxScore, lossPerMistakeMf }] }`.
  - `na_mosca`: `goal 1000`, `rewardMf 5000`, `minDurationMs 3000`, `maxScore 50000`, `lossPerMistakeMf 0`.
  - `eco`: `goal 600`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`, `lossPerMistakeMf 2000`.
- `POST /experiencias/resultado` (sessão obrigatória) com
  `{ game, score, durationMs, mistakes?, runId? }` → `{ game, score, goal, rewardMf, status, lostMf }`.
  - `status`: `GRANTED`, `ALREADY_CLAIMED`, `INELIGIBLE`, `BELOW_GOAL`; `lostMf`: faíscas devolvidas ao
    cofre nesta rodada (0 quando não houve perda ou quando o saldo era zero).
  - Erros: `EXPERIENCIA_DESCONHECIDA`, `EXPERIENCIA_PONTUACAO_INVALIDA`,
    `EXPERIENCIA_DURACAO_INVALIDA`, `EXPERIENCIA_ERROS_INVALIDOS`, `EXPERIENCIA_RODADA_INVALIDA`
    (HTTP 400); sem sessão, 401.
- Recompensa diária: `CoinService.reward` com referência `experiencias:<jogo>:<dia>:<conta>`
  (fuso America/Sao_Paulo), valor `CoinService.FAIS(5)`; sem emissão fora do ledger idempotente.
- Perda: `CoinService.loseToTreasury` com referência `experiencias:<jogo>:perda:<conta>:<runId>`
  (débito `GAME_LOSS`, crédito espelho na tesouraria), limitado ao saldo; retry da mesma rodada
  devolve o mesmo `lostMf` sem debitar de novo.
- **Limitação conhecida:** placar, `mistakes` e `runId` ainda são calculados/enviados pelo cliente
  e apenas validados por faixa/limites no servidor (o mesmo modelo dos jogos diários atuais). A
  etapa E (ranking/social) exige validação mais forte no servidor antes de existir.

## Evidências de teste (etapas C/D)

- Design system: lint, typecheck, 3108 testes verdes (11 do motor Na Mosca, 7 do motor Eco, 4 da view
  Na Mosca, 2 da view Eco, 1 do hub, além do restante da suíte), `test:eslint-rules`, build e
  `test:dist`; faixas publicadas em `0.55.1` (RC `0.55.1-rc.1` consumida no frontend).
- Frontend: lint, typecheck, suíte completa e build; `npm run test:smoke:browser` no Chrome real com
  9 testes — 4 do smoke cooperativo, 2 do Na Mosca (partida completa até perder as 3 vidas, faísca,
  recorde persistido e reinício; mobile 390×844), 2 do Eco (completar nível, 3 erros, recompensa +
  perda devolvida ao cofre, reinício; mobile 390×844) e 1 do hub (cartões, recordes e navegação).

## Próximo passo (etapa E)

1. Ranking social por jogo com validação mais forte do servidor (replay/assinatura de rodada ou
   regras server-side) antes de confiar em placar público.
2. Compartilhar resultado e sequência diária.
3. Só depois pensar no terceiro jogo, mantendo o portão de diversão e o Playwright real.
