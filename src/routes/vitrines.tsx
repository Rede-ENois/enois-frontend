import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";
import type { VitrineResultsState } from "@/types/application/portfolio/vitrine-results-state";
import { PortfolioCard, PortfolioExploreError } from "@rede-enois/design-system/domain";
import {
  Button,
  EmptyState,
  LoadingState,
  PageHeader,
  SearchField,
} from "@rede-enois/design-system/ui";
import { Briefcase } from "lucide-react";
import { z } from "zod";

import { showcaseTeaserOf } from "@/lib/portfolio/portfolio-teaser";
import { useMyPortfolioEntry } from "@/lib/portfolio/use-my-portfolio-entry";
import { useShowcaseCatalog } from "@/lib/portfolio/use-showcase-catalog";
import { filterVitrines } from "@/lib/portfolio/vitrine-search";
import { ogMetas } from "@/lib/seo";
import { hasSessionFlag } from "@/lib/session";

import { AppContainer } from "@/components/app-container";
import { OwnVitrineMobile } from "@/components/design-system/own-vitrine-mobile";

const EDITOR_HREF = "/portfolio/editar";
const SEARCH_ID = "vitrines-busca";

export const Route = createFileRoute("/vitrines")({
  // Diretório público: `GET /api/portfolio` responde 200 sem sessão, e o guard aqui derrubava o
  // visitante para o login no primeiro caractere da busca (P0 da revisão de 23/12). A parte
  // privada — o bloco "minha vitrine" e o botão do editor — é decidida no componente.
  validateSearch: (search: Record<string, unknown>): { q?: string } => ({
    /** A busca fica no endereço: voltar para a lista devolve o termo, e o link pode ser mandado. */
    q: typeof search.q === "string" ? search.q : undefined,
  }),
  head: () => ({
    meta: [
      { title: texts.portfolio.directoryTitle },
      { name: "description", content: texts.portfolio.directoryDescription },
      ...ogMetas(texts.portfolio.directoryTitle, texts.portfolio.directoryDescription),
    ],
  }),
  component: VitrinesPage,
});

/**
 * A lista de vitrines: o catálogo publicado pela rede, filtrado pela busca e paginado pelo cursor
 * do servidor. O diretório é **público** — a API de vitrines responde 200 sem sessão; o bloco
 * "minha vitrine" e o botão do editor só existem para quem tem sessão (era `requireAuth` aqui, e o
 * visitante caía no login ao digitar o primeiro caractere).
 *
 * A busca mora no endereço (`?q=`): voltar para a lista devolve o termo e o link pode ser mandado.
 * Ela filtra sobre o que já foi carregado (título e nome de quem publicou) — o servidor pagina por
 * cursor e não tem termo —, e "Carregar mais vitrines" continua trazendo o resto do catálogo.
 * Com termo, a própria vitrine obedece à mesma regra que as outras: sem match, sai de cena — nada
 * de "nenhuma encontrada" com o cartão dela na tela. Enquanto a própria vitrine ainda está em
 * leitura (logado), a grade espera: sem saber o username a excluir, o cartão aparecería duas vezes
 * e depois mudaria de lugar (o flash da revisão).
 *
 * No celular o card da própria vitrine sai do cartão do título (`destaque` do PageHeader esconde
 * o conteúdo extra abaixo de `md`): lá ele aparece como primeiro item da lista
 * (`OwnVitrineMobile`), e a busca fica fora do cabeçalho, visível nos dois tamanhos.
 *
 * Cada leitura falha sozinha: se a própria falha, o aviso com tentar de novo fica no lugar dela e
 * a lista segue; se só a lista falha, a própria continua e o erro vira o estado da lista.
 */
function VitrinesPage() {
  const navigate = Route.useNavigate();
  const query = Route.useSearch().q ?? "";
  const temSessao = hasSessionFlag();
  const mine = useMyPortfolioEntry(temSessao);
  const catalog = useShowcaseCatalog();
  const ownUsername = mine.data?.kind === "published" ? mine.data.card.username : undefined;

  const term = query.trim();
  const others = catalog.showcases.filter((showcase) => showcase.username !== ownUsername);
  const visible = filterVitrines(others, term);
  const minhaNoTermo =
    mine.data?.kind === "published" && filterVitrines([mine.data.card], term).length > 0;
  // O que a grade e o empty state precisam saber: existe um cartão da própria em cena agora?
  const minhaVisivel = temSessao && !!mine.data && (term.length === 0 || minhaNoTermo);

  const results: VitrineResultsState = catalog.isPending
    ? { kind: "loading" }
    : catalog.isError && catalog.showcases.length === 0
      ? { kind: "error", onRetry: () => void catalog.refetch() }
      : temSessao && mine.isPending
        ? { kind: "loading" }
        : visible.length === 0 && !minhaVisivel
          ? { kind: "empty", searched: term.length > 0 }
          : { kind: "ready", showcases: visible };

  const minha = !temSessao ? null : mine.isError ? (
    <PortfolioExploreError
      message={texts.portfolio.loadError}
      retryLabel={texts.portfolio.retry}
      onRetry={() => void mine.refetch()}
    />
  ) : mine.isPending ? (
    <LoadingState />
  ) : !mine.data ? null : term.length > 0 && !minhaNoTermo ? null : (
    <PortfolioCard card={mine.data.card} editorHref={EDITOR_HREF} mine />
  );

  return (
    <AppContainer>
      <PageHeader
        icon={Briefcase}
        title={texts.portfolio.directoryTitle}
        description={texts.portfolio.directoryDescription}
        actions={
          temSessao ? (
            <Button size="sm" onClick={() => void navigate({ to: EDITOR_HREF })}>
              <>{texts.portfolio.editMine}</>
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={() => void navigate({ to: "/entrar", search: { tab: "signup" } })}
            >
              <>{texts.portfolio.visitorCta}</>
            </Button>
          )
        }
        destaque
      >
        {minha}
      </PageHeader>

      <SearchField
        id={SEARCH_ID}
        value={query}
        onChange={(value) =>
          void navigate({ search: { q: value.trim() ? value : undefined }, replace: true })
        }
        placeholder={texts.portfolio.searchPlaceholder}
      />

      <OwnVitrineMobile>{minha}</OwnVitrineMobile>

      {results.kind === "loading" && <LoadingState />}

      {results.kind === "error" && (
        <PortfolioExploreError
          message={texts.portfolio.showcasesLoadError}
          retryLabel={texts.portfolio.retry}
          onRetry={results.onRetry}
        />
      )}

      {results.kind === "empty" && (
        <EmptyState
          icon={Briefcase}
          title={texts.portfolio.directoryTitle}
          description={
            results.searched ? texts.portfolio.searchEmpty : texts.portfolio.emptyDirectory
          }
        />
      )}

      {results.kind === "ready" &&
        results.showcases.map((showcase) => (
          <PortfolioCard
            key={`${showcase.publishedAt}|${showcase.username}`}
            card={showcaseTeaserOf(showcase)}
            editorHref={EDITOR_HREF}
          />
        ))}

      {catalog.hasNextPage && !catalog.isError && (
        <Button
          variant="outline"
          size="sm"
          disabled={catalog.isFetchingNextPage}
          onClick={() => void catalog.fetchNextPage()}
        >
          {catalog.isFetchingNextPage ? texts.portfolio.retry : texts.portfolio.loadMore}
        </Button>
      )}
    </AppContainer>
  );
}
