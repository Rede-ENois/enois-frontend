# Componentes

## `PresenceIndicator` (`src/components/presence-indicator.tsx`)

A bolinha aparece junto ao nome no perfil e no post do feed. Para o titular, abre as
opções Disponível, Ausente, Não perturbar e Invisível. Para outras pessoas, mostra
somente o estado público. O heartbeat da área autenticada atualiza a atividade sem
modificar a escolha. O status de texto e ícone do perfil continua separado.

## `CosmeticShop` (`src/components/wallet/cosmetic-shop.tsx`)

The cosmetics shop in the `Loja` tab of `/carteira`, together with the community marketplace.
It is a container: the view lives in `src/components/design-system/store-catalog-views.tsx`
(`CosmeticCatalog`), re-exported by `src/components/wallet/cosmetic-catalog.tsx`.

- Reads `GET /loja`, `GET /loja/colecoes` (Zod-validated in `src/lib/api/loja.ts`) and the wallet
  balance (`walletQueries.wallet()`, for the purchase confirmation). Prices are formatted with
  `formatFaisca`; each look carries the price of the pieces still missing (`lookPriceMf` in
  `src/lib/cosmetics.ts`: 75% of their sum, rounded to whole faíscas, the backend arithmetic)
- The store is organized in sections: **Destaques** (wallet summary, featured looks, items and
  collections, profile try-on card), **Looks prontos**, **Coleções**, **Todas as customizações**
  and **Novidades**. Only what is on sale today (plus what the person owns) is listed; an
  out-of-season collection does not appear in the filters
- **Todas as customizações** has search by name, description and collection name, collection and
  category selects with real counts, sorting (name, price, newest release), combined filters,
  active-filter count and "Limpar filtros". Pagination is 24 items (12 looks) per page with
  "Mostrar mais". Selecting a collection shows its album and progress (`albumPage`,
  `completedCollections` from the design system)
- Product cards show the design system `CosmeticItemArt` preview, category, name, short
  description, price (or "Prêmio de evento"), collection, ownership/equipment state and the main
  action (Comprar / Equipar / Tirar / indisponível). Buying asks for confirmation in
  `PurchaseConfirmation` (product, price, balance and balance after the purchase; insufficient
  balance disables the confirmation). Clicking the item opens the product details with a larger
  preview, live profile preview and try-on
- Ready looks group their pieces by kind in the details dialog (`lookGroups`), show which pieces
  the person already owns, let them buy/equip a single piece, and only show the economy
  (`lookCostSummary`) when every piece has a real price. A look that is already theirs wears or
  takes off with one click; a look with missing pieces only tries on and never buys on the stage
  click
- Buy, buy look, equip and unequip invalidate `loja`, `carteira`, `profile`, `me` and `feed`;
  every API error code has its own pt-BR toast (`texts.cosmetics.errors`)
- The `saci` and `halloween` collections show the Saci × Halloween duel (`SaciDuelPanel`) through
  `renderCollectionExtra` when the collection is selected

`src/lib/store-catalog.ts` holds the pure rules used by the view: `onSale`, `itemStatus`,
`filterItems`, `sortItems`, `countItemsByKind`, `collectionOptions`, `lookGroups` and
`lookCostSummary`.

## `CosmeticCatalog` (`src/components/wallet/cosmetic-catalog.tsx`)

Re-exports `CosmeticCatalog` from `store-catalog-views.tsx` so the container and the tests keep
the same import path. Besides the design system `CosmeticShopProps` it takes:

- `bannerHtml?: CapaEmHtml` — the shopper's HTML profile cover, shown in the preview card through
  the design system `ProfileCard` `bannerSlot` with the same `BannerHtmlFrame` the profile route
  uses, so the shop never previews a cover different from the real profile (#695). Without it the
  card falls back to the uploaded photo or the theme gradient
- `balanceMf?: number | null` — the real wallet balance for the purchase confirmation

`items` and `collections` carry `priceMf`/`releaseOrder`/`look.priceMf` (types in
`src/types/components/wallet/loja-catalog-*.ts`). `bannerHtmlSlot(profile)` in
`src/lib/cosmetics.ts` builds the cover value.

## `OwnedItems` (`src/components/wallet/owned-items.tsx`)

The "Meus itens" tab of `/carteira` and the "Itens" tab of the appearance dialog. The container
loads the catalog and wires equip/unequip to `OwnedItemsView`
(`src/components/design-system/owned-items-view.tsx`).

- Shows equipped items first ("Ativos no perfil"), then the rest ("Disponíveis para equipar")
  grouped by kind, with a category filter whose buttons only appear for kinds the person owns
- Each card shows the real item preview, state badge and Equipar/Tirar; empty, loading and error
  states are explicit, and the empty state links to the store

## Wallet views (`src/components/design-system/carteira-views.tsx`)

- `CarteiraSaldoCard` shows the balance, transfer button and a summary of the real statement
  (`walletSummary` in `src/lib/wallet-summary.ts`): credits, debits, rewards and purchases
  (with purchase count)
- `CarteiraExtrato` lists the statement and filters it by Todas / Entradas / Saídas /
  Recompensas / Compras (`filterWalletEntries`); contesting a `TRANSFER_OUT` stays available
- `CarteiraPagamentoDialog` and `CarteiraContestacaoDialog` keep the transfer and contest flows

## Marketplace (`src/components/marketplace/marketplace-section.tsx`)

The community marketplace at the bottom of the `Loja` tab. The container re-exports the view in
`src/components/design-system/marketplace-views.tsx`, which reads `GET /marketplace/catalog`
(debounced search, kind categories), purchases/sales, and uses the same escrow/confirm/refund
mutations as before.

- Header with title, description, "Vender conteúdo" and "Publicar tema"; search, category chips
  (only the kinds the backend accepts) and the result count
- Cards show a real preview: a `THEME` listing renders the package palette from the gallery
  (`useListingTheme` + `paletteOf`); other kinds show an honest content cover (`marketplace-content-cover`)
  stating that there is no public visual preview. Title, seller (link to the profile), description
  (3-line clamp, full text in the details), price and actions stay on the card
- Details dialog shows the full description, preview, included content, escrow/refund
  conditions, licensing, seller, price and the buy/use-mine action. Buying from the details closes
  the dialog and opens the "Compra confirmada" dialog; errors show the backend reason
- "Minhas compras" groups purchases by kind, with confirm/refund, open content and apply theme;
  "Minhas vendas" shows sales; the own theme offers "Usar meu tema" instead of buying

## Central de configurações (`src/components/design-system/settings-shell.tsx` e `settings-*.tsx`)

`/configuracoes` (routes `configuracoes.tsx` + `configuracoes.*.tsx`) é uma central modular: a
rota-mãe desenha `SettingsLayout` (sidebar sticky com `aria-current` no desktop; no celular cada
página tem cabeçalho compacto e o link de voltar para a visão geral) e a `SettingsOverviewPage`
lista as sete categorias. Acima da grade, a visão geral traz o card **Apoie o Énóis** (ícone,
título, texto e o botão "Quero apoiar"), que leva à página `/apoiar` com o Pix e a carta do
projeto — único ponto de entrada do apoio dentro das configurações. As páginas são importadas só
pela própria rota (cada uma vira chunk próprio), então a galeria de temas não carrega quando a
pessoa está em outra categoria.

- **`SettingsAppearancePage`** (`/configuracoes/aparencia`) — "Aparência do aplicativo": reusa
  `AppearancePanel` + `AppearanceResetButton` do design system e acrescenta
  `VisualPreferencesSection` (Modo lite, Modo BATATA, manter animações, efeito 3D do cartão).
  BATATA aplica e grava no clique com rollback otimista; as demais gravam no "Salvar" (PUT parcial
  `{ liteMode }` + espelhos locais de lite/movimento/3D). Sair da página limpa a prévia de tema.
- **`SettingsProfilePage`** (`/configuracoes/perfil`) — "Personalização do perfil": mostra a
  prévia ao vivo do perfil público (social e profissional) com `ProfileThemeScope` + `ProfileCard
compact` usando o rascunho devolvido por `useProfileLookPanelState`, seguida de
  `ProfileLookPanel` (temas, ajustes finos, Identidade, Itens). O aviso no topo separa o que é
  público do tema do app, que fica em Aparência do aplicativo.
- **`SettingsExperiencePage`** (`/configuracoes/experiencia`) — "Experiência": "O que quero ver"
  (assuntos preferidos), "Assuntos que não gosto" (evitados, exclusivos entre si) e "O que não
  quero ver" (módulos desativados); o "Salvar" envia apenas esses três campos. As duas listas de
  assuntos usam `TopicMultiSelect` (`topic-multi-select.tsx`): só os escolhidos aparecem como
  chips com botão de remover; o "+" (ou "Adicionar assuntos" quando vazio) abre um `Popover` do
  design system com busca sem acento, seleção múltipla por `aria-pressed`, navegação por setas,
  ESC e clique fora, rolagem interna e largura limitada à viewport. Cada seção recebe a própria
  lista e o próprio toggle.
- **`SettingsWellbeingPage`** (`/configuracoes/bem-estar`) — "Bem-estar": lembrete de pausa local
  (1–240 min, gravado em `localStorage` via `writeHealthyUsage`) e lembrete de descanso da
  madrugada; o "Salvar" grava só `nightRestReminder` no servidor e só então grava a pausa local.
- **`SettingsNotificationsPage`** (`/configuracoes/notificacoes`) — "Notificações": "Avisos neste
  aparelho" (`DevicePushControl`; permissão negada nunca aparece como ativa) e "Preferências de
  avisos" (`NotificationPreferencesFields`) compartilhando `useNotificationPreferences`
  (`src/components/notifications/use-notification-preferences.ts`). O painel antigo
  `NotificationPreferencesPanel` continua exportado para usos isolados, agora só como reexport de
  `notifications-views.tsx`.
- **`SettingsPrivacyPage`** (`/configuracoes/privacidade`) — "Privacidade": revelar mídia sensível
  (preferência local) e links para `/bloqueados`, `/silenciados` e `/denuncias`.
- **`SettingsAccountPage`** (`/configuracoes/conta`) — "Conta": e-mail, senha, contas vinculadas,
  jogos vinculados, segurança, penalidades, supervisão parental e exclusão, com os mesmos diálogos
  do app. O convite de apoio não fica mais aqui: mora na visão geral (`SettingsOverviewPage`).

Endereços antigos (`/conta`, `/conta/aparencia`, `/notificacoes/preferencias`) são rotas de
redirecionamento. `texts.settings` guarda os títulos, descrições e estados novos; microcopy de
módulos/experiência/visual vem de `useMessages().healthyUsageDialog`, e a de conta/privacidade de
`useMessages().accountSettings` / `accountAppearance`.

## `ProfilePeek` (`src/components/profile/profile-peek.tsx`)

The avatar or name of a person in a list opens a popover with the design system
`ProfileMiniCard`. The public profile loads only when the popover opens (same query key as the
profile page), with loading and error states. Used in the network, feed suggestions, group
members, requests, posts and comments, community members, ranking and recommendations.
In posts and comments it comes through the design system `renderAuthorTrigger` prop; a corporate
post keeps the link to the professional profile.

## `ProfileStatusDialog` (`src/components/profile/profile-status-dialog.tsx`)

The owner's status bubble (`PUT /me/status`): up to 60 characters and an icon from the free
icons or the icons of owned official badges.

## `SaciSpot` and `SaciDuelBanner` (`src/components/events/`)

- `SaciSpot`: the hidden Saci of the hunt in one of the 7 spots (feed, vagas, comunidades, blog,
  carteira, mensagens, perfil), shown only while the hunt is active, for a signed-in person, and
  until that spot is found
- `SaciDuelBanner`: the duel on the feed while it is open; closing it hides it on the device

## `BadgeMediaProvider` (`src/components/badge-media-provider.tsx`)

The badge editors of the design system draw each badge with `<img src>`. Official badge ids
(`emblema-*`) become SVG data URLs; the renderer is loaded only when the list has one.

## `AppShell` (`src/components/app-shell.tsx`)

Layout principal da aplicação. Envolve todo o conteúdo das páginas autenticadas.

**Props:** `{ children: ReactNode }`

**Funcionalidades:**

- Header com logo "Conexão", `SearchBox`, `ThemeToggle`, sino de notificações, avatar do perfil
- Side menu (desktop, ≥ 1024px) in sections (you, community, work, explore) from
  `src/components/navigation-items.ts`; each item may carry a signal from `signalFor`
  (`src/lib/navigation-signals.ts`): unread messages as a balloon, pending requests as a count, and a
  soft news dot when the item's notification module (`notifies`) has unread notices. The counts come
  from one source: `GET /notifications/unread-summary`, the messages unread count and pending
  connection requests (`useNavigationCounts`).
  Eventos shows the amber "hoje" tag when the summary has `eventsToday`; Comunidades and each of
  the person's communities light the news dot from `byCommunity`. Notices that come from a place
  or an event carry `place` and `eventDate`, drawn as the community table or the event ticket.
- Phone menu button: a news dot when an entry behind the menu (not on the dock) has a signal
  (`useMenuHasNews`, `src/components/use-menu-has-news.ts`).
- Mobile dock (< 1024px, `src/components/mobile-dock.tsx`): Início, Explorar, Publicar
  (`/feed?compor=POST`), Mensagens and Avisos, with the same signals.
- Explorar (`src/routes/explorar.tsx`): lists only the rooms of the active interface plus the shared
  ones (`isOfInterface`): Trabalho appears in the professional interface, Brincar and Comunidade
  rooms in the social one. An empty section is left out. The menu switcher is the way across, so a
  tap in Explorar never switches the interface. The header bell shows only from `lg`; below it the
  dock carries Avisos.
- Drawer lateral de navegação (mobile/tablet, < 1024px) com os mesmos links
- Notices popover (`NotificationsPanel` from the DS, popover variant): unread rows first-class, read one, read all, accept/reject requests, and "Ver todos os avisos" to `/notificacoes`. Shares `useNotificationsPanel` with the full page.

A leitura é otimista em todas as páginas; se o servidor recusa, os avisos afetados voltam ao estado
anterior de leitura, preservando o conteúdo e as páginas recebidos durante a requisição.

O limite da navegação é 1024px (`lg`): abaixo, hambúrguer/drawer; a partir, sidebar.

**Estado:** `useQuery` para perfil, notificações; `useMutation` para marcar lidas

**Funções auxiliares:**

- `navigateToHref(href, navigate)` - Mapeia hrefs de notificações para rotas frontend
- `SearchBox()` - Input de busca global com debounce (250ms), resultados em popover, suporte mobile. App features come first (`matchFeatures`, `src/lib/feature-search.ts`: Explore rooms, menu entries of the active interface and account pages, accent-insensitive, skipping turned-off modules), drawn as places with their icon
- `formatTime(iso)` - Formata ISO timestamp para relativo em português

## Menu da conta e identidade ativa (`src/components/account-menu.tsx`)

Avatar menu in the header, drawn by the DS `AccountMenu`. It is kept to six entries: profile, wallet
(without the balance label), settings (`/configuracoes`, the overview), support, the moderator
panel (only for moderators and admins, from `moderationApi.me()`) and logout, plus the light/dark
`ThemeSwitch`. Preferences (appearance, profile customization, experience, wellbeing,
notifications, privacy, account) live in the settings center at `/configuracoes`. Besides the account shortcuts, ele escolhe qual identidade o `/feed` usa: **social** ou **profissional**. A escolha fica
gravada no aparelho; fora do feed, o efeito visível é o toast de confirmação.

**Regras da troca:**

- A seção "Identidade" só aparece com o perfil profissional **`ACTIVE`**. Em `DRAFT` (rascunho) ou
  `DISABLED`, ela não é exibida — o controle ficaria desabilitado sem explicar o motivo. O item
  "Perfil profissional" do menu leva a `/profissional` para criar ou ativar o perfil.
- A escolha é gravada em `localStorage('connect-grow-active-identity')` (como o tema) e sincroniza
  entre abas pelo evento `storage` — ver `src/lib/active-identity.ts`.
- `effectiveIdentity()` faz o **fallback de leitura** para `SOCIAL` quando o perfil não existe ou
  não está ativo: a interface nunca exibe um perfil inativo. A preferência continua gravada — se o
  perfil voltar a ficar ativo, a identidade profissional volta a valer.
- Ao escolher, o menu fecha e um toast confirma a identidade ativa. No `/feed`, a identidade
  profissional deixa o compositor só com publicações `BUSINESS` (feed corporativo), removendo
  também os tipos de página e artigo da seleção; a social remove o `BUSINESS`.
- É conveniência de interface, **não autorização**: o backend decide a autoria de cada publicação e
  valida permissões em toda requisição.

## Sequência diária (`StreakCard` do design system)

- **Carteira** (`src/routes/carteira.tsx`): o cartão completo acima do extrato, com o `streak` que
  já vem em `/carteira` (sem pedido extra). Backend sem o campo não desenha nada.
- **Perfil, só do dono** (`src/components/profile/profile-gamification-panel.tsx`): o cartão
  completo logo abaixo do painel de presença, de `GET /me/streak`; visitante não vê nem busca.
- Nunca fica fixo no cabeçalho: sempre à vista, a sequência vira cobrança diária.
- `today` vem de `hojeNoApp()` (`src/lib/date/format.ts`), o dia no fuso do app, o mesmo em que o
  backend conta.

## Jogos diários: compartilhar o resultado

`DailyWord`, `DailyMaze` e `DailyBlocks` (`src/components/daily-*.tsx`) compartilham pelo
`useDailyShare` (`src/lib/daily-share.ts`): o texto vem do `buildDailyShareText` do design system.
O antigo painel diário (`DailyGamesPanel`) ficou **oculto no front** em 2027-01-01: **Palavras**
ganhou a tela própria `/palavras` (só `DailyWord`, protegida por sessão) e **Édraw** a tela própria
`/edraw` (só `EdrawGame`); `/games` mostra só os jogos da comunidade e redireciona
`?categoria=diarios` para `/palavras` e `?categoria=edraw` para `/edraw`. `DailyBlocks` e
`DailyMaze` também saíram da interface (o Labirinto será recriado como minigame); componentes,
APIs e textos compartilhados seguem no código para a aposentadoria planejada.
(sem a resposta nem o tabuleiro) e termina em `https://enois.ia.br/games?categoria=diarios`. Usa
`navigator.share` quando existe (fechar o menu é "idle", não erro); senão copia. O `shareStatus` volta
a "idle" depois de 3 s.

Em Palavras e Labirinto, a pessoa pode alternar entre hoje e o desafio de ontem enquanto uma
jogada aguarda resposta. O resultado atualiza o cache do desafio enviado, mesmo que outro esteja
aberto. Iniciar uma partida sempre atualiza hoje; confirmação de linha e erro de palpite aparecem
somente no desafio correspondente, sem apagar um rascunho digitado na outra data. Os testes
`daily-games-request-cache.test.tsx` cobrem as duas direções de troca, o início e a recusa de um
palpite (issue #532).

## `PostCard` (`src/components/post-card.tsx`)

Card de post no feed, com todas as ações sociais. O corpo de artigo ausente na listagem é buscado
quando o autor abre a edição. Artigos sem corpo e sem flag de spoiler antecipam a consulta para
recuperar a flag; páginas continuam buscando o HTML necessário à prévia.

**Props:** `{ post: PostView }`

**Funcionalidades:**

- Cabeçalho com autor (avatar, nome, timestamp) e badge de tipo
- Conteúdo com linkify (@menções e URLs clicáveis)
- Grid de mídia (imagens com fullscreen, vídeo)
- Resumo de reações com emojis
- Tags
- Ações: reagir (popover com 8 emojis), comentar, salvar, compartilhar, denunciar
- Exclusão reversível: desfazer reinsere a resposta do servidor na posição original das páginas
  ainda em cache, sem duplicar o post nem perder alterações feitas em outros posts.
- Seção de comentários com replies encadeadas
- Comentários enviados mantêm a ordem cronológica usada no carregamento, inclusive nas respostas; fixados e respostas aceitas preservam seu destaque.
- Link previews + embeds de vídeo (YouTube, Vimeo, Dailymotion, Twitch)

A fileira `PostActions` repassa `post.reactionSummary` à view do design system: as bolinhas do
contador mostram até três tipos recebidos pelo post, do mais usado para o menos usado. Resumo
`null` ou ausente preserva os emojis padrão; resumo vazio não mostra o botão de reações, mesmo
quando o contador antigo ainda é positivo.

Ao copiar ou compartilhar pelo menu do post, o navegador recebe a ação no clique. A contagem é
atualizada em paralelo e não impede a cópia ou a abertura do compartilhamento nativo.

Em `PostComments`, o seletor `selectCommentMentions` reutiliza uma lista vazia estável enquanto o
estado do cartão não existe. A abertura da publicação não recria o snapshot a cada leitura; quando o
cartão é inicializado, o componente acompanha as menções normalmente e as preserva no envio.

**Componentes internos:**

- `ReactionsSummary()` - Sumário de reações com emojis e contagem
- `ReactionsDialog()` - Dialog listando usuários que reagiram
- `ReportDialog()` - Dialog de denúncia com motivo e descrição
- `CommentItem()` - Comentário individual com reply, reaction, delete
- `AuthorInfo()` - Cabeçalho do autor do post
- `EmbedPlayer()` - Player de vídeo embed com thumbnail e clique para play
- `LinkPreviews()` - Preview de links e vídeos no conteúdo
- `extractVideoId()` - Extrai plataforma e ID de URL de vídeo
- `linkifyText()` - Converte @menções e URLs em links
- `MediaGrid()` - Grid de mídia com fullscreen para imagens e player para vídeo
- `formatTime()` - Formata timestamp relativo

## `PostComments` (`src/components/post/post-comments.tsx`)

O frontend fornece o campo de texto, o rascunho, os anexos e o callback de envio ao `PostComments` do design system. O DS é responsável pelo layout responsivo, pela bandeja de ferramentas e pelo único botão de envio. O slot `composerField` contém apenas o campo, sem botão adicional ou CSS do frontend que reorganize a estrutura interna do DS. A validação compartilhada `canSend` permite texto ou mídia e impede envio enquanto há uma requisição em andamento. Upload, autenticação e chamadas à API continuam no frontend. A apresentação mobile depende da versão do DS que contém esse layout.

## `GroupPostItem` (`src/routes/grupos.$slug.tsx`)

Post do feed de um grupo, com reações, comentários e ações de moderação.

- Comentários: no mobile, o campo ocupa a linha toda e o rodapé põe o contador à esquerda e o botão
  à direita; em telas maiores, campo e botão ficam lado a lado e o contador volta à direita, abaixo
  do campo. O contador interno do `MentionTextarea` fica desativado nesse formulário, que renderiza
  o mesmo `CharCounter` no rodapé.

## `NewGroupComposer` (`src/components/messages/new-group-composer.tsx`)

Aba "Novo grupo" de `/mensagens`: título, busca de pessoas (a mesma lista de `/rede`, via
`networkApi.list`) e seleção múltipla. A tela é a view `GroupComposer` do design system (importada de
`@rede-enois/design-system/domain`); aqui ficam só a busca, a criação e o estado. "Criar grupo" só
liga com título de 3+ caracteres e ao menos uma pessoa marcada; a conversa nasce com
`messagesApi.createConversation({ kind: "GROUP", title, participantIds })` e abre na tela. A trava
síncrona (`creatingRef`) é a mesma do "abrir conversa": um segundo toque no mesmo tick criaria um
grupo repetido, porque `isPending` só chega à tela no próximo render. A aba não aparece na caixa
profissional, onde as conversas nascem dos fluxos de trabalho.

**Props:** `{ onCreated: (conversationId: string) => void }`

## `EditProfileDialog` (`src/components/edit-profile-dialog.tsx`)

Dialog multi-aba para edição completa do perfil.

**Props:** `{ profile: Profile, children: ReactNode }`

**Abas:**

1. **Informações** - Nome, username, headline, bio, empresa, localização, disponibilidade, portfólio, links externos, habilidades, objetivos, openToWork, isMentor
2. **Experiências** - CRUD com formulário dinâmico (cargo, empresa, local, descrição, datas, "atualmente aqui")
3. **Educação** - CRUD (instituição, grau, campo, descrição, datas)
4. **Certificações** - CRUD (nome, emissor, descrição, datas, URL)

**Componentes internos:**

- `Field()` - Wrapper de campo com label e erro
- `SubList()` - Componente genérico de CRUD para listas aninhadas. Antes de salvar, valida com
  `subListErrors` (no design system, `src/domain/profile/sub-list-errors.ts`): campos obrigatórios, data que o
  navegador recusou (ex.: 31/11) e, nas listas com "atualmente aqui", data de fim quando o item foi
  encerrado — o backend deriva "atual" de `endDate == null` e não lê `currentlyHere`. Erro da API
  aparece no formulário, que só fecha quando salvou.

## `ImageCropDialog` (`@rede-enois/design-system/patterns`)

Dialog de corte de imagem (`react-easy-crop`). Mora no design system
(`src/patterns/editor/image-crop-dialog.tsx` do repositório `enois-design-system`); props e
variações estão no Storybook de lá.

## `MentionTextarea` (`src/components/mention-textarea.tsx`)

Textarea com autocomplete de @menções.

**Props:** `{ value, onChange, placeholder?, className?, maxLength?, showCounter?, rows? }`

**Funcionalidades:**

- Detecta padrão `@` + termo de busca
- Query na API de search de usuários (mínimo 2 caracteres)
- Dropdown de resultados com navegação por setas, Tab/Enter para selecionar, Escape para fechar
- Insere `@username` no texto e rastreia IDs dos mencionados
- Mostra o contador interno quando há `maxLength`, exceto se `showCounter={false}` (padrão `true`)
- Com `toolbar`, mostra o botão `Figurinhas`: o código escolhido entra no texto como `:KEKW:`
  (ver abaixo)
- A inserção de figurinha passa pelo evento de edição do próprio campo. O design system mantém
  os IDs apenas das menções confirmadas que continuam no texto, inclusive depois de limpar o
  rascunho ou substituir uma menção pela figurinha; o wrapper não guarda outra lista de IDs
  ([#534](https://github.com/Rede-ENois/enois-frontend/issues/534)).

## Figurinhas

`src/lib/emotes/` (`api`, `catalog`, `catalog-cache`, `use-emotes`) e
`src/components/emotes/emote-picker-dialog.tsx` (seletor). O texto gravado continua sendo o CÓDIGO —
a troca por imagem acontece na leitura (`useEmoteText` dentro do `RichText`), então quem edita vê
`:KEKW:`, não um endereço de imagem.

- **Formato `:codigo:`** ([#556](https://github.com/Rede-ENois/enois-frontend/issues/556)): só
  `:KEKW:` vira figurinha, para uma palavra comum que também é código ("Pedro") continuar sendo
  palavra. Texto escrito antes do corte (`BARE_EMOTE_CODES_UNTIL` em `src/lib/emotes/catalog.ts`,
  03/11/2026) também troca o código solto, para post antigo continuar como o autor viu: quem desenha
  passa a data do texto em `RichText writtenAt` (post, comentário, mensagem, post e comentário de
  grupo, artigo e post de blog). Sem `writtenAt` (bio, descrições), só vale `:codigo:`.
- **A chave do mapa é o código COM os dois-pontos** (`:KEKW:`): é o leitor do design system que
  troca a figurinha, e a chave solta casaria a palavra comum que também é código — o `Pedro` voltava
  como figurinha (#1149).
- **O endereço da figurinha segue a origem dela:** o catálogo do backend vai pelo `apiUrl`
  (`/emotes/image/...` sai do proxy da API), mas o pacote É Nóis é do APP (`/emojis/...`) e fica no
  caminho relativo — montar esse com `apiUrl` mandava o `<img>` para o host da API, que responde
  vazio nesse caminho, e a figurinha aparecia como o texto alternativo dela ("enois_like").

- **Catálogo:** é do BACKEND, não do navegador. O backend fala com o BTTV e o FrankerFaceZ de 3 em 3
  horas, junta tudo em memória e serve três rotas: `GET /emotes?page&limit&q` (página do seletor),
  `GET /emotes/index` (mapa código → imagem, que o texto usa) e `GET /emotes/image/{provedor}/{id}`
  (a imagem, por um cache próprio). O front só lê — abrir o seletor não faz o navegador falar com
  API de terceiro, e por isso não existe mais "Carregando figurinhas..." interminável. Detalhes do
  módulo em `enois-backend/docs/FIGURINHAS.md`.
- **Uma lista só:** `GET /emotes` já volta na ordem do seletor — as mais usadas primeiro, o resto em
  ordem alfabética —, sem filtro por provedor. Toda figurinha da lista existe no catálogo do
  backend, então a escolhida aparece igual no texto de quem lê.
- **Recentes** ([#555](https://github.com/Rede-ENois/enois-frontend/issues/555)): as últimas 24
  figurinhas escolhidas no seletor ficam no `localStorage` deste aparelho
  (`rede:emotes:recent:v1`, só os códigos; `src/lib/emotes/recent-emotes.ts`). Com algo salvo, o
  seletor abre na aba "Recentes" e a lista do backend vira a aba "Todas"; digitar na busca sempre
  mostra a lista completa. A imagem vem do índice, então código que saiu do catálogo some sozinho.
- **Paginação:** uma página de 40 por vez (`EMOTES_POR_PAGINA` em `src/lib/emotes/use-emotes.ts`),
  pedida ao backend a cada clique. A resposta anterior fica na tela (`placeholderData`) enquanto a
  nova chega, e a busca é debounced (250 ms) antes de virar `q`.
- **Cache:** o índice vai para o `localStorage` (`rede:emotes:index:v3`) e entra como dado inicial do
  react-query, para o primeiro quadro já desenhar figurinha. O que vem do armazenamento é revalidado
  entrada por entrada — só passa código válido e caminho do proxy de imagens.
- **Animação:** decidida no catálogo do backend; o caminho da imagem carrega `&a=1` quando a
  figurinha tem versão em movimento, então o cache do navegador não mistura animada com estática. Na
  grade o seletor usa a miniatura (`variant=thumb`), que nunca é animada.
- **Endereço da imagem:** `emoteImageUrl` prefixa o caminho com a base da API (`apiUrl`). Em produção
  a API mora em outro host, então `isOwnMediaUrl` (`src/lib/api/media.ts`) libera o host da API
  explicitamente — sem isso a figurinha viraria link no texto.
- **Tamanho no chat:** `src/styles.css` casa pelo caminho `/emotes/image/` e dá a toda figurinha a
  mesma caixa quadrada de 28px com `object-fit: contain` (os CDNs dos provedores continuam na regra
  para texto antigo).
- **Procedência e crédito:** as artes não são nossas. O BetterTTV e o FrankerFaceZ **não** licenciam
  os emotes sob Creative Commons — os termos dos dois proíbem copiar, hospedar ou redistribuir sem
  autorização expressa (FFZ: "users are forbidden from downloading, hosting, modifying, or
  redistributing content hosted on FFZ servers without explicit permission from both FFZ and the
  original owner(s)"; BetterTTV: "You may not distribute, modify, transmit, reuse, download, repost,
  copy, or use said Content… for commercial purposes or for personal gain, without express advance
  written permission"), e o uso da API do FFZ por aplicação não ligada ao Twitch também depende de
  permissão. Por isso o rodapé da landing declara a origem (`texts.landing.footer.emotesTitle` /
  `emotes`) e oferece a via de remoção pela página de contato; os Termos de Uso têm a seção
  "15. Figurinhas de terceiros". O aviso não substitui a autorização dos provedores: enquanto ela não
  existir, o uso é acessório e não comercial, sem venda nem licenciamento das imagens.

## `UserAvatar` (`@rede-enois/design-system/domain`)

Avatar reutilizável. Mora no design system (`src/domain/avatar/user-avatar.tsx` do repositório
`enois-design-system`); props e variações estão no Storybook de lá.

## `ThemeToggle` (`src/components/theme-toggle.tsx`)

Alternador de tema claro/escuro/sistema.

**Funcionalidades:**

- Cicla: light → dark → system → light
- Persiste em `localStorage('connect-grow-theme')`
- Aplica classe `dark` no `<html>`
- Escuta mudanças do sistema (`prefers-color-scheme`)

**Funções auxiliares:**

- `getSystemTheme()` - Detecta preferência do sistema
- `applyTheme(theme)` - Aplica tema ao DOM

## `useIsMobile` (`src/hooks/use-mobile.tsx`)

Hook para detectar breakpoint mobile (< 768px).

**Retorno:** `boolean`

## Componentes UI (shadcn/ui)

Os campos de texto do app usam os componentes de formulário de `@rede-enois/design-system/ui`
(as alternativas da enquete já são o `EnqueteComposer` do DS e o compositor de canal, o `Textarea`).
A tipografia de formulário pertence ao DS: não há regra global de tamanho de fonte no frontend
para evitar o zoom automático do iOS ao focar um campo.

46 componentes em `src/components/ui/` gerados pelo shadcn:

| Componente     | Descrição                                                               |
| -------------- | ----------------------------------------------------------------------- |
| Accordion      | Acordeão expansível                                                     |
| Alert          | Alertas                                                                 |
| AlertDialog    | Dialog de confirmação                                                   |
| AspectRatio    | Container com proporção                                                 |
| Avatar         | Avatar com fallback                                                     |
| Badge          | Badge/tag                                                               |
| Breadcrumb     | Navegação breadcrumb                                                    |
| Button         | Botão (variants: default, secondary, outline, ghost, destructive, link) |
| Calendar       | Calendário (date-fns)                                                   |
| Card           | Card com header/content/footer                                          |
| Carousel       | Carrossel (Embla)                                                       |
| Chart          | Gráficos (Recharts)                                                     |
| Checkbox       | Checkbox                                                                |
| Collapsible    | Painel colapsável                                                       |
| Command        | Paleta de comandos (cmdk)                                               |
| ContextMenu    | Menu de contexto                                                        |
| Dialog         | Dialog modal                                                            |
| Drawer         | Drawer mobile (Vaul)                                                    |
| DropdownMenu   | Menu dropdown                                                           |
| Form           | Formulários (react-hook-form)                                           |
| HoverCard      | Card ao hover                                                           |
| Input          | Input de texto                                                          |
| InputOTP       | Input de código OTP                                                     |
| Label          | Label de formulário                                                     |
| Menubar        | Barra de menu                                                           |
| NavigationMenu | Menu de navegação                                                       |
| Pagination     | Paginação                                                               |
| PasswordInput  | Campo de senha com botão de mostrar/ocultar alinhado à caixa            |
| Popover        | Popover                                                                 |
| Progress       | Barra de progresso                                                      |
| RadioGroup     | Grupo de radio buttons                                                  |
| Resizable      | Painéis redimensionáveis                                                |
| ScrollArea     | Área com scroll customizado                                             |
| Select         | Select dropdown                                                         |
| Separator      | Separador visual                                                        |
| Sheet          | Sheet lateral                                                           |
| Sidebar        | Sidebar (shadcn)                                                        |
| Skeleton       | Skeleton loader                                                         |
| Slider         | Slider de intervalo                                                     |
| Sonner         | Toasts (sonner)                                                         |
| Switch         | Toggle switch                                                           |
| Table          | Tabela                                                                  |
| Tabs           | Abas                                                                    |
| Textarea       | Textarea                                                                |
| Toggle         | Botão toggle                                                            |
| ToggleGroup    | Grupo de toggles                                                        |
| Tooltip        | Tooltip                                                                 |

## Emblemas dos selos de contribuição

Cada nível de selo de contribuição tem um emblema fixo em `public/seals/<emblema>.png` (256×256,
fundo transparente): `ajudante`, `contribuinte-serio`, `hardcore`, `tryhard`, `get-a-life`,
`beta-tester`, `exigente`, `esforco-maximo`, `plus-ultra`, `genkidama`. O nome vem do campo `emblem`
que a API devolve em `/users/{username}/seals` e `/seals/criteria`; `sealEmblemSrc`
(`src/lib/seal-emblem.ts`) valida o nome e monta a URL. O emblema aparece em `/selos` (cada nível) e
no cartão do selo no perfil (`ProfileSeals`, via `emblemSrc` do design system). Não há escolha de
emblema: ele é consequência do nível calculado pelo backend. Regras em `docs/CONTRIBUTION_SEALS.md`
do backend.

Os links das evidências no perfil têm largura máxima de 100% do contêiner (`src/styles.css`),
permitindo truncar títulos longos sem estourar o cartão no mobile; URLs e paginação são preservadas.
O corpo do `ProfileCard` que contém os selos usa coluna `minmax(0, 1fr)` para impedir que a largura
intrínseca das evidências expanda o grid antes do truncamento.

## Feed scroll probe

`VirtualizedFeedList` carries an opt-in probe for people who see the feed jump. Opening
`/feed?debug=scroll` turns it on for the browser session (`lib/feed/scroll-debug`): it records every
card that changes height (post id, old and new height, scroll before and after), scroll jumps over
150px in one event and every change of the post list. A "Copiar relatório de rolagem" button copies
the device line plus the last 800 entries to paste in a chat. Off by default; the virtualizer's own
resize runs untouched, the probe only reads around it. No personal data goes in the report.
