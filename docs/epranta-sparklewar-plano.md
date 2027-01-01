# Universo Épranta + SparkleWar — briefing e plano futuro

**Estado:** planejado, **não iniciado**. Projeto adicional e independente da expansão Minigames
2.0 (20 jogos em `docs/minigames-2.0-plano.md`); **não interromper, substituir nem modificar a
fila atual**. Este documento guarda o pedido do mantenedor para quando os 20 jogos estiverem
concluídos. Antes de implementar, auditar o código real (backend, frontend, design system,
autenticação, perfil, carteira/ledger de Faíscas, notificações, rankings e persistência) sem
presumir que documentação antiga representa o estado atual.

## Missão

Dois jogos sociais independentes para o hub de Minigames do Énóis, com identidade, interface,
mecânicas e progressão próprias, compartilhando serviços transversais da plataforma (jogador,
autenticação, perfil, carteira oficial de Faíscas, conquistas globais quando aplicável,
notificações e rankings gerais). **Nunca** compartilhar estado interno de gameplay entre eles,
**nunca** criar moeda ou ledger paralelos. Um jogador pode ter uma fazenda no Épranta e uma
cidade no SparkleWar.

---

## Parte I — Épranta: A Fazenda dos Amigos

**Conceito:** fazenda social inspirada em Colheita Feliz; cada jogador tem uma propriedade
persistente para plantar, colher, vender, construir, expandir, decorar e **visitar/invadir
fazendas de amigos para roubar parte das plantações**, gerando rivalidades, vinganças e
situações espontâneas.

- **Fazenda individual:** começa com terreno pequeno, parcelas de plantio, sementes e ferramentas
  básicas e recursos iniciais. Plantar culturas diferentes, regar/cuidar, acompanhar crescimento,
  colher, expandir terreno, comprar sementes, melhorar ferramentas, construir estruturas,
  decorar e desbloquear culturas. Cada cultura tem tempo de crescimento, custo de plantio,
  rendimento, valor de venda, raridade e características especiais. **Crescimento offline**
  calculado de forma determinística no backend por timestamps persistidos.
- **Invasões e roubos:** visitar fazendas públicas e de amigos; plantações maduras podem ser
  roubadas parcialmente. Limite de saque, limite de invasões, histórico de invasores, proteções,
  ferramentas de invasão, probabilidade de ser detectado e consequências para invasões
  malsucedidas. Defesas: cercas, cães, espantalhos, alarmes, vigilância e melhorias defensivas.
  O jogador pode revidar e consultar o histórico de ocorrências.
- **Social:** lista de amigos, fazendas públicas, favoritos, histórico de visitas, ranking de
  ladrões, ranking de fazendas protegidas, mural da vergonha e notificações engraçadas (ex.:
  "Fulano levou suas cenouras!", "Sua fazenda recebeu uma visita suspeita.", "Seu cachorro
  expulsou um invasor.", "Você foi pego roubando tomates!").
- **Economia:** carteira oficial de Faíscas para sementes, ferramentas, proteções, terrenos,
  decorações e melhorias. Produtos roubados são **transferidos entre inventários, nunca criados
  artificialmente**; toda transação usa o ledger oficial.

## Parte II — SparkleWar: Guerra da Faísca

**Conceito:** jogo incremental/idle e de estratégia social. Cada jogador tem uma cidade que
produz recursos e **Faíscas pendentes** ao longo do tempo; precisa construir, evoluir produção,
recrutar tropas, proteger o tesouro e atacar cidades de outros jogadores. A produção **não fica
protegida automaticamente**: recompensas pendentes expostas podem ser saqueadas se não forem
resgatadas/protegidas. Mistura progressão incremental (Cookie Clicker), construção/ataques
(Coin Master), invasões estratégicas e armadilhas (The King of Thieves), defesa de cidade e
rivalidade entre amigos — **sem copiar interfaces, personagens, artes ou código** das
referências; identidade visual original.

- **Cidade individual:** começa com pequeno assentamento, construção principal, estrutura de
  produção, pequeno cofre, poucos soldados e recursos iniciais; cresce até metrópole.
  Construções de produção (Mina de Faíscas, Banco, Oficina, Fábrica, Usina, Centro comercial,
  Tesouraria), militares (Quartel, Torre de arqueiros, Muralhas, Canhões, Torres de defesa,
  Centro de comando, Arsenal) e especializadas (Laboratório, Centro de pesquisa, Academia
  militar, Observatório, Cofre central). Cada construção tem custo, tempo de construção ou
  melhoria, nível, benefícios, limites e requisitos de desbloqueio; árvores de progressão e
  especializações.
- **Idle e produção incremental:** produção automática, melhorias, multiplicadores,
  funcionários/operadores, construções automatizadas, progressão offline, bônus temporários,
  marcos de produção e conquistas, com base no **tempo persistido no servidor**. Progressão
  interessante por semanas e evolução perceptível da cidade (não só números subindo).
- **Faíscas pendentes e risco:** a cidade gera recompensas em Faíscas que ficam num
  compartimento de ganhos pendentes exposto ("Você possui 128 Faíscas esperando para serem
  resgatadas."). O jogador resgata para a carteira oficial; enquanto pendentes/expostas podem
  ser saqueadas. **Regras invioláveis:** saldo já resgatado/consolidado na carteira oficial
  nunca pode ser roubado; só recompensas pendentes e explicitamente expostas correm risco; o
  jogador precisa saber exatamente quanto está em risco; nunca permitir perda de saldo
  consolidado; o mesmo valor nunca pode ser simultaneamente resgatado e roubado; coleta e
  saque são operações atômicas; impedir saldo negativo e duplicação de recompensas. Interface
  deve deixar evidente a diferença entre Faíscas protegidas, pendentes, expostas e já roubadas.
- **Sistema de saque:** cada cidade tem Faíscas pendentes, recursos disponíveis, nível de
  proteção, tropas defensivas e histórico de ataques. O invasor vê o tesouro exposto e decide
  atacar ou procurar outra cidade; o resultado considera valor disponível, capacidade das
  tropas, nível das defesas, estratégia de ataque, limites por invasão e proteções especiais.
  Vitória rende parte do valor efetivamente saqueável; derrota pode custar recursos da
  expedição e consequências para as tropas. Limites diários, proteção contra ataques repetidos
  e regras de equilíbrio.
- **Tropas:** Soldados (básico), Arqueiros (distância), Ladinos (infiltração), Engenheiros
  (desativam armadilhas), Guardiões (protegem tesouro), Cavaleiros (assalto) e Exploradores
  (reconhecimento). Cada unidade tem custo, capacidade, ataque, defesa, velocidade e
  especialidade; servem para atacar e defender, com composições e estratégias — **não** reduzir
  a uma comparação de dois números de poder.
- **Invasões estratégicas (inspiração King of Thieves):** o jogador configura a defesa com
  espaços limitados (portões, muralhas, plataformas, torres, armadilhas de pressão, canhões,
  lasers mágicos, guardas, portas secretas, corredores alternativos, cofres falsos). O invasor
  observa a estrutura, planeja a rota, evita armadilhas, usa habilidades, chega ao tesouro e
  escapa com o saque: experiência visual interativa e responsiva que exige habilidade e
  observação, não apenas sorte. Replays simplificados mostram por onde o invasor entrou, quais
  armadilhas acionaram, onde a defesa falhou, quanto foi roubado e se a invasão foi frustrada;
  o dono melhora a estrutura com base nas invasões sofridas.
- **Ataque e defesa:** atacar cidades, espionar adversários, reforçar aliados, melhorar
  muralhas, posicionar tropas, instalar armadilhas, proteger recursos e recuperar parte dos
  recursos perdidos quando as regras permitirem. Ataques **assíncronos** (sem exigir os dois
  online), com notificações (ex.: "Sua cidade está sob ataque!", "Fulano encontrou seu
  tesouro.", "Sua defesa impediu uma invasão.", "Você perdeu 14 Faíscas expostas.", "Você
  saqueou a cidade de Fulano!", "Suas tropas retornaram vitoriosas.", "Seu cofre está cheio.
  Resgate antes que alguém descubra!").
- **Amigos e rivalidades:** atacar amigos, visitar cidades, espionar, histórico, alianças,
  compartilhar defesas, guerras coletivas e rankings (maiores saqueadores, melhores
  defensores, maiores cidades, maiores produções, maiores tesouros, maiores sequências de
  vitórias), mural de rivalidades e bloqueio de ataques repetitivos/proteção contra perseguição
  sistemática.
- **Economia de Faíscas:** exclusivamente a carteira oficial, distinguindo produção
  (recompensas novas com limites de emissão), coleta (pendente → carteira), saque
  (pendente exposto de uma cidade → outra), compras (construções/itens/melhorias) e proteção
  (estruturas defensivas). Tudo validado no backend, atômico, idempotente, auditável, protegido
  contra concorrência e replay; o frontend nunca determina valores de recompensa/saque; Faíscas
  consolidadas nunca são removidas por ataques; limites de emissão, saques e transferências;
  **sem apostas pagas, roleta paga ou loot boxes pagas**.
- **Energia e tentativas:** limites naturais para ações ofensivas (energia de invasão,
  capacidade de tropas, tempo de recuperação, limites de saques por adversário, proteção após
  sofrer ataques); energia regenera com o tempo; formas de ganhar tentativas por progressão e
  conquistas sem exigir compras; sem virar sequência de telas de espera.
- **Eventos e guerras comunitárias:** Guerra das Cidades, Tesouro Perdido, Invasão da
  Madrugada, Defesa Comunitária e Temporada de Saques (ranking temporário com recompensas
  cosméticas), com temporadas e conquistas sem apagar progresso permanente.
- **Interface e identidade visual:** fantasia tecnológica, cidades coloridas, tesouros
  brilhantes, construções evolutivas, tropas distintas, animações de batalha, efeitos de saque,
  indicadores de risco e mapas de cidades. Usar assets gratuitos do Kenney
  (https://kenney.nl/assets) com licença identificável e registrar pacotes + créditos na
  interface. Mobile touch-first (construções selecionáveis, mapas navegáveis, animações leves,
  feedback imediato, painéis de recursos, notificações, layout responsivo) sem comprometer
  performance.
- **Antifraude e integridade:** validação de propriedade dos recursos, controle de concorrência,
  idempotência, limites de saque, histórico de operações, proteção contra múltiplas contas,
  detecção de padrões automatizados, validação de resultados de invasões, proteção contra
  duplicação de recompensas e reconciliação de saldos. Um jogador não pode atacar
  simultaneamente a mesma quantidade de Faíscas expostas em múltiplas requisições; a coleta
  bloqueia atomicamente os valores resgatados; o saque respeita o disponível no momento da
  operação.

## Critérios de conclusão (quando implementado)

- **Épranta:** criar fazenda, plantar, colher, vender, visitar amigos, roubar plantações,
  defender a propriedade e revidar.
- **SparkleWar:** criar cidade, produzir recursos, evoluir construções, gerar recompensas
  pendentes, resgatar Faíscas, atacar cidades, roubar recompensas expostas, recrutar tropas,
  configurar defesas, montar armadilhas, invadir bases, defender tesouros e participar de
  eventos.
- Ambos: frontend funcional, backend funcional, persistência, regras de negócio, testes
  automatizados, interface mobile, tratamento de falhas, créditos de assets, integração real
  com autenticação/perfil/carteira/notificações/rankings do Énóis, sem tela estática, mecânica
  financeira simulada ou botão sem comportamento.

## Rodadas futuras propostas (só iniciar após os 20 jogos)

1. **Auditoria real** dos três repositórios (auth, perfil, CoinService/ledger/orçamento de
   emissão, notificações, amizades/relações, rankings, persistência e infraestrutura de
   migrações) + plano técnico detalhado e catálogo dos dois jogos no hub.
2. **Épranta — base persistente:** fazenda, parcelas, culturas, plantio/colheita offline,
   inventário, loja de sementes/ferramentas na carteira oficial, expansão e decoração.
3. **Épranta — social e invasões:** fazendas públicas/amigos, roubo parcial com limites,
   defesas, detecção, histórico, notificações, mural, rankings e revanche.
4. **SparkleWar — base persistente:** cidade, construções, níveis, produção idle/offline
   validada no servidor, energia e progressão.
5. **SparkleWar — Faíscas pendentes e coleta atômica:** tesouro exposto, proteção, resgate
   idempotente para a carteira oficial, limites de emissão e reconciliação.
6. **SparkleWar — tropas, ataques assíncronos e saques:** composição, espionagem, defesa,
   limites diários, histórico, notificações, rankings e proteção contra perseguição.
7. **SparkleWar — invasões estratégicas e replays:** editor de defesa, mapa interativo,
   armadilhas, rota do invasor, resolução validada no backend e replay simplificado.
8. **Eventos, conquistas, cosméticos, antifraude e integração final** dos dois jogos
   (catálogo no hub, créditos Kenney, notificações cruzadas e rankings gerais).

Cada rodada deve ser completa e verificável (backend + DS/frontend + testes + evidências no
doc), preservando a arquitetura real do Énóis e sem criar ledger ou moeda paralelos.
