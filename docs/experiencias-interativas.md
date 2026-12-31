# Experiências interativas — plano incremental da reconstrução

**Decisão do mantenedor (2026-12-31):** a entrega anterior de `/experiencias` (8 minigames
reconstruídos sobre o mesmo cartão/formulário) foi descartada. A nova sessão segue em etapas,
como o plano da rede distribuída: primeiro o corte, depois um contrato de faíscas confiável, depois
**um jogo piloto muito bem feito**, e só então o segundo jogo. Referência de qualidade: os
brinquedos interativos do neal.fun — uma interação gostosa, resposta imediata, vontade de jogar de
novo —, não uma lista de formulários com cronômetro.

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
4. **Sessão curta e rejogável.** 15–40 s por rodada, aleatoriedade ou variação real entre partidas.
5. **Mobile first.** Dá para jogar com uma mão a 390 px, sem scroll durante a partida, teclado nativo
   quando fizer sentido e sem timer começando antes de o input estar pronto.
6. **Feedback honesto.** Erro de rede/recompensa aparece na tela com tentativa; nunca é engolido.
7. **Faísca é contrato do servidor.** O cliente envia resultado; o servidor valida jogo, faixa de
   pontuação e duração, e paga uma vez por jogo/dia pelo ledger existente (mesma economia dos jogos
   diários: R$ 0,50 de participação pela cotação vigente, conta verificada e estabelecida).
8. **Playwright é o portão.** Todo jogo tem motor puro testado em unidade + teste em Chrome real
   jogando (clique/toque no alvo, pontuação sobe, fim, recompensa e reinício) antes de entrar na `qa`.
9. **Um jogo de cada vez.** Nada de placeholder “em breve”, jogo pela metade ou 8 telas iguais.
10. **View no design system.** Motor, view, sons e microcopy do jogo moram em
    `@rede-enois/design-system`; o app só orquestra dados, rota, carteira e aparelho (sem markup
    solto no frontend).

## Arquitetura da entrega

- **Design system (`@rede-enois/design-system/domain`):** motor puro (`lib/games/na-mosca.ts`,
  sem DOM/timers/relógio global), view `NaMosca`, sprite SVG, som WebAudio sintetizado, mensagens
  (`messages.naMosca`) e CSS com tokens/reduced motion.
- **Frontend:** rota `/experiencias` (pública) + container `experiencias-page.tsx` (regras do
  servidor, recorde/som persistidos no aparelho, envio do resultado e estados de recompensa),
  `src/lib/api/experiencias.ts`, `src/stores/experiencias.store.ts`, tipos em `src/types/`.
- **Backend:** catálogo fechado `Experiencia`, `ExperienciasController` (`GET /experiencias/regras`,
  `POST /experiencias/resultado`), recompensa via `CoinService.reward`. A tabela antiga
  `experience_scores` foi removida na `V425` (idempotente).

## Etapas

| Etapa | Entrega | Critério de aceite | Estado |
| --- | --- | --- | --- |
| **A — Corte** | Remover os 8 minigames antigos, tipos, motor, testes, store e docs antigos; backend remove `ExperienceScoreController`/`ExperienceScoreTests` e `V425` apaga `experience_scores`; item do Explorar atualizado para o hub novo. | Nada do código antigo fica; rota e `routeTree` coerentes; migration idempotente; build/testes verdes. | entregue |
| **B — Faíscas com contrato** | Backend `Experiencia` (catálogo fechado com `na_mosca`), `GET /experiencias/regras`, `POST /experiencias/resultado`; validação de jogo, pontuação (`0..20000`), duração (`15000..60000 ms`); recompensa diária idempotente no ledger `experiencias:<jogo>:<dia>:<conta>`. | Testes cobrindo 401/400, faixa, duração, pagamento único/dia, conta nova, abaixo da meta; migration validada. | entregue — backend PR #1477 |
| **C — Piloto Na Mosca** | Primeiro brinquedo de verdade: moscas aleatórias que voam e quicam na arena, mosca de ouro (3×), vespa (−100 e zera combo), fuga zera combo, 20 s, combo, precisão, som WebAudio, partículas, HUD, mira por ponteiro/toque e por setas+espaço, tela de fim, recorde local e resgate da faísca diária com estados explícitos. Motor/view/mensagens no DS; container fino na rota. | Motor puro testado (spawn, movimento, hit, miss, fuga, ouro, vespa, teto, fim, determinismo); view testada em jsdom; Playwright real em Chrome joga, pontua, termina, resgata, recarrega e reinicia; 390 px sem overflow; lint/typecheck/build/suíte verdes. | entregue — DS PR #572 (0.55.0) + este PR |
| **D — Hub e segundo brinquedo** | Hub `/experiencias` com escolha de brincadeiras; segundo jogo com mecânica própria (Simon de pads com som e sequência aleatória OU crafting visual, escolhido após protótipo/playtest). | Dois jogos com verbos diferentes; Playwright dos dois; nenhum placeholder. | próxima |
| **E — Progressão e social** | Recorde/ranking server-side com tabela própria e ordenação estável; compartilhar resultado; sequência diária; regras de abuso/limites; mover validação de pontuação para o servidor quando houver ranking. | Ranking confiável sem confiar em score do cliente; testes de concorrência; UI de top sem corrida com o envio. | depois de D |
| **F — Biblioteca e polimento** | Até 4 jogos, cada um com identidade e interação próprias; extrair shell reutilizável (HUD, arena, fim, som) no design system quando estabilizado; acessibilidade (teclado/reduzido movimento), tema claro/escuro, playtest humano. | Checklist de jogo abaixo cumprido; Playwright mobile+desktop+temas; sessão de playtest registrada no doc. | depois de E |

## Checklist de aceite de cada jogo (portão de diversão)

- [x] Explico o jogo em **uma frase** e a pessoa joga sem tutorial longo. *(Na Mosca)*
- [x] A interação principal responde em **<100 ms** com som + animação + estado. *(Na Mosca)*
- [x] Tem **variação real** (RNG/seed/fases) e uma razão para jogar de novo. *(Na Mosca)*
- [x] Roda a **390 px** e no desktop, mouse e toque, sem scroll durante a partida. *(Na Mosca)*
- [x] Som pode ser mutado; movimento reduzido respeitado (`prefers-reduced-motion`). *(Na Mosca)*
- [x] Fim de partida mostra pontuação, recorde, precisão/estatística e **resultado da faísca**
      (ganhou, já resgatou hoje, abaixo da meta, conta inelegível, login ou erro com tentar de novo).
      *(Na Mosca)*
- [x] Motor puro tem testes de unidade dos casos-limite; Playwright joga de verdade no Chrome.
      *(Na Mosca)*
- [x] Nenhum `catch` silencioso, nenhum texto “em breve”, nenhum jogo que seja formulário.
      *(Na Mosca)*

## Contrato de faíscas (etapa B)

- `GET /experiencias/regras` → `{ games: [{ id, goal, rewardMf, minDurationMs, maxScore }] }`.
  Para `na_mosca`: `goal = 1000`, `maxScore = 20000`, `minDurationMs = 15000`, `rewardMf` calculado
  pela cotação vigente (R$ 0,50 de participação).
- `POST /experiencias/resultado` (sessão obrigatória) com `{ game, score, durationMs }` →
  `{ game, score, goal, rewardMf, status }`.
  - `status`: `GRANTED`, `ALREADY_CLAIMED`, `INELIGIBLE`, `BELOW_GOAL`.
  - Erros: `EXPERIENCIA_DESCONHECIDA`, `EXPERIENCIA_PONTUACAO_INVALIDA`,
    `EXPERIENCIA_DURACAO_INVALIDA` (HTTP 400); sem sessão, 401.
- Recompensa diária: `CoinService.reward` com referência `experiencias:<jogo>:<dia>:<conta>`
  (fuso America/Sao_Paulo), valor `DailyGameRewardsService.faiscasForBrlCents(50, cotação)`;
  sem emissão nova fora do ledger idempotente; elegibilidade por `RewardEligibility` (conta
  verificada e estabelecida).
- **Limitação conhecida:** nesta etapa o placar ainda é calculado no cliente e apenas limitado
  pelo teto/duração no servidor (o mesmo modelo dos jogos diários atuais). O ranking social da
  etapa E exige validação mais forte no servidor antes de existir.

## Evidências de teste (etapa C)

- Design system: `npm run lint`, `npm run typecheck`, `npm test` (347 arquivos, 3097 testes),
  `npm run test:eslint-rules`, `npm run build`, `npm run test:dist`; 10 testes do motor + 4 da view.
- Frontend: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
  `npm run test:smoke:browser` (Chrome real). O smoke de Experiências cobre partida completa de
  20 s no desktop (pontuar, combo, fim, POST do resultado com `durationMs: 20000`, faísca ganha,
  recorde persistido após reload, jogar de novo) e sessão mobile a 390×844 (sem overflow
  horizontal e acerto por toque).

## Próximo passo (etapa D)

1. Playtest curto do Na Mosca com pelo menos uma pessoa de fora para calibrar meta/velocidade.
2. Desenhar o hub `/experiencias` com o cartão do jogo e “jogar” direto.
3. Prototipar o segundo brinquedo com verbo diferente (Simon de pads com som/sequência OU
   crafting visual) e só abrir PR depois de passar no checklist acima e no Playwright real.
