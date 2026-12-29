# Projetos da comunidade

Rotas do módulo `COMMUNITY_PROJECTS`: catálogo em `/projetos`, detalhe em
`/projetos/{username}/{slug}` e painel em `/projetos/painel`.

## Caminho para o painel

O catálogo mostra o atalho "Meus projetos" para quem está autenticado. O detalhe
mostra o mesmo atalho apenas quando a API confirma `owned`, junto das ações do
dono. O visitante não vê ações de edição ou exclusão.

## Edição e exclusão pelo detalhe

Quando `owned` é verdadeiro, o detalhe monta a view `ProjectOwnerActions` do
design system:

- **Editar projeto** abre o `ProjectFormDialog` já preenchido. Salvar chama
  `PATCH /community-projects/{id}`; um projeto `PUBLISHED` continua publicado,
  sem nova moderação. A tela invalida o prefixo de cache `["projects"]` e troca
  de rota se o `slug` (ou o `username`) mudar.
- **Excluir projeto** pede confirmação no `ConfirmDialog` e chama
  `DELETE /community-projects/{id}`. A exclusão é imediata e física no backend:
  o projeto sai do catálogo, do painel e do sorteio do destaque. Em sucesso, o
  cache de projetos é invalidado e a tela volta para `/projetos`; em falha, o
  aviso aparece e a página permanece.
- O painel `/projetos/painel` continua com o gerenciamento dos próprios
  projetos e usa a mesma mensagem de erro ao excluir.

## Capa do projeto

O formulário aceita as duas formas, mantendo o campo opcional de URL:

- **Upload** pelo pipeline de mídia com propósito `COVER`
  (`useMediaUpload`), com preview, botão de remover e estado de envio. Enquanto
  o upload está pendente o botão de salvar fica desabilitado; erro de upload
  mostra aviso e preserva o valor anterior do formulário. Resposta atrasada de
  um envio antigo não sobrescreve o formulário fechado ou reaberto.
- **URL externa** no campo de capa. O backend valida que a URL é `http(s)`
  pública ao criar ou editar; projeto sem capa usa o degradê na exibição.

## Projeto em destaque no feed

A view `FeaturedProjectCard` do design system é montada no rail direito do feed,
**depois de "Jogos hoje" e antes das sugestões**, apenas no desktop. O container
`FeaturedProjectCard` busca `GET /community-projects/featured`.

O backend sorteia um projeto `PUBLISHED` a cada requisição, ignorando autores
removidos ou banidos; qualquer projeto publicado é elegível, mesmo sem capa.
O endpoint responde `204` quando não há projeto elegível. O front:

- só consulta quando está autenticado, no desktop, fora do modo econômico
  (`useLiteMode`) e com as preferências carregadas sem `liteMode`/`batataMode` e
  sem `COMMUNITY_PROJECTS` entre os módulos desativados;
- mostra o esqueleto acessível enquanto carrega e um erro discreto com "Tentar
  de novo" se a requisição falhar;
- não renderiza nada quando a API não tem projeto elegível ou quando o card está
  desabilitado;
- liga o cartão ao detalhe `/projetos/{username}/{slug}` e o link "Ver todos os
  projetos" a `/projetos`. Se `username` vier nulo, o cartão aponta para o
  catálogo em vez de montar um link quebrado.

## Dependências coordenadas

- **Backend:** `GET /community-projects/featured` e a validação de capa `http(s)`
  vêm do PR do backend referenciando a issue #1522.
- **Design system:** as views `ProjectOwnerActions`, `FeaturedProjectCard`, o
  callback opcional `onUploadImage` do `ProjectFormDialog` e os textos padrão
  foram publicados na versão `0.54.5`; a `qa` usa
  `@rede-enois/design-system: ^0.54.5` no `package.json` e no lock.
- **Fase 3:** a integração entre projetos do perfil e projetos da comunidade foi
  adiada para a issue #1539, conforme a decisão registrada na #1522.
