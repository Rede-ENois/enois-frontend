# Minigames 2.0 — plano de expansão para 20 jogos

**Estado verificado no código/commits em 2026-01-01** (não só no doc): frontend `qa` `e297c4c9`,
backend `qa` `f97d1e45`, design system `main` `0.57.3` (`f1007c1`). Este plano é a referência para
as próximas rodadas programadas; cada rodada atualiza o que entregou/faltou em
`docs/experiencias-interativas.md`.

## 1. O que existe hoje (auditoria real)

- **13 minigames no ar** em `/experiencias` (todos com backend + motor/view no DS + rota própria +
  Playwright real desktop/mobile + ranking/perfil + faíscas com risco e recompensa):
  1. Na Mosca (mirar/patar, sem perda), 2. Eco (memorizar sequência), 3. Empilha (timing de
     empilhar), 4. Ritmo (notas na batida), 5. Anzol (fisgar no tempo), 6. Desvia (desviar de
     meteoros), 7. Pares (memória 4×4 com prévia), 8. Gatos (peças-gato caindo, 700 falas, espelhar),
  2. Labirinto (inclinar tabuleiro), 10. Circuito (girar tubos), 11. Cesta (arremessar na cesta),
  3. Pula (saltar obstáculos), 13. Balança (equilibrar pesos).
- **Palavras e Édraw** são os dois destaques do topo do hub (jogos diários/colaborativos, fora da
  contagem dos 13 minigames). Palavras tem 3 modos (principal 5 letras, Dobrar Aposta, Ache Fácil
  4×7 letras) e hoje usa **290 respostas de 5 letras** e **5.427 palpites** (mais 1.200 respostas
  e 21.613 palpites de 7 letras do Ache Fácil).
- **Faltam 2 jogos para fechar os 15 planejados**: Traço (guiar bola desenhando) e Quebra-cabeça
  deslizante (sliding puzzle). Depois vêm os 5 novos (16–20) desta expansão.
- **Blocos/Tetris:** o antigo jogo diário "Blocos" (Tetris diário) está **oculto no front** e
  preservado no backend para aposentadoria futura. O jogo de peças que cai hoje é **Gatos**, cujo
  motor é puro e não espera rede para limpar linhas/enviar (o envio acontece só no fim da partida,
  via `useExperienciaSessao`); ainda assim, a auditoria vai garantir envio assíncrono sem travar a
  jogabilidade e estados explícitos de pendência/erro.
- **Economia da faísca (verificada no ledger):** 1 faísca = 1.000 fagulhas; todo valor é `long`
  em milésimos (`mf`), sem float. O ledger é único (`coin_entries`, com hash chain, `ref_id`,
  idempotência e `EmissionSource`); tipos distintos para emissão (`REWARD`), consumo/transferência
  (`PURCHASE`, `SALE`, `FEE_IN/OUT`, `ESCROW_*`, `TRANSFER_*`) e perda em jogo (`GAME_LOSS`).
  A cotação automática roda a cada 6 h (passo +8%/−5%, piso evolutivo de 5% do pico com mínimo
  R$ 0,01 e piso reforçado de R$ 0,10 por 30 dias ao encostar em R$ 1,00; estado em
  `coin_economy_state`, V431). Minigames pagam 5 faíscas por partida elegível, com teto de 80
  rodadas/24 h e perda de 1–2 faíscas por erro (devolvidas ao cofre).
- **Assets Kenney já no projeto:** o `@rede-enois/design-system` já guarda 50 sprites WebP
  derivados de 7 pacotes Kenney (Particle Pack, Foliage Sprites/Pack, Background Elements,
  Platformer Art Winter, Fish Pack, Smoke Particles) em `src/assets/kenney/`, com
  `LICENSE.md` (CC0 1.0 + créditos originais) e uso em cosméticos/banners. A landing já credita
  Kenney. A expansão amplia esse pipeline — não cria outro.
- **Arquitetura:** motor puro + view + mensagens + som em `@rede-enois/design-system`; frontend só
  orquestra rota, hub, carteira, sessão, ranking e perfil; backend valida regras, pontuação,
  duração, erros, idempotência por `runId` e paga/perde faíscas pelo ledger oficial. Playwright
  real cobre desktop e 390×844; automação de 20 em 20 min entrega/verifica uma onda por rodada.

## 2. Auditoria inicial e melhorias dos jogos existentes

Prioridade: corrigir o que dói de verdade (mobile, envio de rede, clareza, repetibilidade,
acessibilidade, performance), sem reescrever mecânicas que já funcionam.

| Jogo                    | Diagnóstico inicial                                                                                                               | Melhorias planejadas                                                                                                                                                                                                                                           |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Palavras**            | 290 respostas de 5 letras e 5.427 palpites; seleção diária determinística por data; Ache Fácil com banco próprio de 1.200/21.613. | Ampliar banco principal para ~1.000+ respostas de 5 letras e palpites (~15k+); níveis de dificuldade (comum/difícil/temático) e seleção menos previsível (rotação por dificuldade + histórico maior); mais variedade de partidas sem quebrar contratos atuais. |
| **Édraw**               | Já tem persistência/concorrência, energia regenerada pelo servidor, API de pintura e booster (ver `docs/EDRAW.md` do backend).    | Sincronização mais resiliente (otimista + fila de retry), ferramentas mais claras no mobile, preparar expansões (camadas/temas) sem tocar no contrato existente.                                                                                               |
| **Gatos (Tetris-like)** | Motor puro, limpeza de linhas local, envio só no fim; 7 gatos × 100 falas e espelhar. Antigo Blocos oculto (não reativar).        | Garantir que nenhuma ação/limpeza espere rede; envio assíncrono com estados pendente/erro/retry; interações/personas extras, cosméticos/colecionáveis (ex.: chapéus, ninhos) via loja da carteira oficial; metas de retenção (diárias/sequência).              |
| **Na Mosca**            | Clicker infinito sem perda; ótimo como jogo de entrada.                                                                           | Modo desafio opcional (entrada pequena e confirmada em faíscas), conquistas (combo, ouro, tiros), skins de mira/aparência cosmética.                                                                                                                           |
| **Eco**                 | Simon de 4 pads, 3 vidas, perda de 2 faíscas/erro.                                                                                | Sequências com timbre/velocidade progressivos, conquistas de nível, opção de acessibilidade (pads com símbolos), cosméticos de sons/cores.                                                                                                                     |
| **Empilha**             | Timing de blocos.                                                                                                                 | Novos temas de torre (visual), metas semanais, conquistas de altura/precisão, feedback de "quase".                                                                                                                                                             |
| **Ritmo**               | 4 faixas, notas na linha.                                                                                                         | Mais padrões/músicas sintetizadas, dificuldade progressiva, conquistas de combo/precisão; ajuste de latência/calibração.                                                                                                                                       |
| **Anzol**               | Fisgar peixes, evitar lixo.                                                                                                       | Livro de espécies/raridades (base para Pescaria), conquistas, variação de cenário, cosméticos de anzol.                                                                                                                                                        |
| **Desvia**              | Rota de 45 s desviando de meteoros.                                                                                               | Padrões de meteoros, conquistas de rasante, skins de nave cosméticas, modo desafio opcional.                                                                                                                                                                   |
| **Pares**               | Prévia de 5 s + erro visível 1 s.                                                                                                 | Dificuldade 4×4/5×4 opcional, temas de cartas, conquistas de tempo/perfeição.                                                                                                                                                                                  |
| **Labirinto**           | Tabuleiro 9×13, 3 vidas, salas progressivas.                                                                                      | Temas de labirinto, conquistas de salas/estrelas, modo diário com seed compartilhada.                                                                                                                                                                          |
| **Circuito**            | Quadro 4×4, curto-circuito, 3 vidas.                                                                                              | Quadros maiores em níveis avançados, conquistas de sequência, cosméticos de tubos/luzes.                                                                                                                                                                       |
| **Cesta**               | Arremesso por arrasto com cesta móvel.                                                                                            | Mais posições de cesta/vento, conquistas de bola limpa, skins de bola/quadra.                                                                                                                                                                                  |
| **Pula**                | Corrida com obstáculos, aves e moedas.                                                                                            | Novos biomas/velocidades, conquistas de distância/moedas, cosméticos de corredor.                                                                                                                                                                              |
| **Balança**             | Pesos caindo, apoio móvel, piso de torque.                                                                                        | Novos tipos de peso, conquistas de equilíbrio, temas de tábua.                                                                                                                                                                                                 |

Transversal aos 13: revisar estados de foco/teclado, contraste, alvos de toque ≥44 px, respeito a
`prefers-reduced-motion`, som mutável, textos PT-BR, envio de resultado fora do caminho crítico
(nunca travar gameplay esperando rede), flakiness de Playwright e performance mobile.

## 3. Novos jogos (16–20)

Cada jogo entrega backend próprio (estado/validação/limites/ranking), motor puro determinístico +
view/sons/assets/mensagens no DS, rota/página/hub no frontend, créditos de assets, testes de
unidade/view/API e Playwright real desktop + 390×844. Nada de placeholder ou botão sem função.

### 15º (fecha os 15) — Traço (guiar bola desenhando)

- **Verbo:** desenhar. O traço feito com dedo/mouse vira rampa/obstáculo e conduz a bola até o alvo.
- **Loop:** salas curtas com meta e obstáculos; bola cai por gravidade e colide com o traço; sala
  resolvida vale pontos; bola perdida/fora custa vida e faísca (modelo de risco padrão).
- **Próximo:** engine de segmentos + RNG seed, view SVG/canvas, 3 vidas, 60 s, ranking.

### 16º — Quebra-cabeça deslizante (fecha a fila dos 15)

- **Verbo:** deslizar peças. Tabuleiro 3×3/4×4 embaralhado por movimentos válidos; resolver antes
  do limite de movimentos/tempo do quadro vale pontos; estourar o limite custa vida/faísca.
- **Progressão:** peças temáticas (Kenney), tamanhos crescentes, recordes e conquistas.

### Jogo 16 — Taverna Idle

- **Gênero:** gerenciamento/progressão incremental persistente.
- **Mecânicas:** mesas, cozinha e instalações evolutivas; contratação de funcionários com
  características próprias; atendimento de aventureiros e clientes raros; receitas/produtos/
  serviços desbloqueáveis; reputação; geração de recursos ao longo do tempo; eventos e objetivos
  diários; árvore de melhorias.
- **Progressão offline:** validada no servidor (último timestamp salvo, teto de acúmulo, taxa
  máxima por hora, atualização atômica e idempotente; nada de confiar no relógio do cliente).
- **Economia:** recompensas limitadas e progressivas (orçamento diário/semanal por jogador e
  global), sem emissão ilimitada; loja própria só com cosméticos/decoração/itens de progressão
  equilibrados pagos na carteira oficial de Faíscas; sem loot box paga.
- **Assets Kenney (CC0, verificados):** Tiny Town, Fantasy Town Kit, Mini Characters,
  Fantasy UI Borders, RPG Audio; créditos na tela.

### Jogo 17 — Mina Infinita

- **Gênero:** clicker incremental de mineração.
- **Mecânicas:** clicar para minerar; minérios, cristais e recursos raros por profundidade;
  picaretas/equipamentos evolutivos; mineradores automáticos; novas profundidades; rochas
  especiais e chefões; relíquias e colecionáveis; multiplicadores, melhorias permanentes e
  conquistas. Evolução real nos primeiros minutos e no longo prazo.
- **Economia:** emissão controlada por marcos/conquistas (teto por período), minérios internos não
  são moeda paralela (não transferíveis; servem só à progressão do jogo); venda/loja de cosméticos
  ou recursos internos sem converter livremente em Faíscas; qualquer recompensa em Faíscas passa
  pelo orçamento e ledger oficiais.
- **Assets Kenney (CC0):** Tiny Dungeon, Pixel Platformer (e expansão Farm), Particle Pack,
  Interface Sounds; créditos na tela.

### Jogo 18 — Crônicas de Énóis

- **Gênero:** RPG de aventura com progressão individual persistente.
- **Mecânicas:** atributos, níveis e XP; inventário/equipamentos (armas, armaduras, acessórios,
  consumíveis); habilidades; exploração de mapas/masmorras; monstros com atributos e
  comportamentos próprios; chefões com mecânicas distintas; missões principais/secundárias;
  itens raros/colecionáveis; crafting; progressão persistente. Combate por turnos com decisão,
  estratégia e construção de personagem (não sequência de botões de recompensa).
- **Conteúdo inicial:** uma região explorável, expansível em ondas futuras (novas masmorras,
  receitas, chefões).
- **Economia:** recompensas por missões/chefões/objetivos com orçamento definido; loja de
  cosméticos/equipamentos equilibrados sem pay-to-win; risco opcional em expedições (entrada ou
  recursos da expedição explicitamente confirmados antes, nunca roleta paga).
- **Assets Kenney (CC0):** Tiny Dungeon, Roguelike/RPG Pack, Micro Roguelike, 1-Bit Pack,
  Fantasy UI Borders, RPG Audio; créditos na tela.

### Jogo 19 — Última Fortaleza

- **Gênero:** tower defense estratégico.
- **Mecânicas:** mapas com caminhos diferentes; ondas progressivas; torres com funções distintas
  (dano único, área, controle/lentidão, suporte/amplificação etc.); melhorias e especializações;
  tipos de inimigos com resistências/comportamentos; chefões; recursos obtidos durante a partida;
  modos de dificuldade; desafios especiais; ranking por desempenho.
- **Design:** cada torre precisa de utilidade estratégica própria e combinações viáveis, sem
  apenas escalar números.
- **Economia:** recompensa por desempenho (meta/ranking) com teto e orçamento; desafios especiais
  com entrada opcional em Faíscas e premiação transparente antes da confirmação; sem apostas
  aleatórias.
- **Assets Kenney (CC0):** Tower Defense (Top Down) / Tower Defense Kit, Tiny Battle,
  1-Bit Pack, UI Pack, Interface Sounds; créditos na tela.

### Jogo 20 — Pescaria de Bolso

- **Gênero:** pesca casual de habilidade e coleção.
- **Mecânicas:** minigame de habilidade para fisgar e recolher (não clique aleatório); espécies e
  raridades; locais desbloqueáveis; varas, linhas e iscas; melhorias de equipamento; livro do
  colecionador; peixes especiais/eventos; ranking de coleções; conquistas e desafios.
- **Economia:** venda de capturas por Faíscas conforme as regras econômicas (entrada no orçamento
  de emissão, ledger oficial, limites por período; capturas comuns/raras com valores definidos);
  compras de varas/iscas cosméticas ou de conveniência equilibradas na carteira; sem conversão
  paralela de moeda.
- **Assets Kenney (CC0):** Fish Pack (já no DS), Background Elements, Foliage/Water sprites,
  Particle Pack, UI Pack; créditos na tela.

## 4. Economia, integridade e antifraude (regras para os 20)

- **Unidade única:** 1 Faísca = 1.000 Fagulhas; todo valor é inteiro em fagulhas/milésimos (`mf`),
  nunca float; toda operação passa pelo `CoinService`/ledger existente (`coin_entries`).
- **Sem ledger/ Moeda paralelos:** recursos internos de cada jogo (ouro de taverna, minérios,
  peixes, etc.) são estado de jogo não financeiro e não são transferíveis entre jogadores nem
  convertíveis livremente; quando um jogo paga ou cobra Faíscas, usa a carteira oficial.
- **Emissão ≠ gasto:** recompensa = `REWARD` (emissão, com `EmissionSource` e orçamento);
  compra/uso em loja/risco = `PURCHASE`/`SALE`/`FEE`/`GAME_LOSS`/`ESCROW_*` (transferência/retirada
  de circulação), contabilizados e auditados separadamente. Nada de "destruir" saldo sem
  lançamento espelho correto.
- **Orçamento de emissão por jogo:** tetos por jogador/período (diário/semanal), teto global
  diário por jogo, recompensas proporcionais à dificuldade e progressivas (idle/clicker com
  retornos decrescentes e limites), monitoramento de emissão acumulada, alerta de anomalias.
- **Antifraude:** backend valida tudo (nunca confia em saldo/pontos do cliente), operações
  atômicas, idempotência por `runId`/`requestId`/chave de idempotência, proteção contra replay,
  validação de propriedade de itens, saldo nunca negativo, limites de rodadas, plausibilidade de
  tempo/pontos, cálculo offline só pelo servidor (timestamp + taxa + teto), logs/auditoria e
  reconciliação; itens cosméticos não alteram força competitiva; nada de pay-to-win.
- **Risco voluntário e explícito:** modos gratuitos continuam disponíveis; qualquer entrada em
  Faíscas (desafio, expedição, torneio) mostra custo, regras e prêmio antes, exige confirmação e
  exibe o resultado depois; proibido roleta paga/loot box paga/aposta aleatória. O risco deve vir
  de decisão/habilidade/dificuldade.
- **Lojas internas:** quando fizer sentido, cada jogo tem loja cosmética própria pagando na
  carteira oficial; compra confirmada, idempotente, com posse validada no servidor e exibida no
  inventário/conquistas; sem moeda paralela.
- **Transparência por jogo:** tela inicial e/ou ficha do jogo informa como jogar, como ganhar,
  se há risco de perder Faíscas, custo de participar, recompensas possíveis e itens à venda.

## 5. Hub 2.0 e créditos

- Catálogo com **categorias**, destaques, **recentes**, **favoritos**, **histórico de partidas**,
  **conquistas**, progresso individual por jogo, indicadores de recompensa, saldo de Faíscas e
  acesso às lojas internas.
- **Ficha de jogo:** como jogar/ganhar, risco, custo, recompensas, itens e **Créditos e licenças**
  (pacote, autor, URL oficial, licença e recursos usados). Texto obrigatório visível:
  "Game assets generously provided by Kenney — https://kenney.nl". Não atribuir a Kenney assets
  de terceiros; nenhum asset de origem desconhecida ou placeholder definitivo.
- **Assets:** ampliar `src/assets/kenney/` por pacote com registro em `LICENSE.md` (nome, autor,
  URL, licença CC0 1.0, arquivos usados) e pipeline de conversão para WebP; manter som WebAudio
  sintetizado ou áudio Kenney CC0 com crédito. Cada jogo com identidade visual própria (pacotes
  diferentes por tema), sem reutilizar os mesmos assets em todos.
- **Processamento assíncrono:** envio de resultados e operações de rede fora do loop de gameplay
  (fila com retry/estados explícitos) para que nenhuma linha/partida trave esperando resposta.

## 6. Fila de rodadas (20 min cada, incremental e verificável)

Cada rodada: investiga estado real → implementa uma unidade → testes (unidade/view/API) → portão
completo (lint, typecheck, testes, build, `test:eslint-rules`, `test:dist`, Playwright real, CI
verde, deploy QA) → atualiza docs e deixa pendências explícitas. Se houver bloqueio externo,
documenta e avança em tarefa independente. Nunca merge com check vermelho; nunca push direto.

1. **R1 (próxima):** 14º minigame **Traço** completo (backend + DS + frontend + Playwright +
   doc/créditos básicos).
2. **R2:** 15º minigame **Quebra-cabeça deslizante** completo; fecha os 15 e atualiza catálogo.
3. **R3:** Auditoria técnica dos 13 jogos + correções reais (Palavras: ampliar banco de 5 letras
   e variedade/dificuldade; Gatos/Tetris: envio assíncrono sem travar gameplay; acessibilidade,
   toque, performance e flakiness de Playwright).
4. **R4:** Fundações Minigames 2.0: ficha do jogo com créditos/licenças Kenney, favoritos,
   histórico, categorias no hub, indicadores de recompensa/risco/saldo; base de conquistas
   compartilhada.
5. **R5:** Backend de jogos persistentes + orçamento de emissão por jogo/período + loja cosmética
   com carteira oficial (contratos e testes; sem UI gigante ainda).
6. **R6–R7:** **Taverna Idle** (backend/estado offline validado + DS engine/view/assets + front +
   loja + Playwright).
7. **R8–R9:** **Mina Infinita** (clicker/incremental + progressão/conquistas + limites + DS/front).
8. **R10–R12:** **Crônicas de Énóis** (RPG persistente em etapas: personagem/inventário/combate →
   mapa/masmorras/missões → crafting/chefões/conteúdo).
9. **R13–R15:** **Última Fortaleza** (torres/ondas/mapas → especializações/chefões/dificuldades →
   ranking/desafios/economia).
10. **R16–R17:** **Pescaria de Bolso** (minigame de captura + coleção → locais/equipamentos/
    venda de capturas/ranking/conquistas).
11. **R18+:** Auditoria dos 20 com playtest real, balanceamento/economia (orçamentos, fontes e
    usos), lojas/cosméticos, acessibilidade, performance, antiabuso; só então planejar a
    aposentadoria backend dos antigos Blocos/Labirinto.
