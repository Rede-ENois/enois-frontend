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
- **Anzol:** cada erro (fisgar vazio, pegar o lixo ou deixar o peixe escapar) custa **1 faísca** do saldo (até 3 erros, máximo 3 faíscas), devolvida ao cofre; o prêmio é 5 faíscas por partida ao bater 800 pontos. Lixo que passa direto não custa erro.
- **Desvia:** a nave desvia dos meteoros com mouse/dedo/setas; estrelas valem 60, rasante 25 e distância 16 pts/s ao longo de uma rota de 45 s. Cada batida em meteoro custa **1 faísca** do saldo (até 3 batidas, máximo 3 faíscas), devolvida ao cofre; o prêmio é 5 faíscas por partida ao bater 800 pontos. Ao completar a rota o jogo encerra sem penalidade extra.
- **Pares:** memória visual em tabuleiro 4×4 com 16 cartas (8 pares de ícones). Ao iniciar, há **5 segundos de prévia** com todas as cartas abertas e contagem regressiva (cliques bloqueados até virar — ajuste após feedback do mantenedor em 2026-01-01, já que sem prévia era quase impossível zerar); cada par errado fica visível por 1 s. Cada par vale 100 pontos + 20 por combo em sequência e completar os 8 pares dá +200 (máximo 1560). Cada par errado custa 1 vida e **1 faísca** do saldo (até 3 erros, máximo 3 faíscas), devolvida ao cofre; o prêmio é 5 faíscas por partida ao bater 600 pontos.
- **Na Mosca não tem perda de faíscas:** o piloto continua só ganhando 5 faíscas por partida vencedora.

## Arquitetura

- **Design system (`@rede-enois/design-system/domain`):** motores puros (`lib/games/na-mosca.ts`,
  `lib/games/eco.ts`, `lib/games/empilha.ts`, `lib/games/ritmo.ts`, `lib/games/anzol.ts`,
  `lib/games/desvia.ts`, `lib/games/pares.ts`), views
  `NaMosca`, `Eco`, `Empilha`, `Ritmo`, `Anzol`, `Desvia`, `Pares`,
  `ExperienciasHub`, `ExperienciasRanking` e `ExperienciasPerfil`, som
  WebAudio sintetizado, compartilhar resultado (Web Share/clipboard), mensagens
  (`messages.naMosca`, `messages.eco`, `messages.empilha`, `messages.ritmo`, `messages.anzol`, `messages.desvia`, `messages.pares`,
  `messages.experienciasHub`, `messages.experienciasRanking`, `messages.experienciasPerfil`)
  e CSS com tokens / `prefers-reduced-motion`.
- **Frontend:** hub `/experiencias` + rota filha `/experiencias/$jogo` (`na_mosca`, `eco`, `empilha`, `ritmo`, `anzol`, `desvia` e `pares`),
  container `useExperienciaSessao` (regras do servidor, recorde/som persistidos, abertura de rodada
  antes de iniciar, envio idempotente, ranking público, perfil/sequência diária, estados de
  recompensa e perda), `src/lib/api/experiencias.ts` e tipos em `src/types/experiencias/`.
- **Backend:** catálogo fechado `Experiencia` (`na_mosca`, `eco`, `empilha`, `ritmo`, `anzol`, `desvia`, `pares`),
  `GET /experiencias/regras`, `POST /experiencias/rodada`, `POST /experiencias/resultado`,
  `GET /experiencias/ranking`, `GET /experiencias/perfil`,
  recompensa via `CoinService.reward`, perda via `CoinService.loseToTreasury`; `V425` removeu a
  tabela antiga `experience_scores` e `V426` criou `experiencia_runs` e `experiencia_scores` para
  rodadas validadas e ranking.

## Etapas

| Etapa                           | Entrega                                                                                                                                                                                                                                                                                                                                                                                                                                        | Critério de aceite                                                                                                                                                                     | Estado                                                                                           |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **A — Corte**                   | Remover os 8 minigames antigos (frontend), `ExperienceScoreController`/tests antigos e `experience_scores` (`V425`); item do Explorar atualizado.                                                                                                                                                                                                                                                                                              | Nada do código antigo fica; rota e `routeTree` coerentes; migration idempotente.                                                                                                       | entregue                                                                                         |
| **B — Faíscas com contrato**    | `Experiencia`, `GET /experiencias/regras`, `POST /experiencias/resultado`; prêmio diário pequeno e idempotente; perda por erro devolvida ao cofre com idempotência por rodada.                                                                                                                                                                                                                                                                 | Testes de 401/400, faixa/duração/erros, pagamento único por jogo/dia, conta nova, perda com saldo e sem saldo, retry idempotente, lançamentos no ledger.                               | entregue — backend #1477 e #1478                                                                 |
| **C — Piloto Na Mosca**         | Clicker **infinito de verdade**: sem cronômetro, sem vidas e sem fim automático — só termina quando a pessoa aperta **Encerrar** (que envia o resultado). Moscas bem mais rápidas (0,24 → ~0,79 da arena por segundo, com a dificuldade subindo em ~35 s), menores e com menos tempo; vespas a partir de 8 s (até ~26%), ouro 3×, combo, som, partículas, teclado/toque, recorde local e recompensa de 5 faíscas.                              | Motor puro + view em jsdom + Playwright real (desktop e 390 px): partida não acaba ao deixar escapar, encerrar manual, pontuação, recompensa, reload/recorde, compartilhar e reinício. | entregue — DS #572/#573/#574, ajustes pós-playtest                                               |
| **D — Hub e segundo brinquedo** | Hub `/experiencias` com cartões e rotas `/experiencias/na_mosca` e `/experiencias/eco`; **Eco** (Simon de 4 pads com som, sequência aleatória, níveis crescentes, 3 vidas, teclado 1–4 e perda de 2 faíscas por erro devolvidas ao cofre).                                                                                                                                                                                                     | Dois jogos com verbos diferentes (mirar vs memorizar); Playwright real dos dois + hub; nenhum placeholder; perda exibida na tela final.                                                | entregue — DS #573 + este PR                                                                     |
| **E — Progressão e social**     | Rodada emitida pelo servidor (`POST /rodada`), validação de duração contra o relógio do servidor, checagem de plausibilidade de placar/erros, limite de rodadas (80/24 h), ranking por jogo com ordenação estável (`best_score desc, achieved_at asc, user_id asc`) e painel de ranking; compartilhar resultado nos jogos; sequência diária (`GET /experiencias/perfil`, backend #1483) e painel `ExperienciasPerfil` consumido pelo frontend. | Testes de rodada feliz/inválida/idempotente/409, ranking com empate/ordem, validação de duração e placar, perfil/streak, UI de ranking/perfil e Playwright real.                       | entregue — backend #1480/#1483, DS #574/#578 e frontend do Anzol                                 |
| **F — Biblioteca e polimento**  | Chegar a ~15 jogos de qualidade com verbos próprios, cada novo com ganho e perda de faíscas, placar/ranking e Playwright real (automação a cada 20 min adiciona jogos/etapas incrementalmente); extrair shell reutilizável (HUD, arena, fim, som) no DS; acessibilidade, temas e playtest.                                                                                                                                                     | Checklist de jogo abaixo cumprido para cada jogo; Playwright mobile+desktop; nenhum jogo de formulário; economia íntegra.                                                              | em andamento — 7 jogos no ar (Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia, Pares); faltam ~8; automação ativa |

### Catálogo atual (2027-01-01)

| Jogo         | Verbo central                                            | Como ganha 5 faíscas                                        | Como perde faíscas (até 3 erros)                                      | Limites do contrato                       | Status |
| ------------ | -------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------- | ------ |
| **Na Mosca** | mirar/patar moscas em arena infinita                     | bater 1000 pontos e encerrar no botão                       | não perde faíscas                                                     | max 50000, mín 3 s, máx 24 h, erros 0     | no ar  |
| **Eco**      | memorizar e repetir sequência de 4 pads                  | bater 600 pontos (placar triangular válido)                 | 2 faíscas por erro (máx 6)                                            | max 10000, mín 2 s, máx 10 min, erros ≤ 3 | no ar  |
| **Empilha**  | soltar bloco deslizante na hora certa                    | bater 800 pontos                                            | 1 faísca por bloco perdido (máx 3)                                    | max 20000, mín 1 s, máx 30 min, erros ≤ 3 | no ar  |
| **Ritmo**    | acertar notas na batida em 4 faixas                      | bater 800 pontos                                            | 1 faísca por nota perdida/aperto vazio (máx 3)                        | max 10000, mín 3 s, máx 60 s, erros ≤ 3   | no ar  |
| **Anzol**    | fisgar peixes quando cruzam o anzol (e não pegar o lixo) | bater 800 pontos (comum, espada, dourado; combo e perfeito) | 1 faísca por fisgar vazio, pegar lixo ou deixar peixe escapar (máx 3) | max 10000, mín 2 s, máx 30 min, erros ≤ 3 | no ar  |
| **Desvia**   | mover a nave para desviar de meteoros e pegar estrelas | bater 800 pontos (estrela 60, rasante 25, distância 16/s, rota 45 s) | 1 faísca por batida em meteoro (máx 3) | max 10000, mín 2 s, máx 2 min, erros ≤ 3 | no ar  |
| **Pares**    | memorizar na prévia de 5 s e virar cartas para achar os 8 pares (4×4) | bater 600 pontos (par 100 + 20×combo, +200 ao completar; máximo 1560) | 1 faísca por par errado (máx 3; erro visível 1 s) | max 5000, mín 1 s, máx 10 min, erros ≤ 3 | no ar  |

## Checklist de aceite de cada jogo (portão de diversão)

- [x] Explico o jogo em **uma frase** e a pessoa joga sem tutorial longo. _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia e Pares)_
- [x] A interação principal responde em **<100 ms** com som + animação + estado. _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia e Pares)_
- [x] Tem **variação real** (RNG/seed) e uma razão para jogar de novo. _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia e Pares)_
- [x] Roda a **390 px** e no desktop, mouse/toque/teclado, sem scroll durante a partida. _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia e Pares)_
- [x] Som pode ser mutado; movimento reduzido respeitado (`prefers-reduced-motion`). _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia e Pares)_
- [x] Fim de partida mostra pontuação, recorde, estatísticas e **resultado da faísca** (ganhou,
      já resgatou hoje, abaixo da meta, conta inelegível, login ou erro com tentar de novo); no Eco
      mostra também quanto foi devolvido ao cofre. _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia e Pares)_
- [x] Motor puro com testes de unidade dos casos-limite; Playwright real no Chrome. _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia e Pares)_
- [x] Nenhum `catch` silencioso, nenhum texto “em breve”, nenhum jogo que seja formulário. _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia e Pares)_

## Contrato de faíscas (etapas B/D/E)

- `GET /experiencias/regras` → `{ games: [{ id, goal, rewardMf, minDurationMs, maxScore, lossPerMistakeMf }] }`.
  - `na_mosca`: `goal 1000`, `rewardMf 5000`, `minDurationMs 3000`, `maxScore 50000`, `lossPerMistakeMf 0`.
  - `eco`: `goal 600`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`, `lossPerMistakeMf 2000`.
  - `empilha`: `goal 800`, `rewardMf 5000`, `minDurationMs 1000`, `maxScore 20000`, `lossPerMistakeMf 1000`.
  - `ritmo`: `goal 800`, `rewardMf 5000`, `minDurationMs 3000`, `maxScore 10000`, `lossPerMistakeMf 1000`.
  - `anzol`: `goal 800`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`, `lossPerMistakeMf 1000`.
  - `desvia`: `goal 800`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`, `lossPerMistakeMf 1000`.
  - `pares`: `goal 600`, `rewardMf 5000`, `minDurationMs 1000`, `maxScore 5000`, `lossPerMistakeMf 1000`.
- `POST /experiencias/rodada` (sessão obrigatória) com `{ game }` → `{ runId, game, seed, startedAt }`;
  limite de 80 rodadas/24 h por pessoa/jogo (429 `EXPERIENCIA_LIMITE_RODADAS`).
- `POST /experiencias/resultado` (sessão obrigatória) com
  `{ game, score, durationMs, mistakes?, runId }` → `{ game, score, goal, rewardMf, status, lostMf, bestScore, rank }`.
  - `runId` precisa ser uma rodada aberta da mesma pessoa/jogo; a duração é conferida contra o
    relógio do servidor (tolerância de 10 s; rodada expira em `maxDuration + 60 s`); placar passa
    por plausibilidade (Na Mosca: `500 + 1.200 pts/s` efetivos; Eco: só placares triangulares
    válidos e tempo mínimo para reproduzir os níveis completados; Empilha, Ritmo e Anzol: `500 + 600 pts/s`, taxa que cobre o teto realista do Anzol: peixe dourado perfeito com combo vale até ~400 pontos a cada ~0,9 s; Desvia: `500 + 180 pts/s`, acima do teto teórico do motor, que soma 16 pts/s de distância + 60 por estrela a cada ≥1,7 s + 25 por rasante a cada ≥0,42 s, tudo abaixo de ~140 pts/s; Pares: `300 + 400 pts/s` efetivos, folga suficiente para o máximo de 1560 em uma partida completa e impede salto instantâneo no ranking). A rodada vira `SUBMITTED` na
    mesma operação; retry com o mesmo payload devolve o resultado gravado sem pagar/debitar de novo
    e payload divergente na mesma rodada dá 409 `EXPERIENCIA_RODADA_JA_USADA`.
  - No Anzol o motor limita `mistakes` a 3 (fisgar vazio, pegar lixo ou deixar o peixe escapar;
    lixo que passa direto não conta), e o backend devolve 1 faísca por erro ao cofre com a mesma
    idempotência por `runId`. No Desvia o motor limita `mistakes` a 3 (batida em meteoro; a
    invulnerabilidade de 1,1 s após cada batida evita contar dois meteoros no mesmo choque) e o
    backend devolve 1 faísca por batida ao cofre com idempotência por `runId`. No Pares o motor
    limita `mistakes` a 3 (par errado; as cartas ficam visíveis por 750 ms e o relógio do HUD
    avança a cada 250 ms) e o backend devolve 1 faísca por par errado ao cofre com idempotência
    por `runId`.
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
  verdade ainda vale endurecer com replay determinístico. Regras de abuso mais finas ficam para o
  próximo passo; a sequência diária já é calculada em `GET /experiencias/perfil` e exibida no
  painel `ExperienciasPerfil`.

## Evidências de teste (etapas C/D/E/F — Pares)

- Design system: lint, typecheck, suíte completa, `test:eslint-rules`, build e `test:dist` verdes;
  motores: 12 Na Mosca, 7 Eco, 9 Empilha, 7 Ritmo, 8 Anzol, 10 Desvia e **7 Pares**; views: 4 Na
  Mosca, 3 Eco, 2 Empilha, 2 Ritmo, 2 Anzol, 2 Desvia, **3 Pares**, 2 ExperienciasPerfil, 1 hub e
  2 ranking; pacote **0.56.0** publicado (PR #582 mergeado na `main`, após o Pares 0.55.9 do PR #581)
  — inclui os instrumentos MIDI-like do Ritmo (0.55.7). O Pares usa 8 ícones lucide + nomes em
  português (sem emojis), cartas coloridas, animação própria `pares-float`, som WebAudio
  sintetizado, relógio atualizado, **prévia de 5 s** e erro visível por 1 s.
- Backend: `ExperienciasTests` com **17 testes verdes** (regras com Pares, rodada, validações/401/400,
  resultado feliz com rank/bestScore, retry idempotente e 409, ranking com troca de liderança,
  duração/placar implausíveis, prêmio por partida, perda do Eco/Anzol/Desvia/Pares com saldo/retry/piso
  zero, perfil/streak, plausibilidade específica do Pares) e `FlywayMigrationConfigTests` (V426/V427)
  verdes; PR #1492 mergeado na `qa` (Pares no contrato: meta 600, prêmio 5, perda 1 por par errado,
  teto 5000, duração 1 s–10 min, plausibilidade `300 + 400 pts/s`).
- Frontend: lint, typecheck, suíte completa, build e `test:eslint-rules` verdes; **Playwright real no
  Chrome com 19 testes verdes** — 4 cooperativos, 2 do Na Mosca, 2 do Eco, 2 do Empilha, 2 do Ritmo,
  2 do Anzol, 2 do Desvia, **2 do Pares** (desktop: prévia de 5 s + 2 pares com combo + 3 erros +
  recompensa/perda + compartilhar + reinício; mobile 390×844: prévia + completa os 8 pares, 1560
  pontos, ganha 5 faíscas) e 1 do
  hub (cartões com os sete jogos, recordes e navegação). Mocks cobrem `/regras`, `/rodada`,
  `/resultado`, `/ranking` e `/perfil`; painel `ExperienciasPerfil` coberto no Playwright e nos
  testes de API/estado (incluindo o Pares em `experiencias.store.test.ts` e `experiencias.api`).

## Próximo passo

1. **Gatos (8º jogo, ideia do mantenedor):** peças tetrominó caindo em que cada peça é um gato com
   cor, olhos, formato e personalidade próprios — 7 gatos (um por formato), **10 falas por gato**
   em balão na hora que encaixa. O gato preto **Zeca** tem olhos amarelos e fala "Quero cigarro",
   "Cadê meu Chevette?" e "Bora pro Paraguay" (lore de fumante/motorista de Chevette). Linhas e
   combo dão pontos; 3 fugas do topo custam 1 faísca cada (e limpam a torre; a 3ª encerra); meta
   600, prêmio 5 faíscas por partida, teto 10000, duração 3 s–5 min, plausibilidade
   `500 + 250 pts/s`. O backend já foi iniciado localmente no worktree `enois-backend-gatos`
   (enum `GATOS` + plausibilidade + teste local verde, ainda sem commit/PR); retomar por ele assim
   que o ajuste do Pares estiver mergeado, depois DS e frontend + Playwright desktop/mobile. Hoje
   são 7 de ~15 jogos no ar.
2. Playtest do Pares com a prévia de 5 s (meta 600, combo, erro visível por 1 s), do Desvia
   (janela de rasante de 0,20, meta 800 em 45 s, rampa de velocidade/intervalo e punição de batida)
   e dos demais jogos com risco; ajustar só com evidência.
3. Endurecer a validação do ranking com replay determinístico (a seed já vem da rodada) se o
   ranking virar competitivo, e regras de abuso mais finas para além do teto de 80 rodadas/24 h.
