# TWA — app Android do Énóis

O Énóis já é instalável como PWA (`public/manifest.webmanifest` + `public/sw.js`, registrado em
`src/lib/pwa.ts`). O TWA (Trusted Web Activity) publica o mesmo site como app na Play Store usando o
Chrome por baixo, sem WebView própria. Nada no front muda de comportamento por causa do TWA — o que
falta é o lado Android e a verificação de domínio.

## O que já existe no repositório

- `public/manifest.webmanifest`: `name`/`short_name` "Énóis", `start_url: /feed`, `scope: /`,
  `display: standalone`, `orientation: portrait`, ícones 192/512 `any` e 512 `maskable`.
- `public/sw.js`: precache mínimo (offline, manifest, ícones), navegação network-first com
  `no-store` (HTML atual sempre vence online), shell das rotas visitadas e dados de leitura em
  cache para uso offline, e push/notificationclick. Ver [`cache-offline.md`](cache-offline.md).
- `public/.well-known/assetlinks.json`: **rastro** do Digital Asset Links. Hoje tem o pacote
  sugerido `br.ia.enois.twa` e o fingerprint de exemplo `REPLACE_WITH_YOUR_SIGNING_KEY_SHA256`.
  **Antes de publicar o app na Play Store, troque o fingerprint pelo da chave que assina o AAB**
  (e o pacote, se escolher outro nome). Publicar o placeholder não quebra o site: o Android só
  continua mostrando a barra do Chrome até a verificação passar.
- `src/server.ts`: `cacheControlFor` responde `assetlinks.json` com cache curto
  (`public, max-age=300`), para a troca de fingerprint valer sem esperar dias.

## Offline no PWA e no TWA

Como o TWA roda o mesmo site no Chrome, ele herda o service worker e o cache do app. Depois de
abrir o app online, o feed, os posts, os perfis e as comunidades já visitados continuam abrindo
sem conexão; o detalhe do que é guardado, por quanto tempo e o que é limpo ao sair está em
[`cache-offline.md`](cache-offline.md).

## Como gerar o TWA (Bubblewrap)

Pré-requisitos: JDK 17+, Node 22+, Android SDK (build-tools + platform 34+), `keytool`, `jarsigner`.

1. Gerar a chave de upload (guarde o keystore fora do repositório e nunca commite):
   ```bash
   keytool -genkeypair -v -keystore enois-twa.keystore -alias enois-twa \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Ler o SHA-256 da chave:
   ```bash
   keytool -list -v -keystore enois-twa.keystore -alias enois-twa
   ```
   (a linha `SHA256:` sem os dois-pontos é o valor que entra em `assetlinks.json`; se usar a
   Play App Signing, o fingerprint da Play Console > Setup > App integrity também precisa estar na
   lista — os dois podem ficar no mesmo array).
3. Criar o projeto Android a partir do manifesto público:
   ```bash
   npx @bubblewrap/cli init --manifest https://enois.ia.br/manifest.webmanifest
   ```
   Pacote sugerido: `br.ia.enois.twa`. Nome: `Énóis`. A cor de tema já vem do manifesto
   (`#6746f5`) e a de fundo `#f7f4fb`.
4. Com o `assetlinks.json` já correto em produção (`https://enois.ia.br/.well-known/assetlinks.json`),
   validar a associação:
   ```bash
   npx @bubblewrap/cli build
   ```
   e, com o APK assinado instalado, o app deve abrir sem a barra do Chrome.
5. `npx @bubblewrap/cli update` na próxima vez que o manifesto mudar.

## Checklist antes do primeiro envio à Play Store

- [ ] `assetlinks.json` em produção com o fingerprint real (sem placeholder).
- [ ] `https://enois.ia.br/.well-known/assetlinks.json` responde `200` + `content-type: application/json`.
- [ ] `https://enois.ia.br/manifest.webmanifest` responde `200` e os ícones existem.
- [ ] Política de privacidade pública (`/privacidade`) e URL da política na ficha do app.
- [ ] Capturas de tela e ícone 512 da loja.
