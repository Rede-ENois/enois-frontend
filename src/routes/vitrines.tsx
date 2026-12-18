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
import { requireAuth } from "@/lib/require-auth";
import { ogMetas } from "@/lib/seo";

import { AppContainer } from "@/components/app-container";

const EDITOR_HREF = "/portfolio/editar";
const SEARCH_ID = "vitrines-busca";

const searchSchema = z.object({
  /** A busca fica no endereço: voltar para a lista devolve o termo, e o link pode ser mandado. */
  q: z.string().optional(),
});

export const Route = createFileRoute("/vitrines")({
  beforeLoad: requireAuth,
  validateSearch: searchSchema,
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
 * A lista de vitrines: o que o Explorar mostrava como grade solta mora aqui, atrás da sala
 * "Vitrines" do hub. A própria vitrine fica em destaque com o editor no botão do cabeçalho;
 * abaixo, as demais publicadas, filtradas pela busca e paginadas pelo cursor do servidor.
 *
 * A busca mora no endereço (`?q=`): voltar para a lista devolve o termo e o link pode ser mandado.
 * Ela filtra sobre o que já foi carregado (título e nome de quem publicou) — o servidor pagina por
 * cursor e não tem termo —, e "Carregar mais vitrines" continua trazendo o resto do catálogo.
 *
 * No celular o destaque sai do cartão do título (`destaque` do PageHeader): o card da própria
 * vitrine, maior que os demais e com o compartilhar, espremia a busca lá dentro — lá ele vem logo
 * depois, como primeiro item da lista, e o cartão fica só com o título, o resumo e a busca.
 *
 * Cada leitura falha sozinha: se a própria falha, o aviso com tentar de novo fica no lugar dela e
 * a lista segue; se só a lista falha, a própria continua e o erro vira o estado da lista.
 */
function VitrinesPage() {
  const navigate = Route.useNavigate();
  const query = Route.useSearch().q ?? "";
  const mine = useMyPortfolioEntry();
  const catalog = useShowcaseCatalog();
  const ownUsername = mine.data?.kind === "published" ? mine.data.card.username : undefined;

  const term = query.trim();
  const others = catalog.showcases.filter((showcase) => showcase.username !== ownUsername);
  const visible = filterVitrines(others, term);

  const results: VitrineResultsState = catalog.isPending
    ? { kind: "loading" }
    : catalog.isError && catalog.showcases.length === 0
      ? { kind: "error", onRetry: () => void catalog.refetch() }
      : term.length > 0 && visible.length === 0
        ? { kind: "empty", searched: term.length > 0 }
        : { kind: "ready", showcases: visible };

  const minhaCard = mine.isError ? (
    <PortfolioExploreError
      message={texts.portfolio.loadError}
      retryLabel={texts.portfolio.retry}
      onRetry={() => void mine.refetch()}
    />
  ) : mine.isPending ? (
    <LoadingState />
  ) : (
    <PortfolioCard card={mine.data.card} editorHref={EDITOR_HREF} mine />
  );

  // O mesmo card aparece duas vezes no código e uma só na tela: o cabeçalho guarda a cópia dele
  // para o cartão do título e a esconde no celular (`destaque`); a que aparece no celular é esta,
  // como primeiro item da lista, porque dentro do cartão ele espremia a busca.
  const minhaMobile = minhaCard;

  return (
    <AppContainer>
      <PageHeader
        icon={Briefcase}
        title={texts.portfolio.directoryTitle}
        description={texts.portfolio.directoryDescription}
        actions={
          <Button
            size="sm"
            onClick={() => {
              window.location.assign(EDITOR_HREF);
            }}
          >
            <>{texts.portfolio.editMine}</>
          </Button>
        }
        destaque
      >
        {minhaCard}

        <SearchField
          id={SEARCH_ID}
          value={query}
          onChange={(value) =>
            void navigate({ search: { q: value.trim() ? value : undefined }, replace: true })
          }
          placeholder={texts.portfolio.searchPlaceholder}
        />
      </PageHeader>

      {minhaMobile}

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
