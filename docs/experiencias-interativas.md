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

- **Prêmio por partida:** **5 faíscas a cada partida** que bate a meta (5000 mf), uma vez por rodada
  (ref `experiencias:<jogo>:partida:<conta>:<runId>`), só para conta verificada e estabelecida; o
  teto antiabuso é o limite de 80 rodadas/24 h por pessoa/jogo. O prêmio anterior era por dia
  (5 faíscas/dia); o mantenedor pediu por partida já que as perdas também são por partida, e o
  valor antigo de 50 faíscas seguia alto demais.
- **Perda volta para o cofre:** nos jogos com risco, cada erro devolve faíscas do saldo da pessoa
  para a tesouraria (`GAME_LOSS` + espelho no cofre), limitado ao saldo disponível (nunca fica
  negativo). No Eco são **2 faíscas por erro**, até 3 erros por partida (máximo 6 faíscas), com
  referência idempotente por rodada (`runId`) — retry da mesma rodada não cobra de novo. Quem não
  tem saldo não perde nada e continua podendo jogar.
- **Empilha:** cada bloco que cai fora da torre custa **1 faísca** do saldo (até 3 quedas, máximo 3 faíscas), devolvida ao cofre; o prêmio é 5 faíscas por partida ao bater 800 pontos.
- **Ritmo:** cada nota perdida ou aperto vazio custa **1 faísca** do saldo (até 3 erros, máximo 3 faíscas), devolvida ao cofre; o prêmio é 5 faíscas por partida ao bater 800 pontos.
- **Na Mosca não tem perda de faíscas:** o piloto continua só ganhando 5 faíscas por partida vencedora.

## Arquitetura

- **Design system (`@rede-enois/design-system/domain`):** motores puros (`lib/games/na-mosca.ts`,
  `lib/games/eco.ts`, `lib/games/empilha.ts`, `lib/games/ritmo.ts`), views `NaMosca`, `Eco`,
  `Empilha`, `Ritmo`,
  `ExperienciasHub` e `ExperienciasRanking`, som
  WebAudio sintetizado, compartilhar resultado (Web Share/clipboard), mensagens
  (`messages.naMosca`, `messages.eco`, `messages.empilha`, `messages.ritmo`, `messages.experienciasHub`,
  `messages.experienciasRanking`)
  e CSS com tokens / `prefers-reduced-motion`.
- **Frontend:** hub `/experiencias` + rota filha `/experiencias/$jogo` (`na_mosca`, `eco`, `empilha` e `ritmo`),
  container `useExperienciaSessao` (regras do servidor, recorde/som persistidos, abertura de rodada
  antes de iniciar, envio idempotente, ranking público, estados de recompensa e perda),
  `src/lib/api/experiencias.ts` e tipos em `src/types/experiencias/`.
- **Backend:** catálogo fechado `Experiencia` (`na_mosca`, `eco`, `empilha`, `ritmo`), `GET /experiencias/regras`,
  `POST /experiencias/rodada`, `POST /experiencias/resultado`, `GET /experiencias/ranking`,
  recompensa via `CoinService.reward`, perda via `CoinService.loseToTreasury`; `V425` removeu a
  tabela antiga `experience_scores` e `V426` criou `experiencia_runs` e `experiencia_scores` para
  rodadas validadas e ranking.

## Etapas

| Etapa | Entrega | Critério de aceite | Estado |
| --- | --- | --- | --- |
| **A — Corte** | Remover os 8 minigames antigos (frontend), `ExperienceScoreController`/tests antigos e `experience_scores` (`V425`); item do Explorar atualizado. | Nada do código antigo fica; rota e `routeTree` coerentes; migration idempotente. | entregue |
| **B — Faíscas com contrato** | `Experiencia`, `GET /experiencias/regras`, `POST /experiencias/resultado`; prêmio diário pequeno e idempotente; perda por erro devolvida ao cofre com idempotência por rodada. | Testes de 401/400, faixa/duração/erros, pagamento único por jogo/dia, conta nova, perda com saldo e sem saldo, retry idempotente, lançamentos no ledger. | entregue — backend #1477 e #1478 |
| **C — Piloto Na Mosca** | Clicker **infinito de verdade**: sem cronômetro, sem vidas e sem fim automático — só termina quando a pessoa aperta **Encerrar** (que envia o resultado). Moscas bem mais rápidas (0,24 → ~0,79 da arena por segundo, com a dificuldade subindo em ~35 s), menores e com menos tempo; vespas a partir de 8 s (até ~26%), ouro 3×, combo, som, partículas, teclado/toque, recorde local e recompensa de 5 faíscas. | Motor puro + view em jsdom + Playwright real (desktop e 390 px): partida não acaba ao deixar escapar, encerrar manual, pontuação, recompensa, reload/recorde, compartilhar e reinício. | entregue — DS #572/#573/#574, ajustes pós-playtest |
| **D — Hub e segundo brinquedo** | Hub `/experiencias` com cartões e rotas `/experiencias/na_mosca` e `/experiencias/eco`; **Eco** (Simon de 4 pads com som, sequência aleatória, níveis crescentes, 3 vidas, teclado 1–4 e perda de 2 faíscas por erro devolvidas ao cofre). | Dois jogos com verbos diferentes (mirar vs memorizar); Playwright real dos dois + hub; nenhum placeholder; perda exibida na tela final. | entregue — DS #573 + este PR |
| **E — Progressão e social** | Rodada emitida pelo servidor (`POST /rodada`), validação de duração contra o relógio do servidor, checagem de plausibilidade de placar/erros, limite de rodadas (80/24 h), ranking por jogo com ordenação estável (`best_score desc, achieved_at asc, user_id asc`) e painel de ranking; compartilhar resultado nos dois jogos. **Sequência diária (streak) ainda não entrou.** | Testes de rodada feliz/inválida/idempotente/409, ranking com empate/ordem, validação de duração e placar, UI de ranking e Playwright real. | entregue em parte — backend #1480, DS #574 e este PR; streak fica para a próxima |
| **F — Biblioteca e polimento** | Chegar a ~15 jogos de qualidade com verbos próprios, cada novo com ganho e perda de faíscas, placar/ranking e Playwright real (automação a cada 20 min adiciona jogos/etapas incrementalmente); extrair shell reutilizável (HUD, arena, fim, som) no DS; acessibilidade, temas e playtest. | Checklist de jogo abaixo cumprido para cada jogo; Playwright mobile+desktop; nenhum jogo de formulário; economia íntegra. | em andamento — 4 jogos no ar (Na Mosca, Eco, Empilha, Ritmo); automação ativa |

## Checklist de aceite de cada jogo (portão de diversão)

- [x] Explico o jogo em **uma frase** e a pessoa joga sem tutorial longo. *(Na Mosca, Eco e Empilha)*
- [x] A interação principal responde em **<100 ms** com som + animação + estado. *(Na Mosca, Eco e Empilha)*
- [x] Tem **variação real** (RNG/seed) e uma razão para jogar de novo. *(Na Mosca, Eco e Empilha)*
- [x] Roda a **390 px** e no desktop, mouse/toque/teclado, sem scroll durante a partida. *(Na Mosca, Eco e Empilha)*
- [x] Som pode ser mutado; movimento reduzido respeitado (`prefers-reduced-motion`). *(Na Mosca, Eco e Empilha)*
- [x] Fim de partida mostra pontuação, recorde, estatísticas e **resultado da faísca** (ganhou,
      já resgatou hoje, abaixo da meta, conta inelegível, login ou erro com tentar de novo); no Eco
      mostra também quanto foi devolvido ao cofre. *(Na Mosca, Eco e Empilha)*
- [x] Motor puro com testes de unidade dos casos-limite; Playwright real no Chrome. *(Na Mosca, Eco e Empilha)*
- [x] Nenhum `catch` silencioso, nenhum texto “em breve”, nenhum jogo que seja formulário. *(Na Mosca, Eco e Empilha)*

## Contrato de faíscas (etapas B/D/E)

- `GET /experiencias/regras` → `{ games: [{ id, goal, rewardMf, minDurationMs, maxScore, lossPerMistakeMf }] }`.
  - `na_mosca`: `goal 1000`, `rewardMf 5000`, `minDurationMs 3000`, `maxScore 50000`, `lossPerMistakeMf 0`.
  - `eco`: `goal 600`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`, `lossPerMistakeMf 2000`.
  - `empilha`: `goal 800`, `rewardMf 5000`, `minDurationMs 1000`, `maxScore 20000`, `lossPerMistakeMf 1000`.
  - `ritmo`: `goal 800`, `rewardMf 5000`, `minDurationMs 3000`, `maxScore 10000`, `lossPerMistakeMf 1000`.
- `POST /experiencias/rodada` (sessão obrigatória) com `{ game }` → `{ runId, game, seed, startedAt }`;
  limite de 80 rodadas/24 h por pessoa/jogo (429 `EXPERIENCIA_LIMITE_RODADAS`).
- `POST /experiencias/resultado` (sessão obrigatória) com
  `{ game, score, durationMs, mistakes?, runId }` → `{ game, score, goal, rewardMf, status, lostMf, bestScore, rank }`.
  - `runId` precisa ser uma rodada aberta da mesma pessoa/jogo; a duração é conferida contra o
    relógio do servidor (tolerância de 10 s; rodada expira em `maxDuration + 60 s`); placar passa
    por plausibilidade (Na Mosca: `500 + 1.200 pts/s` efetivos; Eco: só placares triangulares
    válidos e tempo mínimo para reproduzir os níveis completados; Empilha e Ritmo: `500 + 600 pts/s`). A rodada vira `SUBMITTED` na
    mesma operação; retry com o mesmo payload devolve o resultado gravado sem pagar/debitar de novo
    e payload divergente na mesma rodada dá 409 `EXPERIENCIA_RODADA_JA_USADA`.
  - `GET /experiencias/ranking?game=...` (público) → `{ game, entries: [{ position, username, name, score }] }`
    com até 20 posições; empate desempata por `achieved_at` e `user_id`.
  - `status`: `GRANTED`, `ALREADY_CLAIMED`, `INELIGIBLE`, `BELOW_GOAL`; `lostMf`: faíscas devolvidas ao
    cofre nesta rodada (0 quando não houve perda ou quando o saldo era zero).
  - Erros: `EXPERIENCIA_DESCONHECIDA`, `EXPERIENCIA_PONTUACAO_INVALIDA`,
    `EXPERIENCIA_DURACAO_INVALIDA`, `EXPERIENCIA_ERROS_INVALIDOS`, `EXPERIENCIA_RODADA_INVALIDA`
    (HTTP 400); sem sessão, 401.
- Recompensa por partida: `CoinService.reward` com referência
  `experiencias:<jogo>:partida:<conta>:<runId>`, valor `CoinService.FAIS(5)`, idempotente por
  rodada; o teto de 80 rodadas/24 h por pessoa/jogo limita abuso; sem emissão fora do ledger.
- Perda: `CoinService.loseToTreasury` com referência `experiencias:<jogo>:perda:<conta>:<runId>`
  (débito `GAME_LOSS`, crédito espelho na tesouraria), limitado ao saldo; retry da mesma rodada
  devolve o mesmo `lostMf` sem debitar de novo.
- **Limitação conhecida:** a validação é de plausibilidade (rodada + tempo + ritmo/forma do
  placar + erros limitados), não replay completo de cliques/pads; para um ranking competitivo de
  verdade ainda vale endurecer com replay determinístico. Sequência diária (streak) e regras de
  abuso mais finas ficam para o próximo passo.

## Evidências de teste (etapas C/D/E)

- Design system: lint, typecheck, `test:eslint-rules`, build, `test:dist` verdes; 12 testes do motor
  Na Mosca, 7 do Eco, 9 do Empilha, 7 do Ritmo, 4 da view Na Mosca, 3 da Eco, 2 da view Empilha,
  2 da view Ritmo, 1 do hub e 2 do ranking; pacote `0.55.5` publicado (RC consumida no frontend).
- Backend: `ExperienciasTests` com 11 testes verdes (regras, rodada, validações/401/400, resultado
  feliz com rank/bestScore, retry idempotente e 409, ranking com troca de liderança, duração/placar
  implausíveis, prêmio único por jogo/dia, perda do Eco com saldo/retry/piso zero) e
  `FlywayMigrationConfigTests` (V426) verde; PR #1480 mergeado e #1481 sobe a duração máxima do
  Na Mosca para 24 h.
- Frontend: lint, typecheck, suíte completa e build; `npm run test:smoke:browser` no Chrome real com
  13 testes — 4 cooperativos, 2 do Na Mosca (não encerra sozinho, encerrar manual, faísca, recorde
  persistido, compartilhar e reiniciar; mobile 390×844), 2 do Eco (completar nível, 3 erros,
  recompensa + perda ao cofre, reinício; mobile), 2 do Empilha (colocar bloco, 3 quedas,
  recompensa + 3 faíscas devolvidas ao cofre, reinício; mobile 390×844), 2 do Ritmo (acertar nota,
  3 erros, recompensa + 3 faíscas devolvidas ao cofre, reinício; mobile 390×844) e 1 do hub (cartões,
  recordes e navegação); o painel de ranking é coberto no mock dos jogos.

## Próximo passo

1. Sequência diária (streak por pessoa/dia) e regras de abuso mais finas.
2. Endurecer a validação do ranking com replay determinístico (seed do servidor já emitido na
   rodada) se o ranking virar competitivo.
3. Terceiro jogo só depois de playtest do Eco e do Na Mosca infinito, mantendo o portão de
   diversão e o Playwright real.
