# Navegação offline (PWA e TWA)

Depois de abrir o Énóis com internet ao menos uma vez, o app instalado (PWA) e o app Android
(TWA) continuam abrindo e navegando sem rede pelo que já foi visitado.

## O que fica disponível

- **Estáticos** (`public/sw.js`): precache mínimo (página offline, manifest, ícones e marca) e
  scripts, estilos, imagens e fontes do próprio site em `stale-while-revalidate` — o bundle com
  hash é guardado na primeira visita.
- **Shell das páginas visitadas**: a navegação online continua sempre buscando o HTML atual com
  `cache: "no-store"`. Cada resposta HTML 200 é guardada por rota (sem query) e, quando o
  servidor não responde ou devolve 5xx, o service worker devolve esse shell com um nonce de CSP
  novo. Sem shell para a rota, aparece `public/offline.html`.
- **Dados de leitura** (`src/lib/offline-cache.ts`): respostas JSON de GET passam a ser guardadas
  em Cache Storage para abrir o app com conteúdo. A allowlist cobre feed, post e comentários,
  perfis públicos (perfil, publicações, respostas, diário, projeto/experiência e selos),
  comunidades e canais, avisos, resumo da rede e o próprio perfil (`/me`, `/auth/me`).

Escrita (`POST`, `PUT`, `PATCH`, `DELETE`) não é guardada nem enfileirada: sem rede, essas ações
continuam falhando com erro de conexão.

## Escopo, validade e limites

- O cache de dados é separado pelo dono da sessão (`current_user`); `anon` cobre o que foi
  aberto como visitante. Trocar de conta, sair ou ter a sessão encerrada apaga dados e shell
  offline (inclusive o cache do service worker) e impede que outra pessoa leia o que ficou.
- Respostas de leitura expiram em **7 dias**. Ficam no máximo **60 respostas**, com até **500 mil
  caracteres** cada e **4 milhões** no total; as mais antigas saem primeiro. O shell guarda até 24
  rotas.
- Rotas fora da lista nunca entram no cache offline: mensagens, conversas, carteira, admin,
  moderação e as demais rotas de autenticação, além de buscas (`/users/search`),
  seguidores/conexões e rascunhos.
- A navegação para `/auth/*`, `/entrar`, `/responsavel` e URLs com parâmetros sensíveis
  (`token`, `code`, `state`, `push`, `n`, convite) não guarda shell.
- O HTML guardado é a casca pública do app (sem dados privados de conta); os dados pessoais
  vêm das respostas de API, que seguem o escopo e a limpeza da sessão.

## Limitações

- Só funciona para rotas e telas já carregadas online; uma tela nunca visitada (ou um chunk lazy
  que nunca foi baixado) não abre offline.
- Imagens e mídias em CDN externa não passam pelo service worker; dependem do cache HTTP normal
  do navegador.
- Se o navegador estiver sem Cache Storage (modo privado/restrições de armazenamento) ou limpar
  o armazenamento do site, o app continua funcionando online, mas sem cache offline.
- O cache não faz sincronização em segundo plano nem resolve conflitos: nada escrito offline é
  enviado depois.
- A sessão continua sendo validada pela API quando há rede. Offline, o app usa os dados do
  escopo da sessão ativa local até o vencimento do cache.

## Testes

- [`public/sw.js`](../public/sw.js): estratégia do service worker e limpeza em
  [`src/sw.test.ts`](../src/sw.test.ts).
- [`src/lib/offline-cache.ts`](../src/lib/offline-cache.ts): allowlist, escopo, TTL, limites,
  corrupção, limpeza e sync de versão em
  [`src/lib/offline-cache.test.ts`](../src/lib/offline-cache.test.ts).
- Integração com o cliente em
  [`src/lib/api-client.offline.test.ts`](../src/lib/api-client.offline.test.ts) e limpeza por
  sessão em [`src/lib/session.offline.test.ts`](../src/lib/session.offline.test.ts).
- Precache só com arquivos existentes em
  [`src/lib/pwa-precache.test.ts`](../src/lib/pwa-precache.test.ts).
