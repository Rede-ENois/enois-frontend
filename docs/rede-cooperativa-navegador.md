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
  execução local e rede P2P.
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
    direto × relay e ciclo oportunístico (`resume`/`pause`).
  - `web-rtc-transport.ts`: `RTCPeerConnection` + Data Channel confiável/ordenado, ICE configurável
    por `VITE_WEBRTC_ICE_SERVERS`, detecção de ausência de WebRTC e classificação direto × relay
    por `getStats()` (qualquer candidato `relay`/TURN classifica a sessão como relay).
  - `ice-config.ts`: parse seguro da lista JSON de servidores ICE (`stun:`/`stuns:`/`turn:`/
    `turns:`).
- `testing/`: servidor falso `createFakeBrowserNodeApi` (valida assinatura P1363 real, credenciais,
  permissões e sinalização) e hub `FakePeerHub` em memória para provar transferência direta,
  fallback relay, queda e reconexão sem navegador real.

## Ciclo de vida

- A rede P2P só fica ativa quando o dispositivo está `active`, com opt-in persistido, credencial
  válida, aba visível e runtime não suspenso. Aba oculta, `suspend()`, `deactivate()`, revogação
  local/descoberta e `dispose()` pausam a rede e fecham as sessões.
- Sem `RTCPeerConnection`/WebRTC a identidade e a execução local continuam funcionando; a rede
  reporta `supported=false`, `state="unsupported"` e as operações P2P recusam com
  `WEBRTC_UNSUPPORTED`.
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

## Configuração

- `VITE_WEBRTC_ICE_SERVERS` (opcional): array JSON de `RTCIceServer`. Vazio por padrão (só
  candidatos locais). Para fallback relay, configure um TURN:
  `[{"urls":"stun:stun.exemplo.org:3478"},{"urls":"turn:turn.exemplo.org:3478","username":"...","credential":"..."}]`.
  Credenciais TURN são visíveis ao cliente por natureza; use credenciais de curta duração no
  provedor.
- `VITE_API_BACKEND` e `VITE_SITE_URL`: ver `docs/configuracao.md`.
- CSP atual (`src/lib/csp.ts`) mantém `worker-src 'self'`; WebRTC não exige alteração de CSP.

## Limitações conhecidas (etapa G)

- Não há sinalização push: o polling de sinais usa intervalo fixo curto (`networkPollIntervalMs`,
  1500 ms por padrão) enquanto a aba está ativa; em segundo plano o polling para.
- A transferência binária de arquivos grandes e o particionamento/cifragem de fragmentos entram na
  etapa H; por enquanto os canais transportam quadros textuais opacos limitados a 64 KiB.
- O coordenador remoto atende um par por vez e não faz replicação nem reatribuição automática de
  tarefas quando o par cai; quem chamou recebe o erro e decide se reenvia. O cache de idempotência do
  receptor é em memória (some ao fechar a aba), e o resultado de uma tarefa interrompida por queda
  do par não é recuperado.
- O receptor só processa enquanto a aba está ativa e visível; em segundo plano ele não responde e a
  tarefa expira no solicitante. Não há fila durável de tarefas remotas recebidas.
- TURN depende de infraestrutura configurada pelo operador; sem TURN, redes que bloqueiam UDP/direto
  podem não conectar (o erro aparece no snapshot, não há fallback pelo Control Plane).
- A autorização do par depende do diretório do Control Plane (heartbeat recente, status `ACTIVE` e
  capability `webRtc`); um Control Plane comprometido ainda pode negar ou trocar a lista de pares,
  mas não consegue forjar o handshake sem a chave privada do dispositivo.
- O canal ainda não deriva chaves simétricas de sessão para cifrar quadros: a confidencialidade do
  Data Channel vem do DTLS-SRTP nativo do WebRTC; cifragem adicional por fragmento entra em H.
