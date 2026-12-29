# Prova visual e de comportamento: #1522 (projetos da comunidade no front)

Evidência de navegador da integração do front com as views do design system (PR #562) e o
endpoint de destaque do backend (PR #1428): edição e exclusão pelo dono no detalhe, capa com
upload pelo pipeline de mídia e URL, atalho para `/projetos/painel`, e o cartão "Projeto em
destaque" no rail do feed. Todas as capturas usam API sintética local e dados fictícios.

## Como foi medido

O script `shot-1522.mjs` sobe:

1. uma API HTTP sintética na porta `8130`, com os endpoints que as telas consomem
   (`/auth/me`, `/me/preferences`, `/feed`, `/games/hoje`, `/network/suggestions`,
   `/community-projects`, `/community-projects/featured`, `GET`/`PATCH`/`DELETE` do detalhe,
   `/media/uploads` e o `PUT` no storage);
2. o Vite dev na porta `5189` com `BACKEND_TARGET=http://127.0.0.1:8130`;
3. Chrome headless via CDP na porta `9449`.

Cada cenário semeia a sessão no `localStorage`/cookie, as preferências (`theme`, `liteMode`,
`disabledModules`), navega e mede o DOM com `Emulation.setDeviceMetricsOverride` em 390×844
(`mobile: true`) ou 1280×1100, com `deviceScaleFactor: 1`. As medições e os SHA-256 das
capturas estão em `result.json` (30 medições; 24 PNGs).

Princípios da medição: viewport real (não redimensionamento de janela), tema aplicado pela
store do app (`connect-grow-preferences` + `documentElement`), dados sintéticos, nenhuma
alteração de código para a prova.

## Resultado medido

### Feed: cartão "Projeto em destaque"

| Cenário                    | Viewport | Tema   | Estado medido                                                                                                                                        | Requisições a `/community-projects/featured` | Overflow X |
| :------------------------- | :------- | :----- | :--------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------: | :--------: |
| `feed-featured-1280-light` | 1280     | claro  | carregado: "Meu app", "por ana", capa; rail `Jogados hoje` → `Projeto em destaque` → `Sugestões para você`                                           |                      1                       |     0      |
| `feed-featured-1280-dark`  | 1280     | escuro | carregado; mesma ordem no rail                                                                                                                       |                      1                       |     0      |
| `feed-featured-390-light`  | 390      | claro  | sem seção de destaque e sem consulta                                                                                                                 |                      0                       |     0      |
| `feed-featured-390-dark`   | 390      | escuro | sem seção de destaque e sem consulta                                                                                                                 |                      0                       |     0      |
| `feed-loading-1280-light`  | 1280     | claro  | `role="status"` "Carregando projeto em destaque…" com skeleton; carregou o cartão após a resposta pendente ser liberada (`afterResolveLoaded: true`) |                      1                       |     0      |
| `feed-error-1280-light`    | 1280     | claro  | texto de erro + botão "Tentar de novo"; o retry carregou o cartão (`afterRetryLoaded: true`)                                                         |          2 até o erro + 1 do retry           |     0      |
| `feed-no-cover-1280-light` | 1280     | claro  | projeto sem capa usa o degradê (nenhum `<img>`); cartão carregado                                                                                    |                      1                       |     0      |
| `feed-empty-204`           | 1280     | claro  | resposta `204`: nenhuma seção de destaque; rail segue com `Jogados hoje` e `Sugestões para você`                                                     |                      1                       |     0      |
| `feed-gating-lite`         | 1280     | claro  | modo lite ativo: sem seção e sem consulta                                                                                                            |                      0                       |     0      |
| `feed-gating-module-off`   | 1280     | claro  | `COMMUNITY_PROJECTS` em `disabledModules`: sem seção e sem consulta                                                                                  |                      0                       |     0      |
| `feed-gating-visitor`      | 1280     | claro  | sem sessão: redireciona para `/entrar?tab=login` e não consulta o destaque                                                                           |                      0                       |     0      |

Os cenários de gating, vazio e de confirmação de exclusão são medidos sem captura de tela; o
restante está em PNG (ver `result.json` para os hashes completos, prefixos abaixo).

| Captura                        | SHA-256 (início) |
| :----------------------------- | :--------------- |
| `feed-featured-1280-light.png` | `3bc48da9e68c`   |
| `feed-featured-1280-dark.png`  | `45b8d2c4e012`   |
| `feed-featured-390-light.png`  | `87a0f1986365`   |
| `feed-featured-390-dark.png`   | `cf1bb9f1532f`   |
| `feed-loading-1280-light.png`  | `4ce40e4b6d0a`   |
| `feed-error-1280-light.png`    | `0296931ce7ea`   |
| `feed-no-cover-1280-light.png` | `20a9d60decf4`   |

### Detalhe do projeto: dono x visitante

| Cenário                     | Viewport | Tema   | Bloco "Você é o dono deste projeto" | Editar/Excluir | Link "Meus projetos" (`/projetos/painel`) | Overflow X |
| :-------------------------- | :------- | :----- | :---------------------------------- | :------------- | :---------------------------------------- | :--------: |
| `detail-owner-1280-light`   | 1280     | claro  | sim                                 | sim            | sim                                       |     0      |
| `detail-owner-1280-dark`    | 1280     | escuro | sim                                 | sim            | sim                                       |     0      |
| `detail-owner-390-light`    | 390      | claro  | sim                                 | sim            | sim                                       |     0      |
| `detail-owner-390-dark`     | 390      | escuro | sim                                 | sim            | sim                                       |     0      |
| `detail-visitor-1280-light` | 1280     | claro  | não                                 | não            | não                                       |     0      |
| `detail-visitor-390-light`  | 390      | claro  | não                                 | não            | não                                       |     0      |

### Edição, capa e exclusão

| Fluxo                                                                     | Medição                                                                                                                                                                                                  |
| :------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Diálogo "Editar projeto" em 1280/390, claro/escuro (`project-edit-*.png`) | pré-preenchido; preview da capa `/api/mock/cover.svg`, campo "URL da capa (opcional)" com o mesmo valor, botão "Remover capa" e "Enviar capa"; sem overflow horizontal                                   |
| Remover capa                                                              | clicar em "Remover capa" limpa o preview e o campo de URL (asserção no script antes do upload)                                                                                                           |
| Upload de capa (`project-edit-upload-1280-light.png`)                     | `input[type=file]` com PNG 1×1 → `POST /media/uploads` recebe `purpose: "COVER"`; `PUT` no storage envia 70 bytes; preview e campo de URL passam a `/api/mock/cover-uploaded.svg`                        |
| Salvar edição (`detail-edited-1280-light.png`)                            | `PATCH /community-projects/p1` envia `title: "Meu app atualizado"` e `cover: "/api/mock/cover-uploaded.svg"`; o detalhe atualiza o `h1` e a capa, fecha o diálogo e mostra o toast "Projeto atualizado." |
| Confirmação de exclusão (`detail-delete-1280-light.png`)                  | `ConfirmDialog` com "Excluir" e o nome do projeto; botões "Cancelar" e "Excluir"                                                                                                                         |
| Cancelar exclusão                                                         | nenhuma chamada `DELETE`                                                                                                                                                                                 |
| Confirmar exclusão                                                        | 1 `DELETE /community-projects/p1`; navega para `/projetos`; toast "Projeto excluído." visível                                                                                                            |

### Catálogo `/projetos`

| Cenário              | Viewport | Tema   | "Meus projetos" → `/projetos/painel` | "Enviar projeto" | Cards `Meu app` e `Outro app` | Overflow X |
| :------------------- | :------- | :----- | :----------------------------------- | :--------------- | :---------------------------- | :--------: |
| `catalog-1280-light` | 1280     | claro  | sim                                  | sim              | sim                           |     0      |
| `catalog-1280-dark`  | 1280     | escuro | sim                                  | sim              | sim                           |     0      |
| `catalog-390-light`  | 390      | claro  | sim                                  | sim              | sim                           |     0      |
| `catalog-390-dark`   | 390      | escuro | sim                                  | sim              | sim                           |     0      |
| `catalog-visitor`    | 1280     | claro  | não                                  | não              | —                             |     —      |

Capturas do catálogo: `catalog-1280-light.png` (`cdcc3df9c367`), `catalog-1280-dark.png`
(`7d8286c12d85`), `catalog-390-light.png` (`ccd81be9373f`), `catalog-390-dark.png`
(`fe3f5cc9e3a4`).

## Observações honestas sobre logs e limites

- **Hidratação no Vite dev (23 ocorrências):** a sessão da prova vive no `localStorage`, que o
  HTML SSR do Vite não enxerga; o React cliente re-renderiza a árvore ao encontrar a sessão. É
  ruído do harness de desenvolvimento com sessão semeada, não um erro dos fluxos desta issue —
  as medições e capturas são feitas depois da hidratação. O contador está em
  `result.json#hydrationMismatches`.
- **1 console error:** aviso de `key` do React em `SocialButtons` na tela `/entrar`, exposto
  porque o cenário de visitante redireciona o feed protegido para lá. O aviso vem do código
  existente de `src/routes/entrar.tsx`, fora do escopo desta issue; não foi silenciado nem
  alterado aqui. Está em `result.json#consoleErrors`.
- **2 `AbortError` de navegação (`navigationAborts`):** requisições de página interrompidas
  quando o harness troca de rota entre cenários; não são erros de tela.
- A API sintética responde o contrato combinado com o backend (#1428) e o DS (#562, publicado
  como `0.54.5`); isso não substitui a chamada real ao backend. O `package.json` e o
  `package-lock.json` não foram alterados por este PR: a `qa` já recebeu o bump automático
  (`be286185`). A validação local abaixo usou o tarball `0.54.4` gerado por `npm pack` do
  mesmo código do PR do DS, porque o ambiente local não tem credencial de leitura do GitHub
  Packages; a CI instala o `0.54.5` publicado.
- O erro `500` do cenário `feed-error` é deliberado para provar o estado de erro e o retry.
- Reprodução: `node docs/proof/1522/shot-1522.mjs` com Node 22 (portas 8130/5189/9449
  livres). O script termina com código 1 em qualquer asserção falha.

## Validação de código (árvore final, após rebase em `origin/qa` `be286185`, com o DS `0.54.5` na `qa`)

Com Node 22 e o tarball local do DS (mesmo código do `0.54.5` publicado) em `node_modules`:

- `npm run lint` — 0 erros (301 avisos; os novos arquivos não têm avisos e os demais já existiam na base);
- `npm run typecheck` (`tsc --noEmit`) — sem erros;
- `node scripts/check-lint-suppressions.mjs origin/qa` — `eslint-suppressions.json` não cresceu;
- `npm test` — 445 arquivos / 2625 testes passaram;
- `npm run build` — build concluído com sucesso.

A CI desta PR instala o `0.54.5` publicado a partir do lock da `qa`.
