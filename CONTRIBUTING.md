# Como contribuir

Obrigado pelo interesse. Este é o frontend do **Énóis** (React 19 + TanStack Start, SSR). O backend
fica no repositório `enois-backend` — muita coisa só faz sentido com os dois no ar (veja o README).

Antes de começar: leia o [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md). Falha de segurança **não** vira
issue — o canal está no [`SECURITY.md`](SECURITY.md).

Este documento explica **como entrar** no projeto. As regras de código, lint, testes e o contrato do
design system ficam em [`docs/desenvolvimento.md`](docs/desenvolvimento.md) — leia antes de abrir a
primeira PR.

## Formas de contribuição aceitas

- Reportar bug, com o caminho para reproduzir.
- Sugerir melhoria, com o problema que ela resolve.
- Corrigir bug, escrever teste, melhorar texto ou documentação.
- Implementar uma feature já aprovada na issue.

Não passam: refatoração sem relação com a tarefa, dependência nova sem justificativa, e qualquer
mudança que esconda problema de segurança em vez de tratá-lo pelo `SECURITY.md`.

## Como reportar bug ou sugerir melhoria

Abra a issue pelo template (`Bug report` ou `Feature request` ao clicar em **New issue**). Para o
bug, o que faz a diferença:

- o que você fez, o que esperava e o que aconteceu;
- a URL da tela e o navegador (e o aparelho, se for celular);
- print ou gravação, se couber.

Para a sugestão, diga qual problema ela resolve — não só o que a tela deveria ter.

## Onde estão as tarefas disponíveis

- Issues abertas sem ninguém atribuído nos repositórios `Rede-ENois/enois-frontend`,
  `enois-backend` e `enois-design-system`.
- Para começar, prefira as marcadas `good first issue`. Se não houver, pergunte em uma issue que
  pareça razoável — o mantenedor confirma antes de você gastar tempo.

**Toda contribuição começa por uma issue com plano**, e a PR cita a issue (`Closes #123`). A issue
diz o que será feito e como será provado; sem ela, a PR volta sem revisão.

## Como iniciar e submeter

1. Abra (ou escolha) a issue. Em mudança de comportamento, descreva ali o plano em poucas linhas.
2. Faça o fork de `Rede-ENois/enois-frontend` e clone o seu fork.
3. Adicione o repositório original:
   `git remote add upstream git@github.com:Rede-ENois/enois-frontend.git`
4. Crie a branch a partir da `qa` atualizada, com prefixo `feat/`, `fix/`, `chore/` ou `refactor/`:

```bash
git fetch upstream && git checkout -b feat/minha-mudanca upstream/qa
```

5. Instale e rode o projeto. O `node_modules` vem do GitHub Packages e pede um token com
   `read:packages`; o dev precisa do backend no ar.

   ```bash
   export NODE_AUTH_TOKEN=ghp_seu_token   # token com read:packages
   npm install
   npm run dev
   ```

6. Antes de abrir a PR, leia a seção [Antes de abrir a PR](docs/desenvolvimento.md#antes-de-abrir-a-pr) de `docs/desenvolvimento.md`
   e deixe lint, typecheck, testes e build verdes.
7. Commite em português, no imperativo e com escopo — `fix(blog): o post do blog abre, com conteúdo e ações`
   — e suba a branch.
8. Abra a PR contra **`qa`** (o fluxo é `feature` → `qa` → `main`), com o template do tipo da
   mudança (`feature.md`, `fix.md` ou `chore.md`). Descreva **como você verificou**: "roda" não é
   verificação. Se a mudança aparece na tela, diga no navegador o que você viu.

Uma PR com o histórico inteiro do fork (centenas de commits e arquivos) não é revisável: parta
sempre da `qa` atualizada.

## Critérios de aceitação e revisão

Uma PR só é revisada se cumprir os seis pontos abaixo. PR que não cumpre volta sem revisão.

1. **Uma feature por PR.** Correção de bug, refactor e feature não viajam juntos.
2. **Teste para cada mudança de comportamento.** Bug corrigido tem teste de regressão que falha no
   código antigo. Teste e implementação no mesmo commit.
3. **Documentação atualizada no mesmo PR.** `docs/` descreve o que existe, não o que se pretende.
4. **Sem comentário narrando o óbvio.** Comentário registra restrição que o código não mostra.
5. **Lint, typecheck, teste e build verdes antes do push.** Sem `eslint-disable`, `@ts-ignore` ou
   `as any` novo.
6. **Issue de origem**, com o plano de implementação.

Na revisão, o mantenedor pode pedir mudanças; ajuste na mesma branch e responda nos comentários. O
merge exige aprovação de alguém que não empurrou o código, e `qa` → `main` é feito pelos mantenedores
depois que a mudança é validada na qa.

Uso de IA é aceito: marque a caixa no checklist do template e responda pelo código — as regras estão
em [`docs/desenvolvimento.md`](docs/desenvolvimento.md#contribuições-com-ia).
