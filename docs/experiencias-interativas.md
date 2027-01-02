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

## Navegação e marca (decisões do mantenedor em 2027-01-01)

- **A página `/experiencias` agora se chama Minigames na interface** (a rota continua `/experiencias`):
  título e kicker do hub (`messages.experienciasHub`), `texts.experiencias.seoTitle` e kicker dos
  jogos passam a dizer "Minigames"; no Explorar, o quadro "Experiências" vira **Minigames** com
  ícone `Gamepad2` (algo de jogo) e o `ProfileExplorePanel` troca o link de Jogos diários por
  Minigames.
- **Destaques no topo de Minigames:** cartões grandes para **Palavras** (`/palavras`, CTA "Jogar
  Palavras") e **Édraw** (`/edraw`, CTA "Abrir Édraw") antes dos cartões dos 8 jogos. O componente
  `ExperienciasHub` recebe `highlights` (`ExperienciasHubHighlight`), com tom próprio para
  `words` e `edraw`; textos em `texts.experiencias.highlights`. Evidência Playwright no hub real
  cobre os dois links e a ordem.
- **Palavras tem tela própria (`/palavras`):** rota dedicada protegida por sessão que renderiza só
  `DailyWord` dentro do `AppContainer` — sem abas, sem Édraw e sem Labirinto/Blocos na mesma
  página; inclui o desafio do dia, estatísticas, compartilhar, ranking e o Dobrar aposta. O
  compartilhamento aponta para `https://enois.ia.br/palavras`. No topo há o mesmo caminho de volta
  dos outros minigames (`MinigamesBackLink`: "← Todas as brincadeiras" → `/experiencias`).
- **Édraw tem tela própria (`/edraw`):** a rota deixou de redirecionar para `/games` e renderiza
  só `EdrawGame` dentro do `AppContainer`, com o mesmo `MinigamesBackLink` no topo; o
  `/games?categoria=edraw` antigo redireciona para `/edraw`.
- **Blocos e Labirinto ocultos no front (sem tocar no backend):** o antigo painel de Jogos Diários
  não é mais renderizado em `/games`; o frontend não consulta mais `/daily-games/blocks/today` nem
  o estado do Labirinto, e `DailyGamesPanel`, `DailyBlocks`, `DailyMaze` e as APIs continuam no
  código (com seus testes) para a recriação do Labirinto e a aposentadoria planejada. O Labirinto
  antigo era simples demais: a versão nova será um minigame próprio em `/experiencias`.
- **Aba "Jogos diários" escondida do front e do hub `/games`:** `/games` mostra só os **jogos da
  comunidade** (sem barra de categorias); `?categoria=diarios` redireciona para `/palavras`,
  `?categoria=edraw` redireciona para `/edraw` e `/jogos-diarios` redireciona para `/palavras`. O
  item "Desafios diários" sai do Explorar (`exploreItems`) e dos sinais de navegação
  (`EXPLORE_MODULES` perde `DAILY_GAMES`). Os games da comunidade ficam separados de Minigames.
  O `DailyGamesPanel` da frente ficou sem uso visível; seus componentes/API foram preservados.
- **Backlog do mantenedor (para fazer por ondas):**
  1. **Aposentar o Blocos de vez** (backend, endpoints, dados e prêmios dos jogos diários) depois
     de completar ~15 minigames. Por ora, só oculto no front.
  2. ~~**Recriar o Labirinto como minigame/experiência**~~ **feito em 2027-01-01:** backend #1503,
     DS 0.56.9 (PR #591) e frontend desta onda — verbo _inclinar_ o tabuleiro, 9×13, sala/estrelas,
     3 quedas em buraco, meta 800 e perda de 1 faísca por queda.
  3. ~~**Palavras — teclado nativo no mobile**~~ **feito em 2027-01-01:** DS 0.56.8 (PR #590) +
     frontend desta onda — campo de texto nativo visível no mobile (abre o teclado do aparelho)
     sem esconder o teclado virtual; tocar no tabuleiro foca o campo; teclas virtuais com altura
     mínima de 44 px.
  4. ~~**Palavras — terceiro modo "Ache Fácil"**~~ **feito em 2027-01-01:** backend #1502 (V430) +
     frontend desta onda — 4 palavras de 7 letras simultâneas, 10 tentativas (6 do dia + 4),
     banco próprio de 1.200 respostas e 21.613 palpites de 7 letras, sem repetir palavra em 120
     desafios e prêmio 4× (dobro do Dobrar aposta) quando ganha.
  5. ~~**Competitividade em todos os minigames (economia)**~~ **feito em 2027-01-01:** backend #1500
     (V429), DS 0.56.7 (PR #589) e frontend desta rodada — perda perdoada ao bater meta/recorde
     pessoal/global e bônus de 10 faíscas ao superar recorde global de outra conta, com retry
     idempotente e UI nas telas finais dos 8 minigames.
  6. ~~**Gatos — lore e espelho**~~ **feito no DS 0.56.6 (PR #588):** 100 frases por gato sem
     repetir até esgotar o baralho + espelhar peça (botão "Espelhar"/tecla M, com wall kick).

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
- **Gatos (ideia do mantenedor):** torre 10×15 de peças tetrominó em que cada peça é um gato com cor, olhos, forma, personalidade e **100 falas próprias** (700 falas no total, sorteadas por um baralho por gato que não repete nenhuma antes de esgotar as 100) em balão na hora que encaixa. A peça também pode ser **espelhada** no eixo vertical (botão "Espelhar" ou tecla M), mantendo o gato e a fala. O gato preto **Zeca** tem olhos amarelos e fala "Quero cigarro", "Cadê meu Chevette?", "Bora pro Paraguay" etc. Peça encaixada vale 10, linhas valem 100/300/500/800 e combo consecutivo soma +50; quando um gato não cabe no topo (fuga), a torre é limpa, você perde 1 das 3 vidas e **1 faísca** do saldo volta para o cofre (até 3 fugas); na 3ª a partida encerra. O prêmio é 5 faíscas por partida ao bater 600 pontos.
- **Competitividade (2027-01-01):** em todos os minigames com risco, a perda de faíscas da rodada é **perdoada** (`lostMf=0`, `lossWaived=true`) quando a pessoa bateu a **meta**, superou o **próprio recorde** (exige recorde anterior > 0) ou superou o **recorde global de outra conta** antes de cair. Rodadas abaixo da meta sem recorde continuam pagando a perda normal. Além disso, quem supera o **recorde global de outra pessoa** (estritamente) recebe um **bônus de 10 faíscas** via `CoinService.reward` com ref idempotente `experiencias:<jogo>:recorde:<conta>:<runId>` (só conta verificada/estabelecida; bater o próprio recorde não paga bônus, só perdoa a perda). Retry da rodada devolve os mesmos valores sem pagar/debitar de novo.
- **Na Mosca não tem perda de faíscas:** o piloto continua só ganhando 5 faíscas por partida vencedora.

## Arquitetura

- **Design system (`@rede-enois/design-system/domain`):** motores puros (`lib/games/na-mosca.ts`,
  `lib/games/eco.ts`, `lib/games/empilha.ts`, `lib/games/ritmo.ts`, `lib/games/anzol.ts`,
  `lib/games/desvia.ts`, `lib/games/pares.ts`, `lib/games/gatos.ts`), views
  `NaMosca`, `Eco`, `Empilha`, `Ritmo`, `Anzol`, `Desvia`, `Pares`, `Gatos`,
  `ExperienciasHub`, `ExperienciasRanking` e `ExperienciasPerfil`, som
  WebAudio sintetizado, compartilhar resultado (Web Share/clipboard), mensagens
  (`messages.naMosca`, `messages.eco`, `messages.empilha`, `messages.ritmo`, `messages.anzol`, `messages.desvia`, `messages.pares`, `messages.gatos`,
  `messages.experienciasHub`, `messages.experienciasRanking`, `messages.experienciasPerfil`)
  e CSS com tokens / `prefers-reduced-motion`.
- **Frontend:** hub `/experiencias` + rota filha `/experiencias/$jogo` (`na_mosca`, `eco`, `empilha`, `ritmo`, `anzol`, `desvia`, `pares` e `gatos`),
  container `useExperienciaSessao` (regras do servidor, recorde/som persistidos, abertura de rodada
  antes de iniciar, envio idempotente, ranking público, perfil/sequência diária, estados de
  recompensa e perda), `src/lib/api/experiencias.ts` e tipos em `src/types/experiencias/`.
- **Backend:** catálogo fechado `Experiencia` (`na_mosca`, `eco`, `empilha`, `ritmo`, `anzol`, `desvia`, `pares`, `gatos`),
  `GET /experiencias/regras`, `POST /experiencias/rodada`, `POST /experiencias/resultado`,
  `GET /experiencias/ranking`, `GET /experiencias/perfil`,
  recompensa via `CoinService.reward`, perda via `CoinService.loseToTreasury`; `V425` removeu a
  tabela antiga `experience_scores` e `V426` criou `experiencia_runs` e `experiencia_scores` para
  rodadas validadas e ranking.

## Etapas

| Etapa                           | Entrega                                                                                                                                                                                                                                                                                                                                                                                                                                        | Critério de aceite                                                                                                                                                                     | Estado                                                                                                                                          |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **A — Corte**                   | Remover os 8 minigames antigos (frontend), `ExperienceScoreController`/tests antigos e `experience_scores` (`V425`); item do Explorar atualizado.                                                                                                                                                                                                                                                                                              | Nada do código antigo fica; rota e `routeTree` coerentes; migration idempotente.                                                                                                       | entregue                                                                                                                                        |
| **B — Faíscas com contrato**    | `Experiencia`, `GET /experiencias/regras`, `POST /experiencias/resultado`; prêmio diário pequeno e idempotente; perda por erro devolvida ao cofre com idempotência por rodada.                                                                                                                                                                                                                                                                 | Testes de 401/400, faixa/duração/erros, pagamento único por jogo/dia, conta nova, perda com saldo e sem saldo, retry idempotente, lançamentos no ledger.                               | entregue — backend #1477 e #1478                                                                                                                |
| **C — Piloto Na Mosca**         | Clicker **infinito de verdade**: sem cronômetro, sem vidas e sem fim automático — só termina quando a pessoa aperta **Encerrar** (que envia o resultado). Moscas bem mais rápidas (0,24 → ~0,79 da arena por segundo, com a dificuldade subindo em ~35 s), menores e com menos tempo; vespas a partir de 8 s (até ~26%), ouro 3×, combo, som, partículas, teclado/toque, recorde local e recompensa de 5 faíscas.                              | Motor puro + view em jsdom + Playwright real (desktop e 390 px): partida não acaba ao deixar escapar, encerrar manual, pontuação, recompensa, reload/recorde, compartilhar e reinício. | entregue — DS #572/#573/#574, ajustes pós-playtest                                                                                              |
| **D — Hub e segundo brinquedo** | Hub `/experiencias` com cartões e rotas `/experiencias/na_mosca` e `/experiencias/eco`; **Eco** (Simon de 4 pads com som, sequência aleatória, níveis crescentes, 3 vidas, teclado 1–4 e perda de 2 faíscas por erro devolvidas ao cofre).                                                                                                                                                                                                     | Dois jogos com verbos diferentes (mirar vs memorizar); Playwright real dos dois + hub; nenhum placeholder; perda exibida na tela final.                                                | entregue — DS #573 + este PR                                                                                                                    |
| **E — Progressão e social**     | Rodada emitida pelo servidor (`POST /rodada`), validação de duração contra o relógio do servidor, checagem de plausibilidade de placar/erros, limite de rodadas (80/24 h), ranking por jogo com ordenação estável (`best_score desc, achieved_at asc, user_id asc`) e painel de ranking; compartilhar resultado nos jogos; sequência diária (`GET /experiencias/perfil`, backend #1483) e painel `ExperienciasPerfil` consumido pelo frontend. | Testes de rodada feliz/inválida/idempotente/409, ranking com empate/ordem, validação de duração e placar, perfil/streak, UI de ranking/perfil e Playwright real.                       | entregue — backend #1480/#1483, DS #574/#578 e frontend do Anzol                                                                                |
| **F — Biblioteca e polimento**  | Chegar a **20 jogos** de qualidade (Minigames 2.0: 15 minigames + 5 jogos de longa duração — Taverna Idle, Mina Infinita, Crônicas de Énóis, Última Fortaleza, Pescaria de Bolso), cada um com identidade, progressão, economia integrada, assets Kenney com créditos, Playwright real e hub 2.0 (categorias, favoritos, histórico, conquistas, lojas cosméticas).                                                                             | Checklist de jogo abaixo cumprido para cada jogo; Playwright mobile+desktop; nenhum jogo de formulário; economia íntegra e orçamento de emissão; créditos de assets.                   | em andamento — 15 minigames no ar; plano 20 jogos em `docs/minigames-2.0-plano.md`; próximo: R3 auditoria/melhorias e depois os 5 novos (16–20) |

### Catálogo atual (2027-01-01)

| Jogo              | Verbo central                                                                            | Como ganha 5 faíscas                                                                           | Como perde faíscas (até 3 erros)                                      | Limites do contrato                       | Status |
| ----------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------- | ------ |
| **Na Mosca**      | mirar/patar moscas em arena infinita                                                     | bater 1000 pontos e encerrar no botão                                                          | não perde faíscas                                                     | max 50000, mín 3 s, máx 24 h, erros 0     | no ar  |
| **Eco**           | memorizar e repetir sequência de 4 pads                                                  | bater 600 pontos (placar triangular válido)                                                    | 2 faíscas por erro (máx 6)                                            | max 10000, mín 2 s, máx 10 min, erros ≤ 3 | no ar  |
| **Empilha**       | soltar bloco deslizante na hora certa                                                    | bater 800 pontos                                                                               | 1 faísca por bloco perdido (máx 3)                                    | max 20000, mín 1 s, máx 30 min, erros ≤ 3 | no ar  |
| **Ritmo**         | acertar notas na batida em 4 faixas                                                      | bater 800 pontos                                                                               | 1 faísca por nota perdida/aperto vazio (máx 3)                        | max 10000, mín 3 s, máx 60 s, erros ≤ 3   | no ar  |
| **Anzol**         | fisgar peixes quando cruzam o anzol (e não pegar o lixo)                                 | bater 800 pontos (comum, espada, dourado; combo e perfeito)                                    | 1 faísca por fisgar vazio, pegar lixo ou deixar peixe escapar (máx 3) | max 10000, mín 2 s, máx 30 min, erros ≤ 3 | no ar  |
| **Desvia**        | mover a nave para desviar de meteoros e pegar estrelas                                   | bater 800 pontos (estrela 60, rasante 25, distância 16/s, rota 45 s)                           | 1 faísca por batida em meteoro (máx 3)                                | max 10000, mín 2 s, máx 2 min, erros ≤ 3  | no ar  |
| **Pares**         | memorizar na prévia de 5 s e virar cartas para achar os 8 pares (4×4)                    | bater 600 pontos (par 100 + 20×combo, +200 ao completar; máximo 1560)                          | 1 faísca por par errado (máx 3; erro visível 1 s)                     | max 5000, mín 1 s, máx 10 min, erros ≤ 3  | no ar  |
| **Gatos**         | encaixar peças-gato que caem e completar linhas (7 gatos, 100 falas cada; espelhar peça) | bater 600 pontos (peça 10 + linha 100/300/500/800 + combo 50)                                  | 1 faísca por fuga do topo (máx 3; a fuga limpa a torre)               | max 10000, mín 3 s, máx 5 min, erros ≤ 3  | no ar  |
| **Labirinto**     | inclinar o tabuleiro 9×13 (dedo, mouse ou setas/WASD) para rolar a bolinha até a saída   | bater 800 pontos (sala concluída 300 + estrela 100; tempo 60 s)                                | 1 faísca por queda em buraco (máx 3; renasce no início com pausa)     | max 10000, mín 2 s, máx 2 min, erros ≤ 3  | no ar  |
| **Circuito**      | girar tubos do quadro 4×4 e ligar a energia para acender as lâmpadas                     | bater 800 pontos (quadro ligado 200; tempo 60 s)                                               | 1 faísca por curto-circuito ao ligar apagado (máx 3)                  | max 10000, mín 2 s, máx 2 min, erros ≤ 3  | no ar  |
| **Cesta**         | arrastar para trás e soltar para arremessar na cesta que se move                         | bater 800 pontos (cesta 150 + bola limpa 50; tempo 60 s)                                       | 1 faísca por bola perdida (máx 3)                                     | max 10000, mín 2 s, máx 2 min, erros ≤ 3  | no ar  |
| **Pula**          | correr e saltar obstáculos do chão, ficar no chão para as aves e coletar moedas no pulo  | bater 800 pontos (10 pts/s de distância + 100 por moeda; tempo 60 s)                           | 1 faísca por tropeço (máx 3; invulnerável 1,2 s)                      | max 10000, mín 2 s, máx 2 min, erros ≤ 3  | no ar  |
| **Balança**       | mover o apoio para manter a tábua equilibrada com os pesos que caem                      | bater 800 pontos (10 pts/s + 50 por peso equilibrado por 1,8 s; tempo 60 s)                    | 1 faísca por desequilíbrio (máx 3; derruba os pesos)                  | max 10000, mín 2 s, máx 2 min, erros ≤ 3  | no ar  |
| **Traço**         | desenhar uma rampa com dedo/mouse e soltar a bola para rolar até a cesta                 | bater 800 pontos (sala concluída 200; tempo 60 s)                                              | 1 faísca por bola parada fora da cesta (máx 3)                        | max 10000, mín 2 s, máx 2 min, erros ≤ 3  | no ar  |
| **Quebra-cabeça** | deslizar peças para deixar os números em ordem (3×3 e depois 4×4)                        | bater 800 pontos (quadro 3×3 vale 200, 4×4 vale 400; limite de jogadas por quadro; tempo 90 s) | 1 faísca por quadro com jogadas esgotadas (máx 3)                     | max 10000, mín 2 s, máx 2 min, erros ≤ 3  | no ar  |

## Checklist de aceite de cada jogo (portão de diversão)

- [x] Explico o jogo em **uma frase** e a pessoa joga sem tutorial longo. _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia, Pares, Gatos, Labirinto, Circuito, Cesta, Pula, Balança, Traço e Quebra-cabeça)_
- [x] A interação principal responde em **<100 ms** com som + animação + estado. _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia, Pares, Gatos, Labirinto, Circuito, Cesta, Pula, Balança, Traço e Quebra-cabeça)_
- [x] Tem **variação real** (RNG/seed) e uma razão para jogar de novo. _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia, Pares, Gatos, Labirinto, Circuito, Cesta, Pula, Balança, Traço e Quebra-cabeça)_
- [x] Roda a **390 px** e no desktop, mouse/toque/teclado, sem scroll durante a partida. _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia, Pares, Gatos, Labirinto, Circuito, Cesta, Pula, Balança, Traço e Quebra-cabeça)_
- [x] Som pode ser mutado; movimento reduzido respeitado (`prefers-reduced-motion`). _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia, Pares, Gatos, Labirinto, Circuito, Cesta, Pula, Balança, Traço e Quebra-cabeça)_
- [x] Fim de partida mostra pontuação, recorde, estatísticas e **resultado da faísca** (ganhou,
      já resgatou hoje, abaixo da meta, conta inelegível, login ou erro com tentar de novo); no Eco
      mostra também quanto foi devolvido ao cofre. _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia, Pares, Gatos, Labirinto, Circuito, Cesta, Pula, Balança, Traço e Quebra-cabeça)_
- [x] Motor puro com testes de unidade dos casos-limite; Playwright real no Chrome. _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia, Pares, Gatos, Labirinto, Circuito, Cesta, Pula, Balança, Traço e Quebra-cabeça)_
- [x] Nenhum `catch` silencioso, nenhum texto “em breve”, nenhum jogo que seja formulário. _(Na Mosca, Eco, Empilha, Ritmo, Anzol, Desvia, Pares, Gatos, Labirinto, Circuito, Cesta, Pula, Balança, Traço e Quebra-cabeça)_

## Contrato de faíscas (etapas B/D/E)

- `GET /experiencias/regras` → `{ games: [{ id, goal, rewardMf, minDurationMs, maxScore, lossPerMistakeMf }] }`.
  - `na_mosca`: `goal 1000`, `rewardMf 5000`, `minDurationMs 3000`, `maxScore 50000`, `lossPerMistakeMf 0`.
  - `eco`: `goal 600`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`, `lossPerMistakeMf 2000`.
  - `empilha`: `goal 800`, `rewardMf 5000`, `minDurationMs 1000`, `maxScore 20000`, `lossPerMistakeMf 1000`.
  - `ritmo`: `goal 800`, `rewardMf 5000`, `minDurationMs 3000`, `maxScore 10000`, `lossPerMistakeMf 1000`.
  - `anzol`: `goal 800`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`, `lossPerMistakeMf 1000`.
  - `desvia`: `goal 800`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`, `lossPerMistakeMf 1000`.
  - `pares`: `goal 600`, `rewardMf 5000`, `minDurationMs 1000`, `maxScore 5000`, `lossPerMistakeMf 1000`.
  - `gatos`: `goal 600`, `rewardMf 5000`, `minDurationMs 3000`, `maxScore 10000`, `lossPerMistakeMf 1000`.
  - `labirinto`: `goal 800`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`, `lossPerMistakeMf 1000`
    (plausibilidade: `400 + 250 pts/s`, cobrindo sala 300 + estrelas 100 por sala em ~2 s).
  - `circuito`: `goal 800`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`, `lossPerMistakeMf 1000`
    (plausibilidade: `400 + 180 pts/s`, cobrindo quadros de 200 pontos com várias rotações cada).
  - `cesta`: `goal 800`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`, `lossPerMistakeMf 1000`
    (plausibilidade: `300 + 220 pts/s`, cobrindo arremessos com voo de ~1 s e bola limpa valendo 50 a mais).
  - `pula`: `goal 800`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`, `lossPerMistakeMf 1000`
    (plausibilidade: `300 + 220 pts/s`, cobrindo 10 pts/s de distância + moedas de 100 a cada ~1 s).
  - `balanca`: `goal 800`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`, `lossPerMistakeMf 1000`
    (plausibilidade: `300 + 200 pts/s`, cobrindo 10 pts/s + 50 por peso estabilizado a cada ~1,8 s).
  - `traco`: `goal 800`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`, `lossPerMistakeMf 1000`
    (plausibilidade: `300 + 220 pts/s`, cobrindo 200 por sala com desenho + rolagem de ~1 s cada).
  - `quebra_cabeca`: `goal 800`, `rewardMf 5000`, `minDurationMs 2000`, `maxScore 10000`,
    `lossPerMistakeMf 1000` (plausibilidade: placar sempre múltiplo de 200 e teto
    `300 + 240 pts/s`, cobrindo 200 por quadro 3×3 e 400 por 4×4 com ~1 s de deslize por quadro).
- `POST /experiencias/rodada` (sessão obrigatória) com `{ game }` → `{ runId, game, seed, startedAt }`;
  limite de 80 rodadas/24 h por pessoa/jogo (429 `EXPERIENCIA_LIMITE_RODADAS`).
- `POST /experiencias/resultado` (sessão obrigatória) com
  `{ game, score, durationMs, mistakes?, runId }` → `{ game, score, goal, rewardMf, status, lostMf, bestScore, rank }`.
  - `runId` precisa ser uma rodada aberta da mesma pessoa/jogo; a duração é conferida contra o
    relógio do servidor (tolerância de 10 s; rodada expira em `maxDuration + 60 s`); placar passa
    por plausibilidade (Na Mosca: `500 + 1.200 pts/s` efetivos; Eco: só placares triangulares
    válidos e tempo mínimo para reproduzir os níveis completados; Empilha, Ritmo e Anzol: `500 + 600 pts/s`, taxa que cobre o teto realista do Anzol: peixe dourado perfeito com combo vale até ~400 pontos a cada ~0,9 s; Desvia: `500 + 180 pts/s`, acima do teto teórico do motor, que soma 16 pts/s de distância + 60 por estrela a cada ≥1,7 s + 25 por rasante a cada ≥0,42 s, tudo abaixo de ~140 pts/s; Pares: `300 + 400 pts/s` efetivos, folga suficiente para o máximo de 1560 em uma partida completa e impede salto instantâneo no ranking; Gatos: `500 + 250 pts/s` efetivos, acima do teto teórico de ~450 pts/s com hard drops encadeados, teto 10000). A rodada vira `SUBMITTED` na
    mesma operação; retry com o mesmo payload devolve o resultado gravado sem pagar/debitar de novo
    e payload divergente na mesma rodada dá 409 `EXPERIENCIA_RODADA_JA_USADA`.
  - No Anzol o motor limita `mistakes` a 3 (fisgar vazio, pegar lixo ou deixar o peixe escapar;
    lixo que passa direto não conta), e o backend devolve 1 faísca por erro ao cofre com a mesma
    idempotência por `runId`. No Desvia o motor limita `mistakes` a 3 (batida em meteoro; a
    invulnerabilidade de 1,1 s após cada batida evita contar dois meteoros no mesmo choque) e o
    backend devolve 1 faísca por batida ao cofre com idempotência por `runId`. No Pares o motor
    limita `mistakes` a 3 (par errado; o erro fica visível por 1 s e o relógio do HUD avança a cada
    250 ms; há prévia de 5 s no início) e o backend devolve 1 faísca por par errado ao cofre com
    idempotência por `runId`. No Gatos o motor limita `mistakes` a 3 (fuga do topo: a torre é
    limpa e o jogo segue; na 3ª fuga encerra com o placar acumulado) e o backend devolve 1 faísca
    por fuga ao cofre com idempotência por `runId`.
  - `GET /experiencias/ranking?game=...` (público) → `{ game, entries: [{ position, username, name, score }] }`
    com até 20 posições; empate desempata por `achieved_at` e `user_id`.
  - `status`: `GRANTED`, `ALREADY_CLAIMED`, `INELIGIBLE`, `BELOW_GOAL`; `lostMf`: faíscas devolvidas ao
    cofre nesta rodada (0 quando não houve perda ou quando o saldo era zero); `lossWaived`: `true`
    quando a perda foi perdoada por bater meta/recorde (UI mostra “Perda perdoada”); `recordBonusMf`:
    bônus de recorde pago em mf (10 faíscas quando supera o recorde global de outra conta; 0 caso
    contrário).
  - A migração `V429__experiencias_competitividade.sql` adiciona `loss_waived` e `record_bonus_mf`
    em `experiencia_runs` (aditiva/idempotente) para preservar o retry idempotente.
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

## Evidências de teste (etapas C/D/E/F — Gatos)

- Design system: lint, typecheck, suíte completa, `test:eslint-rules`, build e `test:dist` verdes;
  motores: 12 Na Mosca, 7 Eco, 9 Empilha, 7 Ritmo, 8 Anzol, 10 Desvia, 7 Pares e **7 Gatos**;
  views: 4 Na Mosca, 3 Eco, 2 Empilha, 2 Ritmo, 2 Anzol, 2 Desvia, 3 Pares, **3 Gatos**, 2
  ExperienciasPerfil, 1 hub e 2 ranking; pacote **0.56.1** publicado (PR #584 mergeado na `main`)
  — o Pares ganhou prévia de 5 s e erro de 1 s no 0.56.0 (PR #582); o lock do frontend já está
  em `0.56.2` (inclui também o 0.56.2 de calls-p2p, PR #583, sem relação com Experiências). O Gatos usa 7 gatos em SVG/CSS
  (Zeca preto de olhos amarelos, Tofu, Nala, Mingau, Tux, Sakura e Bidu), 70 falas sem emojis,
  balão animado, `pares-float` equivalente `gatos-float`, som WebAudio sintetizado, pausa por
  botão/P/Esc e `prefers-reduced-motion`.
- Backend: `ExperienciasTests` com **18 testes verdes** (regras com Gatos, rodada, validações/401/400,
  resultado feliz com rank/bestScore, retry idempotente e 409, ranking com troca de liderança,
  duração/placar implausíveis, prêmio por partida, perda do Eco/Anzol/Desvia/Pares/Gatos com
  saldo/retry/piso zero, perfil/streak, plausibilidade específica do Gatos) e
  `FlywayMigrationConfigTests` (V426/V427) verdes; PR #1494 mergeado na `qa` (Gatos no contrato:
  meta 600, prêmio 5, perda 1 por fuga, teto 10000, duração 3 s–5 min, plausibilidade
  `500 + 250 pts/s`).
- Frontend: lint, typecheck, suíte completa, build e `test:eslint-rules` verdes; **Playwright real no
  Chrome com 21 testes verdes** — 4 cooperativos, 2 do Na Mosca, 2 do Eco, 2 do Empilha, 2 do Ritmo,
  2 do Anzol, 2 do Desvia, 2 do Pares (com prévia de 5 s), **2 do Gatos** (desktop: movimento,
  rotação, pausa, hard drop + balão de fala + 10 pontos, 3 fugas do topo, recompensa abaixo da
  meta, perda de 3 faíscas, compartilhar e reinício; mobile 390×844: cabe na tela sem scroll
  horizontal e com botões dentro de 844 px, botões/toque movem, giram e derrubam, pausa/fim e
  recompensa concedida) e 1 do hub (cartões com os oito jogos, recordes e navegação). Mocks
  cobrem `/regras`, `/rodada`, `/resultado`, `/ranking` e `/perfil`.

## Evidências — navegação Minigames / Blocos oculto (2027-01-01)

- Design system **0.56.5** (PRs #586 e #587 mergeados na `main`; o #587 reduz o tabuleiro/
  controles mobile do Gatos para 250 px e corrige a altura em 390×844): `DailyGamesPanel` só com
  Palavras e Labirinto (2 abas, progresso de 2, sem Blocos; 2 testes novos), `ExperienciasHub`
  com `highlights` e ícone `Gamepad2` (teste de ordem/hrefs), `ProfileExplorePanel` com link
  Minigames, mensagens/kickers renomeados; lint, typecheck, testes, build, `test:dist` e
  `test:eslint-rules` verdes.
- Frontend: `DailyGamesPanel` sem query/render de Blocos, `/games` sem a aba diária visível (e
  depois só com jogos da comunidade), Explorar sem a sala de desafios diários (teste
  `explore-items.test.ts`), sinais de navegação sem `DAILY_GAMES`, hub de Minigames com destaques
  de Palavras (`/palavras`) e Édraw (`/edraw`), rotas próprias `/palavras` (só `DailyWord`) e
  `/edraw` (só `EdrawGame`), testes `palavras-page.test.tsx` e `edraw-page.test.tsx`, redirecionamento
  de `/games?categoria=diarios` e `/jogos-diarios` para `/palavras` e de `/games?categoria=edraw`
  para `/edraw`; lint, typecheck, build, `test:eslint-rules` verdes; Playwright real do hub cobre
  título "Minigames", destaques `/palavras` e `/edraw` e os 8 cartões; novo Playwright real de
  Palavras em 390×844 valida a tela própria (só Palavras, começa o desafio, sem Édraw/Labirinto/
  Blocos).

## Evidências — Gatos: 100 frases/gato e espelhar peça (2027-01-01)

- Design system **0.56.6** (PR #588): `gatos-cats.ts` com 7 gatos × 100 falas únicas (700 no
  total, sem emojis); motor com `GATOS_PHRASES_PER_CAT = 100` e `phraseBags` (baralho Fisher-Yates
  por gato com o RNG da seed; nenhuma frase repete antes de esgotar as 100), `mirrorGatos` com
  `mirrored` em `GatosActive`, células espelhadas no eixo vertical, wall kicks e trava espelhada;
  view com botão **Espelhar** (`gatos-mirror`) e tecla **M**, 5 controles no mobile, som `mirror`
  e `data-active-mirrored`. Testes: 9 do motor (inclui 700 peças sem repetição e L↔J espelhado),
  3 da view (inclui 700 falas únicas sem emojis), lint/typecheck/build/`test:dist`/rules verdes.
- Frontend: Playwright real do Gatos cobre o botão e a tecla M no desktop e o botão Espelhar no
  mobile 390×844, com a fileira de 5 controles ainda dentro de 844 px; suíte Playwright completa
  verde localmente.

## Evidências — Competitividade (2027-01-01)

- **Backend #1500:** `ExperienciasTests` com **19 testes verdes** (novo caso cobre perda cobrada
  abaixo da meta sem recorde, perdoada ao superar recorde pessoal, perdoada + prêmio de 5 +
  bônus de 10 faíscas ao superar recorde global de B, retry idempotente, superar o próprio
  recorde global sem novo bônus e conta nova sem bônus); migração V429 aplicada; `lossWaived` e
  `recordBonusMf` na resposta de `/resultado`.
- **Design system 0.56.7 (PR #589):** loss states com `waived`, 8 props `recordBonusLabel`,
  mensagens `lossWaived`/`recordBonus`, exibição `<jogo>-record-bonus` e `data-loss-status="waived"`
  nas views; teste da view do Gatos cobre o bônus; lint/typecheck/build/`test:dist`/rules verdes.
- **Frontend:** `experiencias-result-response` com `lossWaived`/`recordBonusMf`,
  `useExperienciaSessao` mapeando `waived` + `recordBonusLabel` (reset no início/retry) e as 8
  páginas repassando ao jogo; novo Playwright do Gatos (mobile 390×844) valida “Perda perdoada:
  você bateu a meta ou o recorde antes de cair.” e “Bônus de recorde: 10 faíscas!”; suíte
  Playwright real agora com **23 testes**.

## Evidências — Palavras: teclado nativo mobile + Ache Fácil (2027-01-01)

- **Backend #1502 (mergeado, deploy QA):** modo **Ache Fácil** do Palavras diário.
  - 4 palavras de 7 letras simultâneas, 10 tentativas compartilhadas; cada palpite é avaliado nos
    4 tabuleiros com `WordRules.evaluate` (contagem de ocorrências de letras repetidas).
  - Dicionário próprio só do modo: `ache-facil-respostas-pt-br.txt` (1.200 respostas de 7 letras
    curadas por frequência, com bloqueio de termos impróprios) + `ache-facil-palpites-pt-br.txt`
    (21.613 palpites válidos de 7 letras, léxico br.ispell documentado em `ATRIBUICAO.md`).
  - Sorteio diário determinístico (RNG pela data), 4 palavras distintas e sem repetir nenhuma
    palavra usada nos últimos 120 desafios; respostas só aparecem ao terminar.
  - Endpoints `GET/POST /daily-games/words/ache-facil/today[/start|/guesses]` (aliases
    `/today/ache-facil/...`); exige ter vencido o desafio principal (`ACHE_FACIL_REQUIRES_WIN`);
    idempotência por `requestId` (replay devolve o mesmo estado, conflito 409), palavra repetida
    não consome tentativa, `INVALID_GUESS`/`INVALID_REQUEST_ID`/`GAME_FINISHED`, integridade
    `TOO_FAST`; falhar nas 10 tentativas desfaz a vitória do dia e tira do ranking.
  - Prêmio: ganhar marca `ache_facil_bonus` e o fechamento diário paga **4× o prêmio base** (o
    dobro do Dobrar aposta, que paga 2×); precedência Ache Fácil > Dobrar aposta.
  - Migração aditiva/idempotente `V430__daily_word_ache_facil.sql`; `WordRules.evaluate` aceita
    palavras de qualquer tamanho (5 ou 7).
  - Testes: `DailyWordAcheFacilTests` (5 verdes: banco de 1.200, exigência de vitória no
    principal + 4 palavras distintas, acerto das 4 + bônus + idempotência/conflito/repetição/
    inválidas, derrota em 10 tentativas, não-repetição em 15 dias) + `DailyGameRewardsDoubleTests`
    (prêmio 4×); suítes de Dobrar aposta/Palavras/recompensas verdes (23 testes no recorte).
- **Design system 0.56.8 (PR #590):** `DailyWord` ganhou campo de texto nativo no mobile
  (`data-testid="daily-word-native-input"`, `sm:hidden`) que abre o teclado do aparelho sem
  esconder o teclado virtual; tocar na grade foca o campo; handler de teclado físico ignora
  eventos de inputs; Enter envia e Backspace apaga; teclas virtuais com altura mínima de 44 px;
  mensagens `nativeInputLabel`/`nativeInputPlaceholder`; lint/typecheck/testes/build/`test:dist`
  verdes.
- **Frontend (esta onda):** tipos `WordAcheFacilState`/`WordAcheFacilGuess`, API
  `acheFacilToday`/`startAcheFacil`/`guessAcheFacil` (6 testes de API verdes), view
  `WordAcheFacilView` com os 4 tabuleiros de 7 letras × 10 linhas, teclado virtual + teclado
  nativo no mobile, toque maior no `WordDoubleView` (também com teclado nativo), estado final com
  as 4 respostas e aviso de prêmio quadruplicado/perda da vitória; `handleKey` funcional (evita
  perder letras em digitação rápida/colada). Portão local: lint, typecheck, 3030 testes (514
  arquivos), build, `test:eslint-rules`, `test:scripts` e **Playwright real 24/24** (os dois testes
  novos cobrem o teclado nativo no Palavras e o fluxo completo do Ache Fácil em 390×844).

## Evidências — Labirinto: inclinar o tabuleiro (2027-01-01)

- **Backend #1503 (mergeado, deploy QA):** novo jogo `labirinto` no catálogo `Experiencia`
  (`maxScore 10000`, `goal 800`, `reward 5 faíscas`, `loss 1 faísca/queda`, `maxMistakes 3`,
  duração 2 s–120 s); plausibilidade `400 + 250 pts/s` em `scorePlausible`; `ExperienciasTests`
  com 20 testes verdes (novo caso cobre pagamento, perda idempotente, salto grande recusado,
  perda perdoada ao bater a meta e erros inválidos).
- **Design system 0.56.9 (PR #591):** motor puro `lib/games/labirinto.ts` (tabuleiro 9×13 gerado
  por recursive-backtracker com ciclos, saída no canto oposto, buracos fora do caminho mais curto
  via BFS, 3 estrelas/sala, colisão círculo×parede em subpassos de 8 ms, inclinação normalizada,
  respawn 0,7 s, fim por tempo 60 s/3 quedas/manual) com 7 testes de unidade; view `Labirinto`
  (HUD pontos/sala/tempo/vidas, tabuleiro com tiles, bolinha, estrelas, saída, respawn, floats,
  overlays de início/fim, recompensa, bônus de recorde, perda idle/pending/charged/empty/waived/
  error, compartilhar, jogar de novo) com 3 testes de view; mensagens `LabirintoMessages`, som
  WebAudio, estilos `.labirinto-*` com tokens e `prefers-reduced-motion`; lint/typecheck/build/
  `test:dist` verdes.
- **Frontend (esta onda):** tipo `ExperienciasGameId` + `labirinto`, cartão no hub com destaque
  visual (tom `dodge`) e link `/experiencias/labirinto`, rota própria, página
  `ExperienciasLabirintoPage` usando `useExperienciaSessao("labirinto")` com ranking/perfil,
  textos PT-BR, fixture `experiencias-labirinto-smoke`; Playwright real cobre desktop (inclinar
  com teclado, guiar a bolinha até estrela pelo labirinto, cair 3 vezes em buracos, fim por
  quedas, recompensa 5 faíscas, perda de 3 faíscas, envio da rodada e reinício) e mobile 390×844
  (cabe na tela sem scroll horizontal, pontua inclinando por toque, encerra e recebe a faísca);
  caso do hub valida o cartão do Labirinto.

## Evidências — Circuito: girar tubos e ligar a luz (2027-01-01)

- **Backend #1504 (mergeado):** novo jogo `circuito` no catálogo `Experiencia` (`maxScore 10000`,
  `goal 800`, `reward 5 faíscas`, `loss 1 faísca/curto`, `maxMistakes 3`, duração 2 s–120 s);
  plausibilidade `400 + 180 pts/s` em `scorePlausible`; `ExperienciasTests` com **21 testes
  verdes** (novo caso cobre pagamento, perda idempotente, salto grande recusado, perda perdoada ao
  bater a meta e erros inválidos).
- **Design system 0.57.0 (PR #592):** motor puro `lib/games/circuito.ts` (árvore geradora
  aleatória conectando as 16 casas, fonte na entrada oeste da casa 0,0, 2 lâmpadas, embaralhamento
  com ≥7 tubos fora do lugar e quadro inicial sempre apagado, máscara rotativa N/L/S/O, BFS de
  energia exigindo conexão dos dois lados, `energizeCircuito` com curto-circuito/3 vidas e +200
  por quadro, tempo de 60 s, encerrar manual) com **8 testes de unidade**; view `Circuito` (HUD
  pontos/quadro/tempo/recorde/vidas, tabuleiro 4×4 com tubos em SVG, lâmpadas e fonte destacadas,
  cursor de teclado, botão **Ligar** com trava anti-duplo-clique, flash/float, overlays de
  início/fim com recompensa, bônus de recorde, perda idle/pending/charged/empty/waived/error,
  compartilhar e jogar de novo) com **3 testes de view** (inclui resolver o quadro inteiro pela
  UI e somar 200); mensagens `CircuitoMessages`, som WebAudio, estilos `.circuito-*` com tokens e
  `prefers-reduced-motion`; **novo tom `circuit` no hub** (`Zap`); lint/typecheck/build/
  `test:dist` verdes.
- **Frontend (esta onda):** `ExperienciasGameId` + `circuito`, cartão no hub com tom `circuit` e
  link `/experiencias/circuito`, rota própria, página `ExperienciasCircuitoPage` via
  `useExperienciaSessao("circuito")` (ranking/perfil), textos PT-BR, fixture
  `experiencias-circuito-smoke`; Playwright real cobre desktop (gira tubo por clique e teclado,
  curto-circuito custa vida, resolve o quadro girando os tubos até a solução, liga e soma 200,
  encerra, recebe 5 faíscas e perde 1 faísca, reinicia) e mobile 390×844 (cabe sem scroll
  horizontal, botão Ligar dentro da tela, gira tocando, resolve o 1º quadro e recebe a faísca);
  hub valida o cartão do Circuito.

## Evidências — Cesta: arremessar na cesta (2027-01-01)

- **Backend #1505 (mergeado):** novo jogo `cesta` no catálogo `Experiencia` (`maxScore 10000`,
  `goal 800`, `reward 5 faíscas`, `loss 1 faísca/bola perdida`, `maxMistakes 3`, duração
  2 s–120 s); plausibilidade `300 + 220 pts/s` em `scorePlausible`; `ExperienciasTests` com
  **22 testes verdes** (novo caso cobre pagamento, perda idempotente, salto grande recusado,
  perda perdoada ao bater a meta e erros inválidos).
- **Design system 0.57.1 (PR #593):** motor puro `lib/games/cesta.ts` (gravidade 2,0, velocidade
  1,0–2,8 pela força, cesta oscilando em 0,82 ± 0,03, colisão com aro em dois círculos e tabela,
  cesta na descida com janela de passe, bola limpa +50, bola perdida = erro e 3 encerram, tempo de
  60 s, fim manual, prévia da trajetória) com **8 testes de unidade** (inclui arremesso padrão
  fazendo cesta limpa de 200, aro/tabela valendo 150 e 3 bolas perdidas); view `Cesta` (quadra
  quadrada com cesta móvel, bola, pontinhos de mira, slingshot por ponteiro, teclado com setas +
  Espaço, HUD pontos/cestas/tempo/recorde/vidas, overlays de início/fim com cestas/bolas limpas/
  erros/recorde, recompensa, bônus de recorde, perda idle/pending/charged/empty/waived/error,
  compartilhar e jogar de novo) com **3 testes de view** (inclui encestar 200 com arrasto real e
  fim em 60 s); mensagens `CestaMessages` (sem travessões), som WebAudio, estilos `.cesta-*` com
  tokens e `prefers-reduced-motion`; suíte completa do DS com **3234 testes**, lint/typecheck/
  build/`test:dist` verdes.
- **Frontend (esta onda):** `ExperienciasGameId` + `cesta`, cartão no hub (tom `aim`) com link
  `/experiencias/cesta`, rota própria, página `ExperienciasCestaPage` via
  `useExperienciaSessao("cesta")` (ranking/perfil), textos PT-BR, fixture
  `experiencias-cesta-smoke`; Playwright real cobre desktop (arrasto na mira padrão encesta e
  pontua 150–200, teclado baixa a força e Espaço arremessa fraco perdendo uma bola/vida, encerra,
  recebe 5 faíscas e perde 1 faísca, reinicia) e mobile 390×844 (cabe sem scroll horizontal,
  arremessa arrastando, encerra e recebe a faísca sem perda); hub valida o cartão do Cesta.

## Evidências — Pula: saltar obstáculos (2027-01-01)

- **Backend #1506 (mergeado):** novo jogo `pula` no catálogo `Experiencia` (`maxScore 10000`,
  `goal 800`, `reward 5 faíscas`, `loss 1 faísca/tropeço`, `maxMistakes 3`, duração 2 s–120 s);
  plausibilidade `300 + 220 pts/s` em `scorePlausible`; `ExperienciasTests` com **23 testes
  verdes** (novo caso cobre pagamento, perda idempotente, salto grande recusado, perda perdoada
  ao bater a meta e erros inválidos).
- **Design system 0.57.2 (PR #594):** motor puro `lib/games/pula.ts` (velocidade 0,42
  até 0,9 da arena/s, gravidade 3,0, impulso de pulo 0,95, obstáculos terrestres e aves que só
  machucam no ar, moedas no ar, invulnerabilidade de 1,2 s, spawns determinísticos por seed,
  distância 10 pts/s + moeda 100, fim em 3 tropeços/60 s/manual) com **7 testes de unidade**;
  view `Pula` (pista 4:3 com cenário animado, corredor com olhinhos, obstáculos, aves, moedas,
  flash/float, pulo por ponteiro/toque e Espaço/Enter/↑/W, HUD pontos/moedas/tempo/recorde/
  vidas, overlays de início/fim com moedas/tropeços/recorde, recompensa, bônus de recorde, perda
  idle/pending/charged/empty/waived/error, compartilhar e jogar de novo) com **3 testes de
  view**; mensagens `PulaMessages` (sem travessões), som WebAudio, estilos `.pula-*` com tokens e
  `prefers-reduced-motion`; suíte completa do DS com **3244 testes**, lint/typecheck/build/
  `test:dist` verdes.
- **Frontend (esta onda):** `ExperienciasGameId` + `pula`, cartão no hub (tom `timing`) com link
  `/experiencias/pula`, rota própria, página `ExperienciasPulaPage` via
  `useExperienciaSessao("pula")` (ranking/perfil), textos PT-BR, fixture
  `experiencias-pula-smoke`; Playwright real cobre desktop (pulo por clique na pista e por
  Espaço com volta ao chão, corrida até 3 tropeços em obstáculos, fim por erros com pontuação
  por distância, 5 faíscas ganhas, 3 faíscas devolvidas ao cofre e reinício) e mobile 390×844
  (pista cabe sem scroll, pula tocando, encerra após 2 s e recebe a faísca sem perda); hub valida
  o cartão do Pula.

## Evidências — Balança: equilibrar pesos (2027-01-01)

- **Backend #1507 (mergeado):** novo jogo `balanca` no catálogo `Experiencia` (`maxScore 10000`,
  `goal 800`, `reward 5 faíscas`, `loss 1 faísca/desequilíbrio`, `maxMistakes 3`, duração
  2 s–120 s); plausibilidade `300 + 200 pts/s` em `scorePlausible`; `ExperienciasTests` com
  **24 testes verdes** (novo caso cobre pagamento, perda idempotente, salto grande recusado,
  perda perdoada ao bater a meta e erros inválidos).
- **Design system 0.57.3 (PR #595):** motor puro `lib/games/balanca.ts` (spawns a cada
  1,5–2,2 s com massa 1–3 e queda de 700 ms, torque `Σ peso × (x − apoio)`, apoio limitado a ±0,7
  via ponteiro ou setas/A/D, peso equilibrado por 1,8 s some e vale 50, desequilíbrio quando
  |torque| > 1,25 derruba os pesos e custa uma vida, 10 pts/s de sobrevivência, 60 s/manual) com
  **6 testes de unidade**; view `Balanca` (tábua 5:3 com viga inclinando pelo torque e ficando
  vermelha perto do limite, apoio em cunha acompanhando o ponteiro, pesos coloridos por massa
  caindo/pousando, flash/float de equilibrado e desequilíbrio, teclado contínuo, HUD pontos/
  equilibrados/tempo/recorde/vidas, overlays de início/fim com equilibrados/desequilíbrios/
  recorde, recompensa, bônus de recorde, perda idle/pending/charged/empty/waived/error,
  compartilhar e jogar de novo) com **3 testes de view** (apoio por ponteiro/teclado; equilibrar e
  encerrar com perda perdoada/bônus; 3 desequilíbrios com perda cobrada e reinício); mensagens
  `BalancaMessages` (sem travessões), som WebAudio, estilos `.balanca-*` com tokens e
  `prefers-reduced-motion`; suíte completa do DS com **3253 testes**, lint/typecheck/build/
  `test:dist` verdes.
- **Frontend (esta onda):** `ExperienciasGameId` + `balanca`, cartão no hub (tom `aim`) com link
  `/experiencias/balanca`, rota própria, página `ExperienciasBalancaPage` via
  `useExperienciaSessao("balanca")` (ranking/perfil), textos PT-BR, fixture
  `experiencias-balanca-smoke`; Playwright real cobre desktop (segue o centro de massa dos pesos
  e estabiliza o primeiro peso somando ≥50 sem erros, encerra e recebe 5 faíscas; depois joga de
  novo e sabota o apoio para 3 desequilíbrios, encerrando por erros com 3 faíscas devolvidas ao
  cofre) e mobile 390×844 (tábua cabe sem scroll, equilibra um peso e recebe a faísca sem perda);
  hub valida o cartão da Balança.

## Expansão Minigames 2.0 — plano para 20 jogos (2027-01-01)

Pedido do mantenedor: preservar os jogos atuais, fechar os 15 minigames e expandir para **20
jogos independentes** — 5 novos de longa duração (**Taverna Idle**, **Mina Infinita**, **Crônicas
de Énóis** RPG, **Última Fortaleza** tower defense, **Pescaria de Bolso**), melhorar
substancialmente os 13 existentes (Palavras com banco maior/dificuldade, Édraw, Gatos/Tetris sem
travar em rede, cosméticos/colecionáveis), hub 2.0 (categorias, favoritos, histórico, conquistas,
fichas com créditos/licenças, lojas próprias na carteira oficial) e integridade econômica
(1 faísca = 1.000 fagulhas, emissão x gasto contabilizados separadamente, orçamento de emissão
por jogo/período, antifraude, risco voluntário com confirmação, sem moeda/ledger paralelos).
O plano completo — auditoria real do código, desenho de cada jogo, assets Kenney CC0 verificados
e a fila de rodadas R1..R18+ — está em [`docs/minigames-2.0-plano.md`](minigames-2.0-plano.md).

## Evidências — Traço: desenhar rampa e guiar a bola (2027-01-01)

- **Backend #1509 (mergeado):** novo jogo `traco` no catálogo `Experiencia` (`maxScore 10000`,
  `goal 800`, `reward 5 faíscas`, `loss 1 faísca/bola perdida`, `maxMistakes 3`, duração
  2 s–120 s); plausibilidade `300 + 220 pts/s` em `scorePlausible`; `ExperienciasTests` com
  **25 testes verdes** (novo caso cobre pagamento, perda idempotente, salto grande recusado,
  perda perdoada ao bater a meta e erros inválidos).
- **Design system 0.57.4 (PR #596):** motor puro `lib/games/traco.ts` (sala 1 sempre
  sem obstáculos e cesta fixa em 0,78/0,72; salas seguintes com cesta sorteada e blocos longe do
  início/cesta; traço com passo mínimo 0,012, máximo 220 pontos e clamp na área; física em
  subpassos de 8 ms com gravidade 2,0, colisão círculo×segmento e círculo×AABB, quique leve nas
  paredes, cesta de raio 0,06 e repouso de 0,9 s como bola perdida; `beginTracoStroke`,
  `extendTracoStroke`, `clearTracoStroke`, `launchTraco`, `tickTraco`, `finishTraco`,
  `resultOfTraco`) com **8 testes de unidade** (sala 1 simples, traço/reinício/limites, soltar,
  rampa até a cesta em 8 seeds, 3 bolas perdidas, obstáculo, tempo/fim manual, geração
  determinística); view `Traco` (quadro quadrado com grade, marcador de início, cesta pulsante,
  obstáculos, traço em SVG, bola, flash/float de sala/bola perdida, HUD pontos/sala/tempo/
  recorde/vidas, botão Soltar a bola desabilitado sem traço, overlays de início/fim com salas/
  erros/recorde, recompensa, bônus de recorde, perda idle/pending/charged/empty/waived/error,
  compartilhar e jogar de novo) com **3 testes de view**; mensagens `TracoMessages` (sem
  travessões), som WebAudio, estilos `.traco-*` com tokens e `prefers-reduced-motion`; suíte
  completa do DS com **3264 testes**, lint/typecheck/build/`test:dist` verdes.
- **Frontend (esta onda):** `ExperienciasGameId` + `traco`, cartão no hub com link
  `/experiencias/traco`, rota própria, página `ExperienciasTracoPage` via
  `useExperienciaSessao("traco")` (ranking/perfil), textos PT-BR, fixture
  `experiencias-traco-smoke`; Playwright real cobre desktop (desenha a rampa até a cesta e soma
  200, desenha traço curto e solta com Espaço perdendo uma bola/vida, encerra, recebe 5 faíscas
  e perde 1 faísca, reinicia) e mobile 390×844 (quadro cabe sem scroll, desenha a rampa, encesta
  e recebe a faísca sem perda); hub valida o cartão do Traço.

## Evidências — Quebra-cabeça deslizante (2027-01-01)

- **Backend #1510 (mergeado):** novo jogo `quebra_cabeca` no catálogo `Experiencia`
  (`maxScore 10000`, `goal 800`, `reward 5 faíscas`, `loss 1 faísca/quadro estourado`,
  `maxMistakes 3`, duração 2 s–120 s); plausibilidade em `scorePlausible` exige placar múltiplo
  de 200 (200 por tabuleiro 3×3, 400 por 4×4) e teto `300 + 240 pts/s`; `ExperienciasTests` com
  **26 testes verdes** (catálogo, pagamento, perda idempotente, salto 5000 em 3 s recusado, placar
  850 fora da forma recusado, borda 800 em 3 s com perda perdoada, erros acima de 3 recusados).
- **Design system 0.57.5 (PR #597):** motor puro `lib/games/quebra-cabeca.ts` (RNG mulberry32
  injetável; quadros 1–2 3×3 valendo 200 e do 3º em diante 4×4 valendo 400; embaralhamento por
  caminhada de jogadas válidas a partir do resolvido, sem desfazer a anterior e nunca já
  resolvido; limite de 32 jogadas no 3×3 e 64 no 4×4; estourar o limite conta erro, troca o
  tabuleiro e encerra na 3ª falha; 90 s ou encerrar manual; `generateQuebraCabecaBoard`,
  `isQuebraCabecaSolved`, `startQuebraCabeca`, `slideQuebraCabeca`,
  `slideQuebraCabecaDirection`, `tickQuebraCabeca`, `finishQuebraCabeca`,
  `resultOfQuebraCabeca`) com **8 testes de unidade**; view `QuebraCabeca` (peças em botões
  acessíveis com foco e `aria-label`, espaço vazio, animação de peça movida/balanço em toque
  inválido, flash/float de quadro resolvido ou jogadas esgotadas, HUD pontos/quadro/tamanho/
  jogadas/limite/tempo/recorde/vidas, aviso de jogadas baixas, overlays de início/fim com
  quadros/erros/recorde, recompensa, bônus de recorde, perda idle/pending/charged/empty/waived/
  error, compartilhar e jogar de novo) com **4 testes de view** (BFS real pelo DOM, limite de
  jogadas, fim manual, tempo aos 90 s, três falhas); mensagens `QuebraCabecaMessages` (sem
  travessões), som WebAudio, estilos `.quebra-*` com tokens e `prefers-reduced-motion`; suíte
  completa do DS com **3276 testes**, lint/typecheck/build/`test:dist` verdes.
- **Frontend (esta onda):** `ExperienciasGameId` + `quebra_cabeca`, cartão no hub (tom `pairs`)
  com link `/experiencias/quebra_cabeca`, rota própria, página `ExperienciasQuebraCabecaPage`
  via `useExperienciaSessao("quebra_cabeca")` (ranking/perfil), textos PT-BR (categoria
  "Raciocínio"), fixture `experiencias-quebra-smoke`; Playwright real cobre desktop (setas do
  teclado ida e volta, resolve 3×3 + 3×3 + 4×4 até 800 com cliques reais no DOM usando tabuleiro
  determinístico, encerra e recebe 5 faíscas; reinicia e estoura o limite de jogadas do 1º
  quadro, encerra com 1 erro e perde 1 faísca) e mobile 390×844 (tabuleiro cabe sem scroll,
  resolve os três quadros até 800 e recebe a faísca sem perda); hub valida o cartão do
  Quebra-cabeça. **15 minigames no ar.**

## Evidências — R3 Palavras: banco de 1.000 respostas e rotação de dificuldade (2027-01-01)

- **Backend #1513:** banco principal de 5 letras ampliado de 290 para **1.000 respostas** em
  `dailygames/respostas-pt-br.tsv`. As 710 novas palavras foram selecionadas por frequência
  aproximada (`FrequencyWords pt_50k`, usada só na curadoria) entre as candidatas de 5 letras já
  presentes no léxico de palpites do br.ispell, com bloqueio de 30 termos impróprios, vulgares,
  nomes próprios e países. Dificuldade por faixa de frequência: 190 `FACIL`, 350 `MEDIO` e 170
  `DIFICIL`; distribuição final **252 FACIL / 537 MEDIO / 211 DIFICIL** e 1.000 respostas
  únicas no formato `[A-Z]{5}`.
- **Seleção diária:** ciclo determinístico de dificuldade (`FACIL, MEDIO, DIFICIL, MEDIO`),
  cada dificuldade percorre seu próprio ciclo embaralhado (tende a passar por todas as palavras
  daquela dificuldade) e o histórico de bloqueio sobe de 120 para **180 dias**, sem mudar o
  contrato nem os desafios já gravados.
- **Testes:** `DailyWordExpansionTests` (3 verdes, incluindo a nova prova de rotação de 12 dias),
  `DailyWordServiceTest` (4), `DailyWordAcheFacilTests` (5) e `DailyWordDoubleBetTests` (3) —
  **15 testes verdes** no recorte; `./mvnw -q -DskipTests compile` verde.
- **Docs:** `ATRIBUICAO.md` registra a metodologia/fonte de curadoria e `docs/EDRAW.md` atualiza
  o tamanho do banco e a regra de seleção.

## Evidências — R3 Édraw: fila de pintura otimista com retry e ferramentas mobile (2027-01-01)

- **Pintura não bloqueia mais na rede:** o `EdrawGame` agora usa uma fila sequencial própria
  (`EdrawPaintQueue` em `src/lib/edraw/paint-queue.ts`) em vez de mutação única que esperava a
  resposta para liberar o próximo traço. Cada pedido entra na fila com `requestId` idempotente,
  os pixels aparecem imediatamente no canvas (overlay otimista desenhado sobre os chunks) e a
  energia é debitada localmente enquanto o envio acontece.
- **Retry e resiliência:** falhas transitórias (rede/`TypeError`, timeout, 408, 429 e 5xx) são
  repetidas até 3 vezes com backoff `300/600/1.200/2.400 ms` (respeitando `Retry-After` em
  429, teto de 8 s); erros de contrato (4xx, como falta de energia) e o esgotamento de
  tentativas removem o lote otimista e mostram o erro, sem duplicar pixels no servidor.
- **Consistência:** sucesso aplica os pixels confirmados aos chunks via
  `applyEdrawPixelsToChunks`, atualiza a energia oficial, invalida pixel/stats/ranking/histórico
  e só dispara o toast de sucesso quando a fila esvazia (sem spam em rajadas). Desfazer fica
  desabilitado enquanto há envio pendente ("Aguardando envio…"); o limite da fila é 16 lotes e
  a checagem de energia considera o custo dos lotes ainda não confirmados.
- **Mobile e clareza:** status ao vivo (`Tudo salvo no canvas` / `Enviando N pinturas…` /
  `Sem conexão: tentando de novo…`) com `aria-live` e indicador visual, presente tanto na
  barra normal quanto no fullscreen; alvos de toque de cores, pincéis, conta-gotas e ações
  sobem para 40–44 px no mobile (`sm:` mantém o tamanho compacto no desktop) e os botões de
  pintar/desfazer usam altura de 44 px no celular.
- **Testes:** `src/lib/edraw/paint-queue.test.ts` com **7 testes** (classificação de erro e
  backoff, aplicação de pixels/chunks e última cor pendente, envio sequencial sem bloquear
  novos lotes, retry com sucesso, erro de contrato sem retry, limite de tentativas/fila e
  descarte após destruir). `src/lib/edraw/` + `edraw-page.test.tsx`: **18 testes verdes**;
  lint, typecheck e build verdes.

## Evidências — R3 auditoria do Gatos (envio assíncrono e estados explícitos) (2027-01-01)

- **Auditoria:** o motor `lib/games/gatos.ts` é puro (nenhuma chamada de rede); a view
  `Gatos` só chama `onRunFinished` uma vez ao terminar a partida e não aguarda a resposta para
  liberar a tela final, pausa, compartilhar ou jogar de novo. O envio fica no
  `useExperienciaSessao`: `handleRunFinished` registra recorde local na hora, marca
  `reward: pending` e dispara `rodada` + `resultado` em background com `runId` idempotente;
  falha vira `reward: error` com botão **Tentar de novo** que reenvia o mesmo payload/`runId`;
  começar outra partida limpa o estado e ignora respostas antigas por `epoch`/`runId`.
- **Prova real em Playwright (`Gatos — envio assíncrono do resultado`):** o teste segura o
  `POST /experiencias/resultado` e confirma que a tela final aparece na hora com
  "Registrando sua partida…" e controles habilitados (Jogar de novo/Compartilhar); libera então
  um 503, verifica o estado de erro na recompensa e na perda e clica em **Tentar de novo**; o
  retry envia o mesmo `runId` e recupera a faísca ("Você ganhou 5 faíscas!") sem erros de página.
- **Cobertura existente do Gatos mantida:** 3 testes Playwright do jogo (desktop com pontuação,
  fala, pausa, 3 fugas, recompensa/perda/reinício; mobile 390×844; competitividade com perda
  perdoada e bônus de recorde) e testes de motor/view no DS.

## Evidências — R4 Hub 2.0 (fatia 1): categorias e favoritos (2027-01-01)

- **Design system 0.57.6 (PR #598):** `ExperienciasHub` ganha barra de filtros acessível
  (`Todas`, `Favoritos` quando há callback/favoritos e uma pílula por categoria dos cartões),
  filtro local com estado vazio no filtro de favoritos, botão de estrela por cartão
  (`aria-pressed`, `aria-label` favoritar/remover, `data-testid`), favoritos primeiro na lista
  completa e cartão continua navegável (botão fora do `AppLink`). Novas props opcionais
  `favorites`/`onToggleFavorite` mantêm compatibilidade; novas mensagens PT-BR no
  `ExperienciasHubMessages`; 3 testes novos de view (filtro por categoria, estrela/favoritos
  primeiro/filtro, estado vazio) + 2 antigos; suíte completa do DS com 3279 testes, lint,
  typecheck, build e `test:dist` verdes.
- **Frontend:** store local `enois-experiencias-v2` ganha `favorites` persistido e
  `toggleFavorite` (sem duplicar; estado antigo sem a chave continua hidratando com lista vazia);
  `ExperienciasHubPage` passa favoritos e alterna via `isExperienciasGameId`; teste do store
  cobre alternar/persistir; Playwright do hub valida filtro por `Raciocínio`, favoritar `Traço`
  sem navegar, filtro `Favoritos` mostrando só o favorito, voltar para `Todas` e a navegação
  para o jogo.

## Evidências — R4 Hub 2.0 (fatia 2): últimas partidas e indicadores de recompensa/risco (2027-01-01)

- **Design system 0.57.7 (PR #599):** `ExperienciasHub` ganha a seção **Últimas partidas**
  (prop opcional `history?: readonly ExperienciasHubHistoryEntry[]`, tipo exportado no
  `domain`; cada item é um link com jogo, placar e data/hora formatados pelo app, antes dos
  filtros) e chips opcionais nos cartões (`rewardLabel`, `riskLabel`, `riskFree`) com visual
  âmbar para prêmio, rosa para risco e esmeralda para jogo sem risco. Novas mensagens
  `historyTitle`/`historyScore` em PT-BR; **3 testes novos** de view (histórico com
  jogo/placar/data/link e ordem, seção oculta quando vazia, chips de recompensa/risco/sem
  risco) somados aos 5 do hub; suíte completa do DS com **3282 testes**, lint, typecheck,
  build e `test:dist` verdes.
- **Frontend:** store `enois-experiencias-v2` ganha `history` persistido (até 20 partidas
  recentes com jogo, placar e horário) e `recordPlay`, chamado uma vez por partida em
  `useExperienciaSessao.handleRunFinished` (retry do mesmo resultado não duplica histórico).
  O hub busca `GET /experiencias/regras` para mostrar **Prêmio: X · meta Y** e
  **Risco: X por erro** ou **Sem risco de faíscas** em cada cartão, e exibe as 4 últimas
  partidas no topo. Teste do store cobre ordem, teto de 20 e persistência; Playwright do hub
  valida "Últimas partidas" com `Eco · 300 pontos`, link, chips de prêmio/risco/sem risco,
  filtros, favoritos e navegação (com `/api/experiencias/regras` mockado).

## Evidências — R4 Hub 2.0 (fatia 3): ficha do jogo com créditos e licenças (2027-01-01)

- **Design system 0.57.8 (PR #600):** nova view `ExperienciasFicha` com "Sobre o jogo"
  (título + categoria), "Como jogar e ganhar", blocos opcionais de **Recompensa** e **Risco**
  (âmbar/rosa/esmeralda com selo de jogo sem risco) e **Créditos e licenças** com lista de
  créditos (`name`, `author`, `license`, `url` opcional, `resources`) para registrar pacote,
  autor, URL oficial, licença e recursos usados. Tipos `ExperienciasFichaCredit`/
  `ExperienciasFichaProps` exportados no `domain`; mensagens `ExperienciasFichaMessages` em
  PT-BR; 3 testes de view + copy. Ajuste de acessibilidade: o título da ficha é um parágrafo
  estilizado (não heading) para não duplicar o `h1` do jogo na árvore de acessibilidade;
  suíte completa do DS com **3285 testes**, lint, typecheck, build e `test:dist` verdes.
- **Frontend:** wrapper `ExperienciasGameFicha` liga textos do jogo + `cards.reward`/`risk`/
  `noRisk` + regras da sessão (`lossFree` novo no `useExperienciaSessao`) à ficha, presente
  nas **15 páginas de jogo**. Créditos atuais (verdadeiros): "Minigames do Énóis — Autoria
  própria — Ilustrações vetoriais em SVG/CSS e sons sintetizados em WebAudio, sem assets
  externos." (Os 15 minigames não usam sprites da Kenney; o crédito obrigatório da Kenney fica
  reservado aos jogos/áreas que realmente usarem assets CC0 dela — nada de atribuir assets
  próprios a terceiros.) Teste do wrapper cobre jogo com risco e Na Mosca sem risco/regras
  ainda carregando; Playwright do Eco valida a ficha com prêmio/risco/créditos, e asserções
  antigas de taxa de risco ficaram escopadas (`.first()`) porque o texto agora aparece também
  na ficha.

## Evidências — R4 Hub 2.0 (fatia 4): saldo de Faíscas no hub (2027-01-02)

- **Design system 0.57.9 (PR #601):** `ExperienciasHub` aceita `balanceLabel`/`balanceHref`
  opcionais e mostra o saldo no cabeçalho em pílula âmbar com ícone de carteira; com href vira
  `AppLink` para a carteira (com texto acessível "Abrir carteira" em `sr-only`) e sem href é um
  `span`. Novas mensagens `balanceTitle`/`balanceOpen`; 2 testes novos de view (link e sem link/
  omitido); suíte completa do DS com **3287 testes**, lint, typecheck, build e `test:dist` verdes.
- **Frontend:** hub consulta `GET /carteira` quando a pessoa tem sessão (`queryKey ["carteira"]`,
  cache de 30 s) e exibe `formatFaisca(wallet.balance)` com link para `/carteira`;
  `useExperienciaSessao` invalida `["carteira"]` ao registrar resultado para o saldo atualizar
  ao voltar ao hub. Playwright do hub mocka `/api/carteira` e valida saldo "12 faíscas 345
  fagulhas", link `/carteira` e texto acessível.

## Evidências — R4 Hub 2.0 (fatia 5): base de conquistas compartilhada (2027-01-02)

- **Backend #1514 (mergeado):** migração aditiva/idempotente `V432__experiencia_achievements.sql`
  (`experiencia_achievements (user_id, code, game, achieved_at)`, PK por pessoa/código/jogo,
  pronta para conquistas globais e futuras por jogo) e `ExperienciasAchievementsService` com
  catálogo de 5 conquistas compartilhadas: `PRIMEIRA_PARTIDA` (1ª rodada validada),
  `PRIMEIRA_META` (bateu a meta), `EXPLORADOR` (5 jogos diferentes), `META_EM_TRES` (meta em 3
  jogos) e `DEZ_PARTIDAS` (10 rodadas validadas). A avaliação roda no envio do resultado, é
  idempotente (retry não duplica linhas) e o endpoint autenticado `GET /experiencias/conquistas`
  devolve `{ unlocked, total, items: [{ code, unlocked, achievedAt }] }` sem expor outras contas.
  Controller com 589 linhas (lógica extraída para o serviço). `ExperienciasTests` com **27
  testes verdes** (401 sem sessão, catálogo inicial, liberação progressiva, retry idempotente e
  isolamento entre contas).
- **Design system 0.58.0 (PR #602):** `ExperienciasHub` ganha a seção **Conquistas** (prop
  opcional `achievements` com `ExperienciasHubAchievement` exportado no `domain`), entre as
  últimas partidas e os filtros, com progresso "X de Y", troféu/cadeado, estado
  "Conquistada"/"Bloqueada" e data opcional; mensagens PT-BR novas; **3 testes novos de view**;
  suíte completa do DS com **3290 testes**, lint, typecheck, build e `test:dist` verdes.
- **Frontend:** `experienciasApi.achievements()` + tipos da resposta; textos dos 5 códigos em
  `texts.ts`; hub consulta `GET /experiencias/conquistas` quando há sessão, mostra progresso e
  itens com data via `dataHora`, e `useExperienciaSessao` invalida `["experiencias","conquistas"]`
  ao registrar resultado. Teste da API atualizado e Playwright do hub mocka a rota e valida
  "1 de 2", `PRIMEIRA_PARTIDA` conquistada com "Conquistada" e `PRIMEIRA_META` bloqueada.
  **R4 — Hub 2.0 concluído** (categorias/favoritos, últimas partidas/indicadores, ficha com
  créditos, saldo e conquistas).
- **Flakiness de Playwright corrigida:** o helper `steerLabirinto` passou a bloquear a saída no
  BFS quando o alvo é estrela/buraco (antes a bola podia atravessar a saída e completar a sala
  em vez de cair no buraco) e, quando o alvo só é alcançável atrás da saída naquela sala,
  atravessa a saída para tentar na sala seguinte. 4 execuções seguidas verdes do Labirinto +
  suíte completa 39/39.

## Evidências — R5: fundações dos jogos persistentes (2027-01-02)

- **Backend #1516 (mergeado, deploy QA success):** migrações aditivas/idempotentes
  `V433__experiencia_persistent_states.sql` e `V434__experiencia_emissions.sql`; estado persistente
  JSON por pessoa/jogo (`taverna`, `mina`, `cronicas`, `fortaleza`, `pescaria`) com concorrência
  otimista (`GET/PUT /experiencias/{game}/estado`, `409 EXPERIENCIA_ESTADO_CONFLITO`, limite
  32 KB, `400` para jogo/payload inválido); orçamento de emissão idempotente por ref via ledger
  oficial (`CoinService.reward` + `experiencia_emissions`, tetos 10 faíscas/dia e 40/semana por
  jogador/jogo, 2.000/dia globais por jogo, 10/concessão, `429 EXPERIENCIA_ORCAMENTO_ESGOTADO`,
  trava por jogo com `SELECT ... FOR UPDATE`); loja cosmética com catálogo fechado de 5 itens e
  compra via `CoinService.purchase` (posse derivada do ledger, retry idempotente, `400
  INSUFFICIENT_SPARKS`, `404 EXPERIENCIA_COSMETICO_DESCONHECIDO`). `ExperienciaFoundationTests`
  (3 testes verdes) + `docs/EXPERIENCIAS.md` com os contratos. **R5 concluído.**

## Evidências — R6 (fatia backend): Taverna Idle (2027-01-02)

- **Backend #1517 (mergeado):** `TavernaIdleService` + `TavernaIdleController` sobre o estado
  persistente do R5 (game `taverna`), com relógio só do servidor: `GET /experiencias/taverna`
  cria o estado na primeira leitura (v1) e devolve prévia do tick sem gravar; `POST .../melhorar`
  (mesas/cozinha/adega), `POST .../contratar` (criado/cozinheira/bardo com requisitos) e
  `POST .../resgatar` (objetivos diários de 2+2+1 faíscas pagos por `ExperienciaEmissionService`
  com ref idempotente por dia/objetivo, teto de 8 h offline, virada de dia em
  `America/Sao_Paulo`, `400/409/429` específicos). `TavernaIdleTests` com **5 testes verdes**
  (relógio mutável no contexto Spring; regressão 27+3 verde). Próxima fatia: motor/view/assets
  no DS, página/rota no frontend, loja cosmética e Playwright (R6–R7).

## Evidências — Correção do ranking do Palavras (Dobrar aposta) (2027-01-02)

- **Diagnóstico:** a classificação do dia usa só a palavra principal (`daily_word_guesses`):
  vitórias `WON` sem `integrity_flag`, por menor número de tentativas, depois menor
  `completed_at` do servidor, depois `username` e `user_id`. O **Dobrar aposta** grava tentativas
  e horário em `daily_word_double_guesses`, nunca altera tentativas/`completed_at` da palavra
  principal: vencer marca `double_bonus` e dobra o prêmio (selo "Dobrou a aposta" no ranking);
  perder muda a sessão principal para `LOST` e tira do ranking/prêmio; quem não joga ou não
  termina mantém posição/prêmio normais. A notificação de fechamento (D+2) usa a mesma ordem,
  contando posições só entre contas elegíveis (verificadas e estabelecidas), o que só melhora a
  posição em relação ao ranking público. O relato "1º → 9º" é consistente com a regra quando 8
  contas elegíveis concluíram depois com menos tentativas (ou empate anterior); se a pessoa
  tivesse perdido o duetto, não receberia prêmio/notificação. Não havia inversão na ordenação.
- **Inconsistências reais corrigidas:** (1) o leaderboard exibido era sempre de `today()`,
  inclusive ao olhar/retomar o desafio de ontem, podendo divergir do dia da notificação;
  (2) `leaderboard()` e `payoutOrder()` duplicavam o SQL de ordenação. **Backend #1518
  (mergeado):** `ranked(day)` como fonte única para `leaderboard(date)` e `payoutOrder(day)`,
  parâmetro `date` opcional no `GET /daily-games/words/leaderboard` (hoje por padrão; passado
  para histórico; futuro → `400 INVALID_CHALLENGE_DATE`), desempate final por `user_id`;
  `DailyWordRankingTests` com **7 testes** (relato 1º→9º com prêmio dobrado e notificação 9º,
  duetto vencido/perdido, não participantes/duetto em andamento, ranking por data/retomada,
  empate determinístico, fechamento repetido idempotente) + regressão diária 32 testes verdes.
  **Frontend #1670 (mergeado, CI completo success):** `dailyWordsApi.leaderboard(date?)`, query
  por data do desafio exibido (`["daily-games","words","leaderboard",<data|pending>]`), testes de
  API e de troca hoje/ontem no componente (28 testes relacionados verdes).

## Evidências — R6 Taverna Idle no DS (0.58.1) e correções de flakes (2027-01-02)

- **Design system 0.58.1 (PR #603; RC `v0.68.0-rc.1`; release em 2027-01-02; lock
  `55e488ca` na `qa`):** motor puro `src/lib/games/taverna.ts` espelhando o backend (custos
  15×1,6^n / 40×1,7^n / 60×1,75^n, produção por nível, prévia do tick com teto offline de 8 h,
  avanço dos objetivos, regras de compra/contratação/resgate e mf→Faíscas) com 6 testes; view
  `TavernaIdle` + `taverna-sections` (cena com sprites Kenney CC0 já existentes, ticker local
  de 1 s, recursos e taxas, aviso de teto offline, cartões de melhorias/funcionários/receitas/
  objetivos com estados pendente/máximo/bloqueado/resgatado, erro de ação, links de
  voltar/carteira, som WebAudio mutável, loading/erro/retry, 390 px) com 4 testes de view;
  mensagens pt-BR `tavernaMessages` (nomes/descrições dos 13 itens), tipos um por arquivo em
  `src/types/domain/games/taverna-*`, exports em `domain/games` e story `Taverna`; suíte
  completa do DS com **3300 testes** (10 novos), lint, typecheck, regras, build, `test:dist`,
  pacote e build-storybook verdes.
- **Flakes corrigidos (frontend #1672, merge `3b465be7`, deploy QA success):** o smoke do
  **Pula** tinha piso de 60 pontos para 3 tropeços, mas o 3º tropeço pode ocorrer perto de
  5,5 s (10 pts/s) e o placar final oscilava (57); piso ajustado para 40. O teste da tela
  **Rede cooperativa** clicava em "Desativar" enquanto a mutação de ativação ainda o deixava
  `disabled`; agora espera o botão ficar habilitado antes de clicar. Playwright do Pula 2×
  verde local e CI completo do frontend verde.

## Evidências — R6 Taverna Idle no frontend (2027-01-02)

- **Frontend (PR desta onda):** `ExperienciasTavernaPage` + rota protegida `/experiencias/taverna`
  (`requireAuth`, `PROTECTED_ROUTES`), API `experienciasApi.taverna` (`state`/`improve`/`hire`/
  `claim` com `expectedVersion`), tradução dos erros do backend (`tavernaActionErrorMessage`),
  carteira (`/carteira`) exibida no cabeçalho e invalidada no resgate, som persistido no store,
  cartão "Taverna Idle" (categoria Gerenciamento, "Objetivos diários · até 5 faíscas/dia", sem
  risco) no hub com favorito, textos pt-BR e `ExperienciasGameId` com `taverna`.
- **Testes:** 2 testes unitários da página (melhoria com versão + resgate/carteira + orçamento
  esgotado), 7 de mensagens de erro, API/catálogo atualizados (suíte **3057 testes** verdes, 519
  arquivos); Playwright real desktop (melhora → contrata → resgata → carteira atualizada, com
  payloads `expectedVersion` corretos) e mobile 390×844 (sem overflow, aviso offline, bloqueios
  e conflito 409 com recarga); hub valida o cartão da Taverna. Build, lint, typecheck, regras e
  scripts verdes.
- **Pendências R6–R7:** UI da loja cosmética própria da Taverna (o backend do R5 já tem catálogo
  e compra na carteira oficial) e polimento de gameplay; depois **Mina Infinita** (R8–R9).

## Evidências — R6–R7 Loja cosmética da Taverna (2027-01-02)

- **Design system 0.58.2 (PR #604; RC `v0.69.0-rc.1`; lock `b6ea684e` na `qa`):** nova view
  reutilizável `ExperienciasLoja` (título/subtítulo, link e saldo da carteira, banners de
  erro/sucesso, estados loading/erro+retry/vazio, cartões com nome/descrição/preço, selo
  `Seu`/`Adquirido`, botão de compra desabilitado quando já possui ou há compra pendente
  (`Comprando…`) e aviso de que é só cosmético) com mensagens pt-BR `experienciasLojaMessages`,
  tipos `ExperienciasLojaItem`/`ExperienciasLojaProps`, story `Loja` e 3 testes de view; suíte
  completa do DS com **3303 testes** verdes e todos os gates de CI.
- **Frontend:** `experienciasApi.loja` (`catalog`, `owned`, `buy`), tipos do catálogo/posse/compra,
  tradução de erros (`lojaErrorMessage`: `INSUFFICIENT_SPARKS`, cosmético desconhecido, 401/403,
  fallback) e seção da loja na página `/experiencias/taverna` mostrando só itens do jogo já
  lançado (Taverna), com compra na carteira oficial, atualização otimista da posse, invalidação
  de `["carteira"]` e mensagens de sucesso (`Você adquiriu Balcão de Carvalho!`). Testes de API,
  erro e página (item visível, itens de jogos futuros filtrados, compra, saldo insuficiente);
  Playwright real desktop compra o cosmético e vê o saldo cair de 52 para 37 faíscas, e mobile
  390×844 recebe o erro de saldo insuficiente sem overflow. Suíte completa **3057+** testes e
  Playwright verdes.
- **R6–R7 concluído:** Taverna Idle com backend validado no servidor, DS 0.58.2, página, hub,
  loja cosmética na carteira oficial e Playwright desktop/mobile.

## Evidências — R8 backend: Mina Infinita (2027-01-02)

- **Backend #1519 (mergeado):** `MinaIdleCatalogo` + `MinaIdleService` +
  `MinaIdleController` sobre `experiencia_persistent_states` (game `mina`, concorrência otimista
  pela versão). `GET /experiencias/mina` cria o estado na primeira leitura (v1) e devolve prévia do
  tick sem gravar; ações `POST /minerar` (1..25 cliques), `/melhorar` (picareta 1→20
  15×1,55^nível; aprendiz 0→25 30×1,55^nível +180/h; duende 0→15 exige profundidade ≥ 5
  300×1,65^nível +720/h; forja 0→10 custo em cristais nível+1 +25%), `/escavar` (custo
  20×1,32^(profundidade−1) até 50; chefe a cada 5 andares com `chefeHp = 25×profundidade`),
  `/golpear` (dano cliques×poderPorClique; chefe vencido dá cristais `1+profundidade/10` e relíquia
  `reliquia_<profundidade>`, +5% cada), `/resgatar` (marcos `profundidade_5` 2 faíscas,
  `profundidade_10` 3 e `profundidade_20` 5 via `ExperienciaEmissionService`, ref idempotente
  `marco:<id>`, retry `alreadyGranted`). Produção automática com resto em ms e teto offline de 8 h;
  minério e cristais são recursos internos não convertíveis; Faíscas só pelos marcos dentro do
  orçamento oficial (429 sem gravar). `MinaIdleTests` com **5 testes verdes** (estado/cliques/
  melhoria/offline, chefe/relíquia/forja/bloqueio do duende, marcos com orçamento apertado,
  401/400/409 e concorrência otimista); regressão Taverna 5 + Fundações 3 verde; contrato em
  `docs/EXPERIENCIAS.md`. **Próximo:** DS da Mina (motor puro/view/assets/mensagens), depois
  frontend/Playwright (R8–R9).

## Evidências — R8–R9 Mina Infinita (2027-01-02)

- **Design system 0.58.3 (PR #605; RC `v0.70.0-rc.1`; lock `8bb1a07f` na `qa`):** motor puro
  `src/lib/games/mina.ts` (custos 15×1,55^n / 30×1,55^n / 300×1,65^n, forja em cristais
  nível+1, profundidade 20×1,32^(n−1), chefe 25×profundidade, cristais `1+profundidade/10`,
  relíquias +5% e forja +25% no percentual, prévia offline 8 h, vida/cliques do chefe) com 4
  testes; view `MinaIdle` + `mina-sections` (rocha clicável com ganho flutuante, cartões de
  minério/cristais/profundidade, chefe com barra de dureza e golpe, escavar com custo/bloqueio,
  relíquias, melhorias picareta/aprendiz/duende/forja, marcos com resgate, som WebAudio mutável,
  sprites Kenney CC0 já existentes, 390 px, loading/erro/retry) com 4 testes; mensagens pt-BR
  `minaMessages`, tipos um por arquivo, exports e story `Mina`; suíte completa do DS com **3311
  testes** verdes.
- **Frontend:** `experienciasApi.mina` (`state`/`mine`/`hitBoss`/`improve`/`dig`/`claim`), tipo do
  resgate, `minaActionErrorMessage` cobrindo todos os códigos `MINA_*` + orçamento/conflito,
  fila de cliques em lote (até 25 por requisição, com `expectedVersion` sequencial) para minerar
  e golpear, ações versionadas de melhoria/escavação/resgate com carteira invalidada, rota
  protegida `/experiencias/mina`, cartão "Mina Infinita" no hub (Clicker, "Marcos de
  profundidade · até 10 faíscas", sem risco), textos pt-BR e loja cosmética filtrada para a Mina
  ("Picareta Dourada", 20 faíscas). Testes de API/erro/página (fila em lote, chefe/relíquia,
  resgate/carteira, compra, orçamento esgotado) e Playwright real desktop (cliques em lote,
  melhoria, escavar, chefe/relíquia, marco/carteira, cosmético) e mobile 390×844 (mineração,
  erro de minério, bloqueio do duende, cosmético já adquirido). **R8–R9 concluído.**

## Evidências — R10 backend: Crônicas de Énóis (2027-01-02)

- **Backend #1520 (mergeado, `65c5d751`):** `CronicasCatalogo` + `CronicasRpgService` +
  `CronicasController` sobre `experiencia_persistent_states` (game `cronicas`, concorrência
  otimista pela versão; sem migração nova, reusa V433/V434). `GET /experiencias/cronicas` cria o
  documento na primeira leitura (v1, ainda sem classe) e devolve `classe` (`guerreiro`/
  `arcanista`/`ladino`), `nivel`/`xp`/`pontosAtributo`, atributos, `hp`/`mp`/derivados, `ouro`,
  equipamento, inventário, habilidades, zonas, expedição, veneno, missões, conquistas, receitas,
  loja e diária. Ações: `POST /iniciar`, `/atributo`, `/expedicao/iniciar` (zona + `apostaOuro`
  opcional em ouro interno com `confirmarRisco` obrigatório), `/acao` (`atacar`, `habilidade`,
  `defender`, `item`, `fugir`), `/descansar`, `/equipar`, `/desequipar`, `/loja/comprar`,
  `/forjar`, `/missao/resgatar`, `/conquista/resgatar` e `/diaria/resgatar`.
- **Conteúdo:** 3 classes com habilidades próprias (`golpe_firme`, `faisca_arcana` ignora defesa/
  esquiva, `punhal_sombrio`); 4 zonas (`clareira` → `bosque` → `ruinas` → `forja`) com 2 monstros
  + chefe cada; 6 comportamentos com intenção visível (`basico`, `investida` com `carregando` e
  `golpe_pesado` ×1,8, `regenerador` curando 10% a cada 3º turno, `furia` ×1,5 abaixo de 50%,
  `venenoso` com 3 de dano por 2 turnos, `esquivo` 25%); crítico/esquiva por atributos, RNG
  xorshift64 persistido, loot por chance, XP/nível (cap 20) com ponto de atributo e restauração,
  derrota com meia vida e perda da aposta. 15 itens equipáveis/consumíveis (13 na loja em ouro
  interno), 11 materiais, 7 receitas de forja, 7 missões (4 principais + 3 secundárias) e resgate
  idempotente. `MinaIdleTests`/`TavernaIdleTests`/`ExperienciaFoundationTests` verdes na regressão.
- **Economia:** ouro/itens/materiais são internos e não convertíveis; risco opcional é em ouro
  interno (nunca Faíscas, nunca roleta paga). Faíscas só saem pelo `ExperienciaEmissionService`:
  conquistas de chefe (2+2+2+3 = 9 faíscas, ref `conquista:<id>`) e caçada diária (3 abates → 1
  faísca, ref `diaria:<AAAA-MM-DD>`, reset no fuso de São Paulo), teto de 10 faíscas/dia por
  jogador = soma exata; 429 não marca conquista nem grava. O cosmético da loja
  (`cronicas_estandarte_enoys`) já existe no catálogo do backend.
- **Testes:** `CronicasRpgTests` **5 testes verdes** (HTTP 401/400/409 + início/expedição/
  habilidade; combate completo vs chefe regenerador com nível/XP/loot/conquista e padrões
  investida/fúria/veneno/esquivo; inventário/equipamento/loja/forja/descanso/missões; risco
  opcional com fuga/aposta 2×/derrota/bloqueios; emissão com orçamento apertado, diária com
  virada de dia e concorrência otimista) + regressão Mina 5, Taverna 5 e Fundações 3; contrato
  completo em `enois-backend/docs/EXPERIENCIAS.md`; deploy da `qa` **success**. **Próximo:** DS e
  frontend da Crônicas de Énóis (R10–R12).

## Evidências — R10–R12 Crônicas de Énóis (2027-01-02)

- **Design system 0.58.4 (PR #606; RC `v0.71.0-rc.1`; lock `48fa318a` na `qa`):** motor puro
  `cronicas.ts` + `cronicas-eventos.ts` (3 classes com atributos-base e habilidades, curva de XP
  40 + 35×(nível−1), percentuais limitados, validação de aposta com `sem_aposta`/`ok`/
  `confirmacao`/`abaixo_minimo`/`acima_maximo`/`sem_ouro`, pagamento 2×, tons de intenção,
  comportamento/tipo/consumíveis, guarda de expedição e tradutor do log estruturado) com 4
  testes; view `CronicasRpg` + `cronicas-combat` + `cronicas-hub` (escolha de classe, ficha com
  XP/vida/mana/veneno/derivados/pontos de atributo, combate por turnos com intenção do inimigo,
  barra de vida, fúria/esquiva/chefe, ações Atacar/Habilidade/Defender/Consumíveis/Fugir e diário
  traduzido, acampamento com caçada diária, descanso, 4 zonas com bloqueio/chefe/aposta opcional
  em ouro com confirmação explícita, missões, conquistas de Faíscas, equipamento/mochila, forja e
  loja) com 5 testes; mensagens pt-BR `cronicasMessages`, 38 tipos um por arquivo, sons WebAudio
  mutáveis, sprites Kenney CC0, stories `Cronicas` e `CronicasCombate`; suíte completa do DS com
  **3320 testes** verdes.
- **Frontend:** `experienciasApi.cronicas` (13 endpoints versionados: state, start,
  spendAttribute, startExpedition, action, rest, equip, unequip, buy, craft, claimMission,
  claimAchievement, claimDaily), tipos de resgate de missão/emissão, `cronicasActionErrorMessage`
  cobrindo todos os códigos `CRONICAS_*`, conflito 409, orçamento 429, 401/403 e fallback; página
  `ExperienciasCronicasPage` com `expectedVersion` sequencial, carteira invalidada nos resgates e
  loja cosmética filtrada para as Crônicas (`cronicas_estandarte_enoys`, "Estandarte das
  Crônicas", 15 faíscas); rota protegida `/experiencias/cronicas` (`requireAuth` +
  `PROTECTED_ROUTES`); cartão "Crônicas de Énóis" no hub (RPG, "Conquistas e caçada diária · até
  10 faíscas/dia", "Sem risco de faíscas"); textos pt-BR em `texts.ts` e `cronicas` no catálogo
  `ExperienciasGameId`/`EXPERIENCIAS_GAME_IDS` (18). Testes de API, 27 de mensagens de erro e 4 de
  página (início de classe + atributo + aposta + combate com versões sequenciais; resgates de
  missão/conquista/diária + carteira + compra do cosmético; expedição sem aposta + conflito 409
  com recarga; orçamento esgotado) — 39 focados verdes; Playwright real desktop (inicia
  guerreiro, descansa, resgata missão/conquista/diária com carteira 50→52→53 faíscas, aposta 10
  com confirmação, ataca/defende/mata o slime virando Javali Bravo, foge e compra o Estandarte
  53→38 faíscas, conferindo `expectedVersion` 1..10) e mobile 390×844 (sem overflow, expedição
  sem aposta, conflito 409 com recarga, ataque e fuga). **R10–R12 concluído.**
- **Próximo:** **Última Fortaleza (R13–R15)** — torres/ondas/mapas → especializações/chefões/
  dificuldades → ranking/desafios/economia; depois **Pescaria de Bolso (R16–R17)** e auditoria dos
  20 jogos (R18+), aposentadoria Blocos/Labirinto antigos.

## Evidências — R13 backend: Última Fortaleza (2027-01-02)

- **Backend #1521 (mergeado, `b8e5322a`):** `FortalezaCatalogo` + `FortalezaService` +
  `FortalezaController` sobre `experiencia_persistent_states` (game `fortaleza`) e migração
  aditiva `V435__fortaleza_scores.sql` (`experiencia_fortaleza_scores` para o ranking por
  mapa/dificuldade). Endpoints: `GET /experiencias/fortaleza`, `POST /partida`,
  `/desafio/iniciar`, `/onda/iniciar`, `/torre`, `/torre/melhorar`, `/torre/especializar`,
  `/torre/vender`, `/abandonar`, `/conquista/resgatar`, `/desafio/resgatar` e
  `GET /ranking?mapa=&dificuldade=` público.
- **Conteúdo:** 3 mapas 9×9 com caminhos próprios (`vau_do_rio` 12 ondas / 20 vida / 120 ouro /
  `chefe_capitao`, `serpentina` 14/18/130/`chefe_colosso`, `ultima_muralha`
  15/16/140/`chefe_arquimago`) e 3 dificuldades (`facil`/`normal`/`dificil`); 4 torres com 3
  níveis e 2 especializações cada (`arqueira` dano único físico, `morteiro` área física, `gelo`
  dano mágico em área + lentidão, `estandarte` suporte de dano/cadência com teto de acúmulo),
  venda com 60% de reembolso e limite de 40 torres; 6 inimigos comuns (`batedor`, `soldado`,
  `espectral` imune a lentidão, `blindado`, `curandeiro` que cura aliados em raio, `brutamontes`)
  e 3 chefes (`chefe_capitao` invoca 2 batedores a 50% da vida, `chefe_colosso` blindado imune a
  lentidão, `chefe_arquimago` que cura aliados). Ondas determinísticas por
  mapa/dificuldade/onda/seed; simulação autoritativa em ticks de 100 ms (spawns, movimento,
  alcance/área, resistências, slow, auras de suporte, curas, invocação, vazamentos, abates e
  recompensas) com relatório e eventos (`abate`/`vazamento`/`cura`/`invocacao`) + bônus de
  vitória `vida × 30`.
- **Economia no orçamento oficial:** conquistas de campanha somando 7 faíscas
  (`conquista_onda_10` 1, vitórias por mapa 2+2+2, `conquista_lenda` 1) e desafio diário com
  entrada opcional de 1 faísca confirmada (`loseToTreasury`, ref diária idempotente) valendo
  prêmio de 2 faíscas (ref `desafio:<dia>`) só após vitória; treino grátis sem prêmio; retry não
  cobra nem paga de novo; virada de dia em São Paulo zera; máximo diário de 10 faíscas.
- **Testes:** `FortalezaTests` **5 verdes** (partida/torres/melhoria/especialização/venda/
  abandono + HTTP/401/400; ondas com vitória contra o chefe invocador, derrota com abates e
  ranking e onda intermediária; conquistas com emissão idempotente e orçamento 429; desafio
  diário com entrada/ledger/saldo/prêmio/virada de dia; concorrência otimista) + regressão Mina
  5, Taverna 5, Crônicas 5 e Fundações 3; contrato completo em
  `enois-backend/docs/EXPERIENCIAS.md`. O CI expôs e o PR corrigiu um flake real de concorrência
  no `RbuDistributor.closeDay` (lock reentrante por processo; `RbuFlowTests` 18 testes rodou 5×
  verde). **Próximo:** DS e frontend da Última Fortaleza (R13–R15).

## Evidências — R13–R15 Última Fortaleza (2027-01-02)

- **Backend #1521 (mergeado, `b8e5322a`, deploy QA success):** `FortalezaCatalogo` +
  `FortalezaService` + `FortalezaController` sobre `experiencia_persistent_states`
  (`game=fortaleza`) e migração aditiva `V435__fortaleza_scores.sql`
  (`experiencia_fortaleza_scores`). 3 mapas 9×9 com caminhos próprios e 3 dificuldades; 4 torres
  com 3 níveis e 2 especializações cada (arqueira dano único físico, morteiro área física, gelo
  dano mágico em área + lentidão, estandarte suporte de dano/cadência), venda com 60% e limite de
  40 torres; 6 inimigos comuns com resistências/comportamentos e 3 chefes (capitão invocador,
  colosso imune a lentidão, arquimago curandeiro); ondas determinísticas por
  mapa/dificuldade/onda/seed; simulação autoritativa em ticks de 100 ms com relatório/eventos e
  bônus de vitória `vida × 30`; ranking público por mapa/dificuldade. Economia: 7 faíscas em
  conquistas de campanha (uma vez por conta) e desafio diário com entrada opcional de 1 faísca
  confirmada (`loseToTreasury`, ref diária idempotente) e prêmio de 2 faíscas pelo orçamento
  oficial só após vitória. `FortalezaTests` 5 verdes + regressão 5/5/5/3; o PR também corrigiu o
  flake de concorrência do `RbuDistributor.closeDay` (lock reentrante; `RbuFlowTests` 5× verde).
  Contrato em `enois-backend/docs/EXPERIENCIAS.md`.
- **Design system 0.58.5 (PR #607; RC `v0.72.0-rc.1`; lock `c6876e6f` na `qa`) e 0.58.6 (PR
  #608; RC `v0.73.0-rc.1`; lock `dae76cd2`):** motor puro `fortaleza.ts` (catálogo de torres,
  validação de construção, alcance em décimos, percentuais, especializações, regras de
  entrada/prêmio do desafio, contagem de eventos) com 5 testes; view `FortalezaDefense` +
  `fortaleza-lobby` + `fortaleza-battle` + `fortaleza-report` (lobby com mapas/miniaturas do
  caminho, dificuldade, desafio grátis/pago com confirmação explícita, conquistas, último
  resultado e ranking; batalha com tabuleiro 9×9, paleta, seleção/alcance, melhorias,
  especializações, venda, iniciar onda, abandonar com confirmação e relatório traduzido) com 5
  testes; mensagens pt-BR `fortalezaMessages`, 31 tipos, sons WebAudio mutáveis, sprites Kenney
  CC0, stories `Fortaleza`/`FortalezaBatalha`; suíte completa do DS **3330 testes** verdes. O
  patch 0.58.6 corrigiu "pts pts" no ranking (formatação do número antes da mensagem).
- **Frontend:** `experienciasApi.fortaleza` (state, start, startChallenge, startWave,
  buildTower, upgradeTower, specializeTower, sellTower, abandon, claimAchievement,
  claimChallenge, ranking), tipos de onda/resgate, `fortalezaActionErrorMessage` cobrindo todos os
  códigos `FORTALEZA_*` + conflito 409, orçamento 429, 401/403 e fallback; página
  `ExperienciasFortalezaPage` com `expectedVersion` sequencial, relatório da última onda, carteira
  invalidada em resgates e na entrada paga do desafio, ranking consultado por mapa/dificuldade e
  loja cosmética filtrada ("Muralha Rubi", 15 faíscas); rota protegida `/experiencias/fortaleza`;
  cartão "Última Fortaleza" no hub (Estratégia, "Conquistas e desafio diário · até 9 faíscas/dia",
  "Risco opcional: 1 faísca no desafio diário"); `fortaleza` no catálogo (19 ids). Testes de API,
  22 de mensagens de erro e 4 de página (campanha/torre/melhoria/onda/relatório/abandono; desafio
  pago confirmado + ranking por dificuldade + cosmético; resgate de conquista e prêmio com
  carteira; saldo insuficiente e conflito com recarga) — 36 focados verdes; Playwright real
  desktop (campanha até vitória em 2 ondas, construção/melhoria, relatório, conquista, ranking
  sem "pts pts", desafio pago com confirmação e carteira 50→52→51→53, prêmio e cosmético
  53→38 faíscas, `expectedVersion` 1..9) e mobile 390×844 (sem overflow, erro de ouro com
  recarga, derrota, reinício e abandono). **R13–R15 concluído.**
- **Próximo:** **Pescaria de Bolso (R16–R17)** — minigame de captura/coleção → locais/
  equipamentos/venda de capturas/ranking/conquistas (20 jogos); depois auditoria dos 20 (R18+) e
  aposentadoria Blocos/Labirinto antigos.

## Evidências — R16 backend: Pescaria de Bolso (2027-01-02)

- **Backend #1522 (mergeado, `fede70bb`, deploy QA success):** `PescariaCatalogo` +
  `PescariaService` + `PescariaController` sobre `experiencia_persistent_states`
  (`game=pescaria`) e migração aditiva `V436__pescaria_scores.sql`
  (`experiencia_pescaria_scores` para o ranking de coleção).
- **Jogo (verbo: fisgar e recolher):** `GET /experiencias/pescaria` (estado/view), `POST
  /arremessar` (sorteia vazio ou espécie do local pelo RNG persistido, rola tamanho e atraso
  de 650–1500 ms, devolve a janela de fisga pela força × linha), `POST /fisgar` (valida contra
  o relógio do servidor: cedo espanta, tarde escapa, dentro marca perfeito/bom e sorteia a
  zona de recolhimento com miolo perfeito), `POST /recolher` (posição 0..1000, plausibilidade
  de tempo, captura na zona com qualidade perfeita só se fisga + parada perfeitas; bônus de
  +25% valor mf, +50% conchas e +25% xp), `POST /abandonar` (cancela lance/expedição).
  **Conteúdo:** 3 locais (`lago_tranquilo` nível 1, `rio_serpentino` nível 3, `mare_profundo`
  nível 5), 12 espécies em 4 raridades (força 1–4, tamanho, xp, conchas, valor mf e pontos de
  coleção), níveis por xp `45×n×(n−1)/2` (teto 20), 9 equipamentos comprados com conchas
  internas (3 varas = largura da zona, 3 linhas = janela de fisga, 3 iscas = peso de
  raridade/chance de vazio) com compra idempotente, saco de 20 capturas, livro do colecionador
  e ranking público top 20 (`pontuacao = Σ(pontosBase + maiorCm)`).
- **Economia no orçamento oficial:** venda individual de capturas (`ExperienciaEmissionService`,
  ref `venda:<capturaId>`, idempotente com histórico de 100 vendas e 429 sem remover a
  captura), 5 conquistas do livro somando 6 faíscas (`conquista_primeira_pescaria`,
  `conquista_5_especies`, `conquista_10_especies`, `conquista_lendario` e
  `conquista_livro_completo`) e desafio diário do peixe lendário com 3 tentativas, entrada
  opcional de 1 faísca confirmada (`loseToTreasury`, ref diária idempotente, cobrada uma vez
  por dia) e prêmio de 2 faíscas (`desafio:<dia>`) só após vitória com entrada paga; treino
  grátis sem prêmio; retry não cobra nem paga de novo; virada de dia em São Paulo zera
  expedição/entrada/vitória/resgate e lance pendente.
- **Testes e documentação:** `PescariaTests` **5 verdes** (estado/HTTP/401/400 e ciclo
  arremessar→fisgar→recolher com cedo/tarde/captura perfeita/fora da zona/sem toque/abandono;
  catálogo, curvas, equipamentos e bloqueio de locais por nível; venda idempotente, ranking e
  conquistas com orçamento 429 em conquista e venda; desafio diário com treino grátis, entrada
  paga confirmada, 3 tentativas perdidas, vitória/premio idempotente, prática grátis e virada
  de dia; saco cheio e concorrência otimista) + regressão Fortaleza 5, Crônicas 5, Mina 5,
  Taverna 5 e Fundações 3. Contrato completo em `enois-backend/docs/EXPERIENCIAS.md`.
  **Próximo:** DS e frontend da Pescaria de Bolso (R16–R17).

## Evidências — Cenas 2D dos jogos persistentes (DS 0.58.7, 2027-01-02)

- **Design system 0.58.7 (PR #609; RC `v0.74.0-rc.1`; lock `13fd0647` na `qa`):** cenas em
  pixel-art com 61 sprites Kenney CC0 (`src/assets/kenney-pixel/`, licença e créditos no
  `LICENSE.md`; Roguelike/RPG pack, Roguelike Characters, Micro Roguelike transparente por
  flood-fill e Tiny Town) e tipo `KenneyPixelSprite`.
  - **Mina Infinita (`mina-cena`):** corte da caverna com paredes de pedra em tile, tocha com
    chama animada, pepitas, minerador com picareta que dá o golpe ao clicar, rocha de minério
    clicável (`mina-minerar`) com brilho e ganho flutuante (`mina-ganho`), chão de pedra e
    chefe orc (`rc-orc-boss`, `mina-chefe`) no card abaixo da cena; camadas escurecem com a
    profundidade.
  - **Taverna Idle (`taverna-cena`):** interior em corte com parede/piso de madeira, lareira
    acesa (maior a partir da cozinha nível 3) com brasa e fumaça, janela, lustre, tocha,
    estante, planta, balcão com taverneiro e caneca, mesas (`taverna-cena-mesa-1..3`) com
    clientes, barris (`taverna-cena-barril-1..4`) e equipe contratada visível
    (`taverna-cena-cozinheira`, `taverna-cena-bardo`, `taverna-cena-criado`).
  - **Crônicas de Énóis (`cronicas-cena`, `cronicas-cenario`):** palco de combate com cenário da
    zona (clareira/bosque/ruínas/forja), herói da classe, sprite do inimigo/chefe com aura e
    duas barras de vida; acampamento com herói e fogueira; retratos nas cartas de classe.
  - Mensagens novas `mina.sceneLabel(profundidade, comChefe)`,
    `cronicas.sceneLabel(classe, inimigo)` e `cronicas.campSceneLabel(classe, nivel)`; cenas com
    `role="img"`/`aria-label`, decoração `aria-hidden` e animações desligadas em
    `prefers-reduced-motion`. Testes de view novos (16 nos três jogos) e suíte DS **3333
    testes** verdes; QA visual em Chrome 820 px e 390 px sem overflow.
- **Retorno do mantenedor (2027-01-02):** as cenas estrearam no ar em 0.58.7, mas o retorno
  pede **personagens melhores** (os sprites 8×8 das Crônicas e os bonecos pequenos de
  Mina/Taverna ficaram pobres) e **cenas mais ricas** em Taverna e Mina. Próxima iteração:
  trocar os bonecos por modelos de personagem mais detalhados do Kenney e enriquecer os
  cenários.

## Evidências — Correção de colisão/movimento do Desvia e janela do Anzol (DS 0.58.8, 2027-01-02)

- **Design system 0.58.8 (PR #610; RC `v0.75.0-rc.1`; lock `08edad8e` na `qa`):**
  - **Desvia:** hitboxes circulares em pixels independentes do sprite e da largura da tela
    (nave 10 px, meteoro 11 px, rápido 8 px, estrela 14 px, folga de rasante 18 px), colisão
    2D em qualquer ângulo usando as dimensões reais da arena (fallback 500×460); antes a
    colisão era `dx <= 0,095` da largura (47,5 px no desktop contra sprites cujos raios somam
    33 px → batidas fantasmas, além de ignorar Y e o meteoro rápido menor).
  - **Movimento:** velocidade máxima 2,1 → **0,92 largura/s**, aceleração/desaceleração
    exponenciais (`tau` 55/40 ms) e integração trapezoidal, eixo vertical (setas ↑/↓ ou W/S)
    na faixa 0,55..0,92 com a mesma velocidade em px/s, ponteiro/toque em 2D, diagonal
    normalizada por √2, bordas e quadro limitado a 250 ms. Simulação em substeps de 8 ms com
    spawns agendados (mesmo resultado em 10/30/60/120 FPS).
  - **Dificuldade:** intervalo `max(360, 780 − 11·s)` ms (era `max(430, 920 − 10,5·s)`),
    velocidade `min(0,70, 0,34 + 0,0075·s)` alturas/s (era `min(0,62, 0,3 + 0,0065·s)`), rápido
    ×1,28 (era ×1,35) e deriva lateral em 30% dos meteoros após 14 s (bônus de rasante agora
    em 39 px normais/36 px rápidos; estrela pega em 24 px). Nova prop opcional
    `debugHitboxes` desenha as hitboxes (`desvia-hitbox-ship`/`desvia-hitbox-meteor`).
  - **Anzol (mesma classe):** janelas de fisga em pixels (`ANZOL_GOOD_WINDOW_PX = 38`,
    `ANZOL_PERFECT_WINDOW_PX = 14`, referência 500 px) e anel do anzol com 84 px fixos; antes
    as frações 0,085/0,032 cresciam com a tela (±54 px no desktop) contra o peixe de 48 px.
  - **Revisão dos demais jogos:** Na Mosca (arena quadrada, raios normalizados coerentes, folga
    a favor do jogador), Labirinto/Cesta/Traço/Pula (aspecto fixo + substeps + raios
    normalizados), Balança/Gatos/Ritmo/Pares/Circuito/Eco/Quebra-cabeça sem o problema. Risco
    residual registrado: Empilha/Na Mosca limitam `dt` a 120 ms e alguns jogos geram no máximo
    um spawn por quadro (cadência menor em FPS extremo, sem batida fantasma).
  - **Testes:** 29 focados verdes (Desvia 15 motor + 3 view; Anzol 7 motor + 2 view) e suíte DS
    **3340 testes**; Playwright real do Desvia e do Anzol ajustado (helper do Anzol agora
    compara a distância em pixels da arena, ≤30 px) e verde.

## Evidências — Cenas 2D ilustradas com Toon Characters (DS 0.58.9, 2027-01-02)

- **Retorno do mantenedor atendido:** após as cenas pixel-art 0.58.7, o mantenedor pediu cenas mais
  ricas em Taverna/Mina e modelos de personagem melhores no lugar dos sprites 8×8 das Crônicas.
  O **DS 0.58.9 (PR #611; RC `v0.76.0-rc.1`; lock `c288112b` na `qa`)** troca as três cenas por
  uma direção ilustrada/cartoon com **Toon Characters** (HD 192×256, poses de parado, conversa,
  ataque, comemoração), **Platformer Art Deluxe** (inimigos, gemas, moedas, cogumelos, plantas)
  e **Background Elements** (árvores, nuvens, sol, lua, castelo) — 110 sprites WebP novos em
  `src/assets/kenney-toon/` com `LICENSE.md`; os 61 sprites pixel antigos e o módulo
  `kenney-pixel-sprites` foram removidos por ficarem sem uso.
- **Taverna Idle:** salão com parede/piso de madeira, iluminação quente, janela com céu/nuvem/
  árvore e cortinas, lareira de tijolos com chamas/fumaça animadas (maior a partir da cozinha
  nível 3), lustre, prateleira de garrafas, bandeirinhas, tapete, balcão com taverneiro e canecas,
  mesas com clientes em modelos Toon, barris e equipe (cozinheira com panela, bardo com notas
  musicais, criado com bandeja); layout mobile ajustado para 390 px.
- **Mina Infinita:** caverna em camadas com teto recortado, gemas, morcego, tocha, trilho e
  carrinho; minerador Toon que troca para a pose de ataque/picareta no golpe; rocha de minério
  facetada com gemas, brilho e faíscas; chefe em modelo robô Toon com aura, mantendo barra/aria.
- **Crônicas de Énóis:** palco de combate ilustrado por zona (clareira/bosque com sol, nuvens,
  morros e árvores; ruínas com lua, castelo, colunas e chão de pedra; forja com bigorna, brasas e
  chão de terra), herói Toon da classe com pose de ataque, 12 inimigos/chefes do Platformer Art
  (chefe maior com aura) e duas barras de vida; acampamento ao entardecer com tenda, fogueira,
  árvores, nuvens, lua e herói; cartas de classe com retrato Toon 96 px em moldura (fim dos
  sprites 8×8). Créditos dos três jogos atualizados.
- **Estabilidade:** o teste instável `KofHtmlFrame > KOF_RESULTADO chega ao callback do chamador`
  (falhou na suíte completa porque `abrirConversa` só esperava um `setTimeout(0)` e o
  `crypto.subtle.digest` do runtime resolvia depois sob carga) passou a aguardar o `KOF_INICIAR`
  com `vi.waitFor` (até 3 s), sem afrouxar asserções. Suíte DS **3340 testes** verde; Playwright
  real de Taverna/Mina/Crônicas (desktop + mobile) **6/6 verde** com o novo build; QA visual em
  820 px e 390 px sem overflow.

## Próximo passo

1. ~~**Palavras:** teclado nativo + Ache Fácil~~ **entregue em 2027-01-01** (backend #1502, DS
   0.56.8, frontend desta onda).
2. ~~**R1 — Traço (14º minigame)**~~ **entregue em 2027-01-01** (backend #1509, DS 0.57.4,
   frontend #1657) e ~~**R2 — Quebra-cabeça deslizante (15º minigame)**~~ **entregue em
   2027-01-01** (backend #1510, DS 0.57.5, frontend #1658) — **15 jogos no ar**. **R3 —
   auditoria/melhorias dos 15** em andamento: ~~Palavras com banco de 1.000 respostas e rotação
   de dificuldade~~ **entregue em 2027-01-01** (backend #1513) e ~~Édraw com fila de pintura
   otimista, retry e ferramentas mobile~~ **entregue em 2027-01-01** (frontend desta onda).
   ~~Auditoria do Gatos/Tetris (envio assíncrono e estados pendente/erro/retry)~~
   **registrada em 2027-01-01** com prova real em Playwright. ~~**R4 — Hub 2.0**~~ **concluído
   em 2027-01-02**: filtros/favoritos (DS 0.57.6, frontend #1664), últimas partidas +
   indicadores de recompensa/risco (DS 0.57.7, frontend #1665), ficha do jogo com créditos e
   licenças (DS 0.57.8, frontend #1667), saldo de Faíscas (DS 0.57.9, frontend #1668) e base de
   conquistas compartilhada (backend #1514, DS 0.58.0, frontend desta onda).
   ~~**R5 — fundações de jogos persistentes + orçamento de emissão por jogo/período + loja
   cosmética com a carteira oficial**~~ **concluído em 2027-01-02** (backend #1516, docs
   `docs/EXPERIENCIAS.md`). **R6 — Taverna Idle** em andamento: backend entregue em 2027-01-02
   (#1517), design system 0.58.1 (#603: motor puro, view, mensagens, tipos e testes), frontend
   (#1674: tipos/API, página própria `/experiencias/taverna`, cartão no hub e Playwright) e
   loja cosmética (DS 0.58.2 #604 + UI na página com compra na carteira oficial) —
   **R6–R7 concluído em 2027-01-02**. **R8 — Mina Infinita** em andamento: backend entregue em
   2027-01-02 (#1519), design system 0.58.3 (#605: motor, view, mensagens e testes) e frontend
   desta onda (página, hub, loja e Playwright) — **R8–R9 concluído em 2027-01-02**. Próximo:
   **Crônicas de Énóis** (R10–R12) concluído em 2027-01-02: backend #1520 (`65c5d751`), design system 0.58.4 (#606) e frontend desta onda (página `/experiencias/cronicas`, hub, loja cosmética e Playwright desktop/mobile). **Última Fortaleza (R13–R15)** concluído em 2027-01-02: backend #1521 (`b8e5322a`), design system 0.58.5/0.58.6 (#607/#608) e frontend desta onda (página `/experiencias/fortaleza`, hub, loja cosmética e Playwright desktop/mobile). Próximo: **Pescaria de Bolso (R16–R17)** — backend entregue em 2027-01-02 (#1522, `fede70bb`); faltam design system e frontend/Playwright (20 jogos).
   Após os 20, executar a aposentadoria do Blocos e do Labirinto antigos no
   backend/dados/prêmios. **Trilha futura independente (depois do plano 20 jogos, sem alterar
   esta fila):** Universo Épranta + SparkleWar — briefing e rodadas em
   `docs/epranta-sparklewar-plano.md`.
3. Playtest do Gatos (peso das peças, linhas/combo, 3 fugas que limpam a torre, meta 600),
   do Pares com a prévia de 5 s, do Desvia e dos demais jogos com risco; ajustar só com evidência.
4. Endurecer a validação do ranking com replay determinístico (a seed já vem da rodada) se o
   ranking virar competitivo, e regras de abuso mais finas para além do teto de 80 rodadas/24 h.
