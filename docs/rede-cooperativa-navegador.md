# Rede cooperativa — Browser Node

O módulo `src/modules/cooperative-network/` é o runtime do **Browser Node**: identidade
criptográfica por dispositivo, execução local isolada, permissões temporárias e transporte P2P.
Nada aqui depende de React; a tela de configurações só lê o snapshot e chama os métodos públicos.
O desenho maior (etapas A–I) vive em `docs/rede-distribuida/23-rede-cooperativa-navegadores.md` no
repositório do backend.

## Fronteiras

- **Security Plane**: chave ECDSA P-256 não exportável por dispositivo (`extractable=false`),
  desafio/prova, credencial bearer curta renovável, permissões temporárias de uso único
  (`TASK_EXECUTE`, `STORAGE_STORE`), estado anti-rollback por aba e revogação com cascata.
- **Control Plane**: diretório de pares BROWSER e caixa curta de sinalização WebRTC
  (`/network/browser-nodes/me/peers`, `/me/signals`). O Control Plane troca oferta/resposta/ICE e
  nunca transporta dados de aplicação.
- **Data Plane P2P**: WebRTC Data Channel entre dois navegadores autorizados, com handshake mútuo
  assinado, multiplexação por canal lógico, reconexão com backoff e métrica direto × relay.

## Estrutura

- `identity/`: chave P-256 do dispositivo, thumbprint RFC 7638, assinatura P1363, store IndexedDB e
  store em memória para testes.
- `capabilities/`: detecção de `webCrypto`, `indexedDb`, `opfs`, `webRtc`, `webWorker` e `wasm`.
- `api/`: porta `BrowserNodeApi` e implementação HTTP. Rotas públicas do dispositivo usam
  `credentials: "omit"` e `Authorization: Bearer <credencial curta>`; rotas de conta usam o cliente
  de sessão.
- `runtime/`: `BrowserNodeRuntime` (heartbeat e renovação só com aba visível e opt-in persistido) e
  o singleton `cooperative-network-runtime.ts`. O snapshot público reúne identidade, permissões,
  execução local, rede P2P, armazenamento cooperativo, processamento remoto, descoberta
  distribuída e continuidade do cache offline.
- `execution/`: fila local persistente, Web Worker dedicado com contrato fechado
  (`SHA256_DIGEST`), timeout/cancelamento, validação independente do resultado e locks entre abas.
- `remote/`: processamento cooperativo remoto da etapa G sobre o canal `execution` da sessão P2P.
  - `remote-protocol.ts`: envelope fechado `enois-remote-task:v1` com mensagens `TASK`, `RESULT` e
    `CANCEL`, assinatura P-256 P1363 do emissor, amarração em `fromNodeId`/`toNodeId`, `taskId`,
    tentativa, prazo e tamanho máximo; allowlist de tarefa (`SHA256_DIGEST`) sem campo livre.
  - `remote-result-check.ts`: validação independente do resultado pelo solicitante, comparando
    forma, tipo, tamanho e SHA-256 do payload que ele próprio decodificou antes de enviar.
  - `remote-task-coordinator.ts`: envia tarefas para um par conectado, correlaciona respostas,
    responde duplicatas pelo cache ou job persistido com chave de idempotência derivada
    (`sha256(fromNodeId + idempotencyKey)`), encaminha `CANCEL` ao worker e contabiliza o snapshot
    `remote`.
- `p2p/`: protocolo e transporte substituível da etapa F.
  - `wire.ts`: payload canônico do handshake (`HELLO` assinado com sessão, dispositivos,
    thumbprint, nonce e instante), regras de quadro e allowlist de canais
    (`control`, `execution`, `storage`, `discovery`).
  - `peer-link.ts`: negociação via sinais, handshake mútuo, multiplexação, detecção de replay,
    timeout de conexão e reconexão com backoff (lado iniciador).
  - `peer-network.ts`: descoberta de pares, polling/ack de sinais, roteamento por sessão, métricas
    direto × relay, ciclo oportunístico (`resume`/`pause`) e conexão automática com os pares mais
    recentes do diretório (`autoConnectPeers`/`autoConnectLimit`).
  - `web-rtc-transport.ts`: `RTCPeerConnection` + Data Channel confiável/ordenado, ICE configurável
    por `VITE_WEBRTC_ICE_SERVERS`, detecção de ausência de WebRTC e classificação direto × relay
    por `getStats()` (qualquer candidato `relay`/TURN classifica a sessão como relay).
  - `ice-config.ts`: parse seguro da lista JSON de servidores ICE (`stun:`/`stuns:`/`turn:`/
    `turns:`).
- `discovery/`: descoberta distribuída e log replicado da etapa I.
  - `discovery-protocol.ts`: envelope fechado `enois-discovery:v1` e entradas de log assinadas
    (`ANNOUNCE`/`REVOKE`) com id imutável (SHA-256 do corpo canônico), versão monotônica, validade
    de até 7 dias, TTL de envelope de até 120 s, skew de 120 s e limites fechados (48 KiB e no
    máximo 16 entradas por mensagem).
  - `discovery-coordinator.ts`: anúncio próprio, troca `LOG_REQUEST`/`LOG` no canal lógico
    `discovery`, cache de âncoras confiáveis, bloqueio de replay/rollback e reconciliação
    determinística (maior versão; duplicata; conflito por revogação e menor id; revogação
    terminal).
  - `memory-discovery-store.ts` e `indexeddb-discovery-store.ts`: persistência por dono da sessão
    em memória ou no banco próprio `enois-cooperative-discovery` v1.
- `continuity/`: continuidade do cache offline entre pares (canal lógico `continuity`).
  - `continuity-protocol.ts`: envelope fechado `enois-cache:v1` (`CACHE_REQUEST`/`CACHE_RESPONSE`)
    assinado P-256 P1363, amarrado a origem/destino/requestId/prazo, TTL de até 120 s, corpo JSON
    de até 32 mil caracteres e allowlist rígida de rotas públicas (`/feed/public` e
    `/users/:username`).
  - `continuity-coordinator.ts`: pede a leitura pública em paralelo aos pares conectados, aceita
    a primeira resposta `OK`, regrava no cache compartilhado e responde somente o que existe no
    cache público local; rotas privadas são recusadas com `CONTINUITY_PATH_FORBIDDEN`.
- `storage/`: armazenamento cooperativo da etapa H.
  - `fragment-crypto.ts`: cifragem AES-GCM 256 com chave não exportável por `ownerUserId`, IV de
    12 bytes, AAD canônico ligando dono/fragmento/criação/expiração e manifesto com SHA-256 do
    ciphertext (limites: 32 KiB de plaintext, TTL máximo de 30 dias).
  - `storage-protocol.ts`: envelope assinado `enois-storage:v1` (`{v, protocol, body, signature}`),
    mensagens `PUT/ACK/GET/DATA/DELETE/DELETE_ACK/INVENTORY/INVENTORY_RESULT`, validação fechada
    de campos, manifesto, TTL de 120 s e janela de skew de 120 s.
  - `storage-rpc.ts`: RPC sobre o canal P2P `storage`, correlação por `requestId`, timeout,
    respostas de falha assinadas e bloqueio de replay de requisição (`STORAGE_REPLAY`).
  - `storage-coordinator.ts`: cifra, persiste, replica, recupera, libera, reconcilia com
    inventário assinado e varre expirados; coordenador sempre pausado por padrão.
  - Backends: OPFS quando `capabilities.opfs` e `navigator.storage.getDirectory` existem, depois
    IndexedDB (`storage-fragments`, `storage-keys` e `storage-ledger` no banco v4) e stores em
    memória injetáveis para testes; sem backend o snapshot fica `available=false`/`unavailable`.
- `testing/`: servidor falso `createFakeBrowserNodeApi` (valida assinatura P1363 real, credenciais,
  permissões e sinalização) e hub `FakePeerHub` em memória para provar transferência direta,
  fallback relay, queda e reconexão sem navegador real.

## Ciclo de vida

- A rede P2P só fica ativa quando o dispositivo está `active`, com opt-in persistido, credencial
  válida, aba visível e runtime não suspenso. Aba oculta, `suspend()`, `deactivate()`, revogação
  local/descoberta e `dispose()` pausam a rede e fecham as sessões.
- O armazenamento cooperativo só opera com participação ativa, `limits.storageEnabled=true`,
  `storageMb>0`, aba visível e runtime não suspenso. Cada escrita (local ou `PUT` remoto aceito)
  consome uma permissão temporária `STORAGE_STORE`; a cota local (`storageMb * MiB`) considera
  todos os fragmentos guardados, próprios e de pares. Fragmentos de pares ficam isolados pelo
  `ownerNodeId` lógico e são apagados por expiração, `releaseFragment`, reconciliação, revogação
  (local ou descoberta no servidor), `discardLocal` e `clearAll`; `deactivate` apenas desliga o
  consentimento e pausa o coordenador.
- Sem `RTCPeerConnection`/WebRTC a identidade, a execução local e o armazenamento local continuam
  funcionando; a rede reporta `supported=false`, `state="unsupported"` e as operações P2P recusam
  com `WEBRTC_UNSUPPORTED`. Sem OPFS/IndexedDB o backend de armazenamento reporta
  `unavailable` e as operações falham com `STORAGE_UNAVAILABLE` sem derrubar o runtime.
- O handshake mútuo exige a chave pública do par obtida no diretório do Control Plane, confere o
  thumbprint e a assinatura P1363 sobre o payload canônico ligado à sessão e recusa nonce repetido
  ou fora da janela de 120 s. Quadros de aplicação só são aceitos depois do handshake e apenas nos
  canais da allowlist; payloads são opacos (nenhum JS recebido é avaliado).
- O iniciador reconecta com nova sessão e backoff exponencial (limite configurável); o respondente
  aceita a nova oferta quando a sessão anterior caiu.

## Processamento cooperativo remoto (etapa G)

- `BrowserNodeRuntime.submitRemoteTask(peerNodeId, input)` envia uma tarefa tipada para outro
  navegador conectado e resolve com o `BrowserRemoteTaskResult` assinado pelo par. Exige runtime
  ativo, aba visível, opt-in, `processingEnabled` local e sessão P2P conectada; o par ainda precisa
  de permissão `TASK_EXECUTE` própria, que é consumida uma vez por tarefa nova.
- O receptor verifica a assinatura do envelope contra a chave pública do diretório (nunca contra
  uma chave enviada no quadro), valida limites locais, enfileira no `BrowserTaskExecutor` com chave
  de idempotência derivada do remetente, executa em Web Worker e devolve `RESULT` assinado. Erros de
  consentimento, permissão, limites ou validação viram `RESULT` `FAILED` assinado.
- Duplicatas concluídas respondem pelo cache de resultados (TTL 5 min, até 128 entradas);
  duplicatas em andamento compartilham o mesmo job/worker; mesma chave de idempotência com payload
  diferente falha com `IDEMPOTENCY_CONFLICT` e nunca reexecuta nem consome nova permissão.
- `cancelRemoteTask(taskId)` envia `CANCEL` assinado; o par cancela o job local e encerra o worker.
  Timeout do worker devolve `TIMED_OUT`; timeout de resposta no solicitante rejeita com
  `REMOTE_TASK_TIMEOUT` e dispara `CANCEL`.
- Resultado com assinatura válida mas digest/tamanho divergente do payload local é rejeitado com
  `REMOTE_RESULT_INVALID`. O snapshot público ganha `remote` (`sent`, `succeeded`, `failed`,
  `received`, `completed`, `duplicates`, `lastErrorCode`).
- Suspensão, perda de visibilidade, desativação, revogação ou `dispose()` rejeitam tarefas de saída
  pendentes e limpam o estado remoto; o cache de idempotência do receptor fica apenas em memória.

## Descoberta distribuída (etapa I)

- Cada dispositivo ativo publica anúncios assinados com sua chave P-256 no canal lógico
  `discovery` e pede o log dos pares conectados (`LOG_REQUEST`/`LOG`). As mensagens são envelopes
  assinados, amarrados a `fromNodeId`/`toNodeId`, `requestId` e prazo, com replay de `requestId`
  recusado (`DISCOVERY_REPLAY`).
- A chave pública do autor de cada entrada vem do diretório do Control Plane, da sessão P2P
  autenticada ou do cache local de âncoras confiáveis — nunca de uma chave enviada dentro da
  entrada. Entrada de dispositivo sem âncora é recusada com `DISCOVERY_UNTRUSTED_KEY`; troca de
  chave de um `nodeId` conhecido é recusada com `DISCOVERY_KEY_MISMATCH`.
- A reconciliação é local e determinística, sem consenso global nem blockchain: versão maior vence;
  mesma versão com o mesmo id é duplicata idempotente; mesma versão com ids diferentes é conflito
  resolvido por revogação > anúncio e, no mesmo tipo, pelo menor id; versão menor é rollback
  bloqueado (`rollbacks`, `DISCOVERY_ROLLBACK`); `REVOKE` é terminal e remove o dispositivo dos
  anúncios ativos.
- O coordenador acompanha o ciclo oportunístico da rede: só opera com P2P ativo (opt-in, aba
  visível, nó `ACTIVE`, credencial válida), pausa em suspensão/aba oculta/desativação/revogação e
  sincroniza ao conectar um par e no intervalo configurável. O snapshot ganha `discovery`
  (`active`, `knownNodes`, `trustedNodes`, `reconciled`, `duplicates`, `conflicts`, `rollbacks`,
  `rejected`, `logsSent`, `logsReceived`, `lastErrorCode`).
- `discoverPeers()` continua usando o diretório do Control Plane e passa a guardar as chaves
  verificadas como âncoras; `listDiscoveredPeers()` devolve os anúncios válidos e não expirados do
  log replicado; `syncDiscoveryWithPeer(peerNodeId)` pede o log atual de um par conectado.
- Revogação local/descoberta, `discardLocal` e saída de sessão apagam log e âncoras locais
  (`browser-discovery-store`); falha de store vira `DISCOVERY_STORE_UNAVAILABLE` sem derrubar o
  runtime. Sem WebRTC o runtime continua ativo, mas a descoberta fica inativa.

## Conexão automática entre pares

- O runtime único da aba liga `autoConnectPeers` (padrão do singleton; instâncias criadas
  diretamente em testes ficam desligadas por padrão). A cada `autoConnectIntervalMs` (30 s no
  singleton, configurável) o ciclo consulta o diretório, mantém no máximo `autoConnectLimit`
  sessões ativas (padrão 3) e abre as que faltam com os pares `ACTIVE` que declaram `webRtc`.
- A escolha prioriza os pares vistos mais recentemente no diretório (`lastSeenAt` decrescente) e,
  no empate, o menor `nodeId`; sessões `connected`/`signaling`/`connecting`/`handshaking`/
  `reconnecting` ocupam vaga e não são reabertas. Falha de um par não interrompe o ciclo nem os
  outros pares.
- Para não haver ofertas simultâneas (glare), o iniciador preferido é o nó de menor `nodeId`; o
  outro lado aceita a oferta pelo polling de sinais já existente. Se o menor não abrir sessão em
  `autoConnectFallbackMs` (padrão 5 s), o maior assume a iniciativa (fallback para cliente antigo
  sem conexão automática). A sessão criada já alimenta descoberta, armazenamento, processamento
  remoto e continuidade do cache, conforme o consentimento de cada etapa.
- O ciclo segue o mesmo caráter oportunístico da rede: para em `suspend()`, aba oculta,
  `deactivate()`, revogação, `dispose()` e `pause()`; sem WebRTC ou sem opt-in não há chamadas de
  descoberta nem conexão.

## Configuração

- `VITE_WEBRTC_ICE_SERVERS` (opcional): array JSON de `RTCIceServer`. Vazio por padrão (só
  candidatos locais). Para fallback relay, configure um TURN:
  `[{"urls":"stun:stun.exemplo.org:3478"},{"urls":"turn:turn.exemplo.org:3478","username":"...","credential":"..."}]`.
  Credenciais TURN são visíveis ao cliente por natureza; use credenciais de curta duração no
  provedor.
- `VITE_API_BACKEND` e `VITE_SITE_URL`: ver `docs/configuracao.md`.
- CSP atual (`src/lib/csp.ts`) mantém `worker-src 'self'`; WebRTC não exige alteração de CSP.

## Armazenamento cooperativo (etapa H)

- O runtime expõe `storeFragment`, `getFragment`, `releaseFragment`, `listFragments`,
  `sweepExpiredFragments` e `reconcileStorage`, e publica `snapshot.storage` com backend,
  disponibilidade, fragmentos/bytes/cota, uploads, downloads, liberações, expirados, corrompidos,
  reconciliados e `lastErrorCode`.
- `storeFragment` replica para os pares conectados (ou `targetPeers`/`replicas` explícitos) com
  `PUT` assinado; falha de um par entra em `failedPeers` sem perder a cópia local. `getFragment`
  decifra localmente e, se a cópia local faltar ou estiver corrompida, tenta as réplicas do
  ledger nos pares conectados, valida o manifesto e regrava a cópia local dentro da cota.
- Replay/adulteração são recusados na borda do `StorageRpc` e no `enois-storage:v1`; mensagens
  acima de 60 KiB, inventários acima de 100 manifestos e ciphertexts fora do limite são
  rejeitados antes de qualquer escrita.
- A tela de configurações (`/configuracoes/rede-cooperativa`) mostra o estado real do
  armazenamento, backend, cota, contadores e último erro.

## Continuidade e cache offline entre pares (etapa I)

- O `api-client` continua tentando a API primeiro. Em falha de rede, 5xx ou renovação de sessão
  indisponível numa leitura, usa o cache local do dono da sessão e, se faltar, a cópia pública
  compartilhada. Só depois disso, e apenas para rotas públicas (`isPeerShareablePath`), chama o
  leitor de pares registrado pelo runtime (`src/lib/continuity-bridge.ts`).
- O runtime único é montado uma vez na raiz do app (`CooperativeNetworkMount`, import dinâmico)
  enquanto houver sessão: carrega a identidade/opt-in persistido, retoma rede e continuidade se a
  pessoa já participava e registra o leitor de pares. A tela de configurações só suspende runtime
  injetado (testes); o runtime único continua vivo ao navegar entre telas.
- `readPeerCachedBody(path)` no runtime usa a cópia `shared` do Cache Storage (`enois-v17-data`,
  TTL de 24 h, até 32 mil caracteres) e, na falta, pergunta em paralelo a todos os pares
  conectados com `CACHE_REQUEST` assinado. A primeira resposta `OK` vence; o corpo é validado como
  JSON, gravado na cópia `shared` e devolvido ao `api-client`. `MISSING`, timeout, par desconectado
  ou ausência de pares caem no erro de rede original.
- O par responde somente o que já está na cópia pública do cache dele e nunca lê o cache privado
  para outro nó; a rota é validada no parser antes da assinatura. Replays de `requestId` são
  recusados (`CONTINUITY_REPLAY`) e respostas fora de um pedido pendente do mesmo par/rota são
  rejeitadas (`CONTINUITY_RESPONSE_INVALID`).
- A cópia pública é gerada ao guardar um GET 200 de rota pública (além da cópia do dono) e ao
  receber uma resposta de par; `clearOfflineCache` (logout, troca de conta ou sessão encerrada)
  apaga o cache inteiro, incluindo o escopo `shared`. Escrita continua sem fila nem sincronização.
- O snapshot público ganha `continuity` (`active`, `requestsSent`, `requestsReceived`,
  `responsesReceived`, `servedToPeers`, `servedFromPeers`, `misses`, `rejected`,
  `lastErrorCode`). Continuidade segue o mesmo ciclo oportunístico: pausa com rede/aba oculta,
  suspensão, desativação, revogação e `dispose()`.

## Limitações conhecidas (etapas F–I)

- Não há sinalização push: o polling de sinais usa intervalo fixo curto (`networkPollIntervalMs`,
  1500 ms por padrão) enquanto a aba está ativa; em segundo plano o polling para.
- A transferência é por fragmentos cifrados de até 32 KiB em quadros textuais opacos de até
  64 KiB; não há pipeline/paralelismo entre pares nem streaming de arquivos grandes nesta etapa.
- O ledger local guarda apenas os fragmentos do dono local (`ownerUserId`); fragmentos aceitos de
  pares são encontrados por `ownerNodeId`/inventário e não são restaurados entre abas além do que
  o backend local persistir. O cache do ledger em memória é reconciliado sob demanda.
- O coordenador remoto (etapa G) atende um par por vez e não faz replicação nem reatribuição
  automática de tarefas quando o par cai; quem chamou recebe o erro e decide se reenvia. O cache
  de idempotência do receptor é em memória (some ao fechar a aba), e o resultado de uma tarefa
  interrompida por queda do par não é recuperado.
- O receptor só processa enquanto a aba está ativa e visível; em segundo plano ele não responde e
  a tarefa expira no solicitante. Não há fila durável de tarefas remotas recebidas.
- A migração IndexedDB v4 para os novos stores e a migração backend V409/V413 ainda não foram
  exercitadas em MariaDB 11.4 real; os testes de store IndexedDB cobrem o contrato sem IndexedDB
  nativo (o fallback OPFS/IndexedDB real depende do navegador).
- TURN depende de infraestrutura configurada pelo operador; sem TURN, redes que bloqueiam UDP/direto
  podem não conectar (o erro aparece no snapshot, não há fallback pelo Control Plane).
- A autorização do par depende do diretório do Control Plane (heartbeat recente, status `ACTIVE` e
  capability `webRtc`); um Control Plane comprometido ainda pode negar ou trocar a lista de pares,
  mas não consegue forjar o handshake sem a chave privada do dispositivo.
- O canal não deriva chaves simétricas de sessão: a confidencialidade em trânsito vem do
  DTLS-SRTP nativo do WebRTC; os fragmentos ainda são cifrados ponta a ponta com AES-GCM no
  armazenamento (chave local do dono), mas o canal RPC em si não tem cifragem de aplicação extra.
- A chave AES-GCM é persistida como `CryptoKey` não exportável no store `storage-keys` do
  IndexedDB (ou em memória quando IndexedDB não existe). Sem IndexedDB, fragmentos em OPFS
  continuam no disco mas a chave se perde ao recarregar a aba. Limpar os dados do site (ou
  `clearAll`) perde a chave e torna réplicas antigas ilegíveis, o que é intencional. Um par
  malicioso pode negar serviço ou descartar réplicas, mas não consegue forjar `PUT`/`GET`
  assinados sem a chave P-256 do dispositivo dono.
- Descoberta (etapa I): o primeiro contato entre dois dispositivos ainda usa a sinalização do
  Control Plane para abrir a sessão WebRTC; depois de conectados, anúncios e logs de terceiros são
  replicados pelo par sem nova chamada ao backend, desde que a chave do autor já esteja nas
  âncoras confiáveis (diretório anterior, sessão ou cache local).
- O log replicado guarda a cabeça versionada por dispositivo (não o histórico completo de versões)
  e envia o log em lotes assinados de até 16 entradas por mensagem (o mesmo `requestId` em vários
  `LOG`s quando há mais dispositivos). Não há compactação nem anti-entropia além do pedido
  periódico enquanto há par conectado.
- A persistência IndexedDB da descoberta (`enois-cooperative-discovery` v1) e os stores reais são
  exercitados no smoke Playwright em Chrome (`e2e/cooperative-network.smoke.spec.ts`): OPFS
  (fragmento cifrado, arquivo bruto sem plaintext, list/delete), IndexedDB (identidade não
  exportável que assina depois de recarregada + descoberta), Cache Storage (resposta offline e
  limpeza) e WebRTC Data Channel real entre duas pontas no mesmo navegador. Os testes unitários em
  memória/fakes continuam cobrindo os contratos sem browser.
- A continuidade entre pares cobre somente o feed público e o perfil público já presentes no
  cache compartilhado; demais rotas offline dependem do cache local do próprio dono da sessão.
  Respostas públicas podem ficar até 24 h defasadas e o par que responde pode ter uma cópia
  antiga ou adulterada do próprio cache (a assinatura prova quem respondeu, não a veracidade do
  conteúdo); não há votação nem consenso sobre dados de perfil/feed.
- A escolha automática de nó mais rápido acontece entre os pares P2P conectados no momento
  (corrida pela primeira resposta `OK`); ainda não há seleção de endpoint entre API central,
  servidores colaborativos e pares, nem uso da descoberta/continuidade pela interface `/rede`.
- A cópia compartilhada usa o mesmo Cache Storage do cache offline e some ao limpar dados do site,
  sair da conta ou trocar de usuário; sem Cache Storage a continuidade entre pares não funciona.
- A conexão automática prefere o menor `nodeId` como iniciador e deixa o maior esperar
  `autoConnectFallbackMs` (padrão 5 s) antes de tentar, evitando ofertas simultâneas; o fallback
  cobre cliente antigo sem conexão automática. O ciclo depende do diretório do Control Plane para
  descobrir pares (sem backend, só continua o que já estava conectado).
- A escolha no ciclo de conexão usa recência do diretório, não latência medida; a corrida por
  resposta mais rápida existe apenas na continuidade do cache público entre pares.
