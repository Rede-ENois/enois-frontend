import { Fragment, createElement, useEffect, useId, useState } from "react";
import type { ReactNode } from "react";

import { texts } from "@/texts";
import type { FigurinhaComunidade } from "@/types/application/figurinhas/figurinha-comunidade";
import type { PreparoDoArquivo } from "@/types/application/figurinhas/preparo-do-arquivo";
import type { EmotePickerItem } from "@/types/components/emotes/emote-picker-item";
import type { EmotePickerTab } from "@/types/components/emotes/emote-picker-tab";
import type { ListaDoSeletorProps } from "@/types/components/emotes/lista-do-seletor-props";
import type { RecentEmote } from "@/types/components/emotes/recent-emote";
import { EmoteCell, EmotePageButton, EmotePickerIcon } from "@rede-enois/design-system/domain";
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  EmptyState,
  LoadingState,
  MetaLine,
  SearchField,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@rede-enois/design-system/ui";

import { resolveCdnUrl } from "@/lib/api/media";
import { getCurrentUserId } from "@/lib/current-user";
import { emoteImageUrl, emotesApi } from "@/lib/emotes/api";
import { filterEnoisEmojis, getEnoisEmojiSrc } from "@/lib/emotes/enois-pack";
import { loadRecentEmotes, rememberRecentEmote } from "@/lib/emotes/recent-emotes";
import { EMOTES_POR_PAGINA, useCatalogoDoSeletor, useEmoteIndex } from "@/lib/emotes/use-emotes";
import { paginaDaComunidade } from "@/lib/figurinhas/pagina-da-comunidade";
import { desenhavel } from "@/lib/figurinhas/preparo-do-arquivo";
import { FIGURINHAS_POR_PAGINA } from "@/lib/figurinhas/use-figurinhas";

import { EnvioDeFigurinha } from "@/components/figurinhas/envio-de-figurinha";

/** Pausa da busca: sem ela, cada tecla vira uma página nova no backend. */
const ESPERA_DA_BUSCA = 250;

/** A rolagem da grade, com a página que está chegando ainda por baixo, apagada. */
const gradeRolavel = (stale: boolean) =>
  `min-h-52 max-h-96 min-w-0 overflow-y-auto overscroll-contain pr-1 ${stale ? "opacity-60 transition-opacity" : ""}`;

/**
 * As caixas que a view do seletor desenha entre as views do DS: a faixa com o envio, a busca, a
 * rolagem da grade, a grade com as colunas das células e o rodapé com o contador e as páginas. Ficam fora do JSX de propósito — o app compõe views do DS, e a caixa de composição é o
 * construtor com o tema, não uma tag aberta na tela.
 */
const caixa = (tema: string, children: ReactNode) =>
  createElement("div", { className: tema }, children);
/**
 * A caixa do seletor: a moldura da view do DS, com a faixa de abas e o envio na mesma grade. As
 * linhas são as mesmas do desenho (título, faixa, busca, grade, rodapé e a dica) — uma por filho.
 * Um nó a mais, como a dica solta, empurrava a grade para a linha elástica e levava o rodapé para
 * fora da caixa.
 */
const TEMA_DO_SELETOR =
  "grid grid-rows-[auto_auto_auto_minmax(0,1fr)_auto_auto] max-h-[85dvh] max-w-md overflow-hidden p-4";
/**
 * No celular o envio vira uma linha inteira em cima das abas: ao lado delas, no mesmo flex da
 * faixa, o botão saía do lugar em que se procura e ficava coberto pela grade. Sozinho na linha,
 * ele aparece como o mesmo botão do formulário.
 *
 * `order` só reordena a pintura, não o espaço: as abas continuam antes do envio no fluxo e, quando
 * a faixa quebra em duas linhas, a quebra acontece entre os dois irmãos. As abas rolavam por cima
 * do botão, e o último rótulo ("Da comunidade") recebia o toque no lugar dele. Empilhada no
 * celular, sem folga entre o envio e as abas, a faixa não sobrepõe — e o envio fica acima das
 * abas na pintura de qualquer jeito.
 */
const TEMA_DA_FAIXA =
  "flex min-w-0 flex-wrap items-center justify-between gap-x-2 max-sm:flex-col max-sm:items-stretch max-sm:gap-y-2";
const TEMA_DAS_ABAS = "min-w-0 max-sm:order-last max-sm:w-full max-sm:[&_[role=tablist]]:flex-wrap";
const TEMA_DO_ENVIO = "relative z-10 max-sm:order-first max-sm:w-full";
/** A faixa de abas e a linha do envio dentro dela (o JSX só compõe as views). */
const caixaDaFaixa = (tema: string, conteudo: ReactNode) =>
  createElement("div", { className: tema }, conteudo);
const TEMA_DAS_CELULAS = "grid grid-cols-8 gap-0.5 sm:grid-cols-10";
const TEMA_DO_RODAPE = "flex items-center justify-between gap-2";
const TEMA_DAS_PAGINAS = "flex items-center gap-1";

/**
 * A busca. O campo do DS já põe a lupa e o espaço dela — desenhar a lupa por fora, como aqui
 * antes, sobrepunha o desenho ao texto do marcador e a lente caía no meio dele.
 */
const BuscaDoSeletor = ({ valor, aoMudar }: { valor: string; aoMudar: (valor: string) => void }) =>
  caixa(
    "min-w-0 py-1",
    <SearchField
      id="busca-do-seletor"
      value={valor}
      onChange={aoMudar}
      placeholder={texts.emotes.searchPlaceholder}
    />,
  );

/** Quantas figurinhas, e as páginas quando há mais de uma: o rodapé da grade. */
function RodapeDoSeletor({
  total,
  page,
  totalPages,
  onPageChange,
}: {
  total: number;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (total === 0) return null;

  return caixa(
    TEMA_DO_RODAPE,
    <>
      <MetaLine>{texts.emotes.count(total)}</MetaLine>

      {totalPages > 1 &&
        caixa(
          TEMA_DAS_PAGINAS,
          <>
            <EmotePageButton
              direction="previous"
              label={texts.emotes.previous}
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            />

            <MetaLine nowrap>{texts.emotes.page(page, totalPages)}</MetaLine>

            <EmotePageButton
              direction="next"
              label={texts.emotes.next}
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            />
          </>,
        )}
    </>,
  );
}

/** A grade das listas locais, com as mesmas colunas da grade de catálogo do DS. */
const GradeDeFigurinhas = ({ children }: { children: ReactNode }) =>
  caixa(TEMA_DAS_CELULAS, children);

const paginaDeTerceiros = (page: number, termo: string) =>
  emotesApi.page(page, EMOTES_POR_PAGINA, termo || undefined);

const paginaDaComunidadeSeletor = (page: number, termo: string) =>
  paginaDaComunidade(page, termo, FIGURINHAS_POR_PAGINA);

/** O código do seletor sem os dois-pontos é o que o campo de escrita insere. */
const codigoDoSeletor = (codigo: string) => codigo.replace(/^:|:$/g, "");

/**
 * A figurinha recém-publicada já no formato da grade (o código cru, sem dois-pontos). O `src` é o
 * endereço local dos bytes que subiram; a célula sabe desenhá-lo sem passar pelo CDN. O endereço
 * é guardado pelo código, e não criado a cada desenho: um `blob:` novo por render é vazamento.
 */
const figurinhaDoSeletor = ({
  figurinha,
  preparo,
}: {
  figurinha: FigurinhaComunidade;
  preparo: PreparoDoArquivo;
}) => {
  let url = enderecosPorCodigo.get(figurinha.codigo);
  if (!url) {
    url = URL.createObjectURL(desenhavel(preparo));
    enderecosLocais.set(url, preparo.mimeType);
    enderecosPorCodigo.set(figurinha.codigo, url);
  }
  return { code: codigoDoSeletor(figurinha.codigo), src: url };
};

/**
 * Endereços que o navegador montou para um arquivo que ele já tem, com o tipo do arquivo: só eles
 * podem ir para `<img src>` sem passar por `resolveCdnUrl` (que manda caminho relativo ao CDN e
 * transformaria a figurinha recém-enviada num 404). A célula continua os conferindo antes de usar.
 */
const enderecosLocais = new Map<string, string>();
const enderecosPorCodigo = new Map<string, string>();

// Listas abertas agora: os endereços das publicadas só são soltos quando a última fecha (a gaveta
// de envio fecha a dela, e a próxima abertura faz os seus).
let listasAbertas = 0;

/**
 * A imagem da célula, ou `undefined` quando ela não pode ir para o `src` como está. O `blob:` só
 * passa quando é deste seletor e do tipo de imagem que o envio aceita — um `blob:` de origem
 * desconhecida nos dados do catálogo não vira `src`.
 */
const desenhoDaCelula = (src?: string): string | undefined => {
  if (!src) return undefined;
  if (!src.startsWith("blob:")) return resolveCdnUrl(emoteImageUrl(src));
  const tipo = enderecosLocais.get(src);
  return tipo?.startsWith("image/") ? src : undefined;
};

/**
 * A imagem que a grade desenha. O catálogo de terceiros já vem com o caminho do proxy; a figurinha
 * da comunidade é uma mídia do site, que passa por `resolveCdnUrl` como em qualquer outro lugar
 * (com o CDN configurado, o arquivo é pedido no próprio CDN).
 */
const comDesenho = (itens: { code: string; src?: string }[]): EmotePickerItem[] =>
  itens.map((item) => ({
    code: item.code,
    src: desenhoDaCelula(item.src),
  }));

/**
 * A caixa aberta do seletor: busca, abas, a grade e o rodapé. Monta a cada abertura — fechar e
 * abrir de novo começa do começo, não no meio de uma busca antiga.
 *
 * A caixa é desta tela, e a view do DS desenha a grade e o rodapé dentro dela (`open` sempre
 * verdadeiro): a view não tem lugar para uma ação que não é aba, e "Enviar figurinha" precisa
 * ficar ao lado das listas para ser achado. A faixa de abas daqui tem os mesmos valores e abas da
 * view, e as duas trocam a mesma aba. Recentes e É Nóis sem busca são listas do aparelho e do
 * pacote: usam as mesmas células do DS, com a mesma geometria da grade.
 */
export function ListaDoSeletor({
  onAbertoMudou,
  onSelect,
  onEnviar,
  abaInicial,
  publicadas,
  aoPublicar,
  protegido = false,
}: ListaDoSeletorProps) {
  const [busca, setBusca] = useState("");
  const [termo, setTermo] = useState("");
  const [pagina, setPagina] = useState(1);
  const [recentes, setRecentes] = useState<RecentEmote[]>(() => loadRecentEmotes());
  // Recentes aparecem por cima do catálogo quando há algo lá (issue #555): a aba de trás segue
  // sendo a de catálogo, então buscar ali cai na lista do backend.
  const [aba, setAba] = useState<EmotePickerTab>(abaInicial);
  // Toda aba de catálogo abre nas Recentes (issue #555); buscar ou escolher outra lista as tira de
  // cena, e é escolher Recentes de volta que as traz.
  const [recentesAFrente, setRecentesAFrente] = useState(recentes.length > 0);
  // Liga o botão ao seletor: são irmãos, e o botão nasce onde o campo de escrita o põe.
  const id = useId();
  // Fechado, o seletor só lê o índice em cache: abrir o campo de escrita não custa requisição. O
  // índice é reserva das entradas antigas — a aba Recentes desenha o que está no aparelho.
  const index = useEmoteIndex(true);
  // A figurinha que saiu do catálogo ainda é a que a pessoa usou: sem miniatura salva e sem índice,
  // é a célula que fica sem imagem — a lista não some.
  const recentesVisiveis = recentes.map((item) => ({
    code: item.code,
    src: item.thumb ?? getEnoisEmojiSrc(item.code) ?? index.get(item.code) ?? undefined,
  }));

  // A busca só vai ao backend depois de uma pausa: cada tecla dispararia uma página nova. O termo
  // e a página voltam ao começo JUNTOS — separados, o app pediria a página atual com o termo novo
  // e logo em seguida a primeira página, dois pedidos para o mesmo resultado.
  useEffect(() => {
    const proximoTermo = busca.trim();
    if (proximoTermo === termo) return;
    const timer = setTimeout(() => {
      setTermo(proximoTermo);
      setPagina(1);
    }, ESPERA_DA_BUSCA);
    return () => clearTimeout(timer);
  }, [busca, termo]);

  // Os endereços das publicadas vivem enquanto houver uma lista aberta.
  useEffect(() => {
    listasAbertas += 1;
    return () => {
      listasAbertas -= 1;
      if (listasAbertas > 0) return;
      for (const url of enderecosLocais.keys()) URL.revokeObjectURL(url);
      enderecosLocais.clear();
      enderecosPorCodigo.clear();
    };
  }, []);

  const mostrarSeletor = (open: boolean) => {
    if (open) return;
    onAbertoMudou(false);
  };

  // Buscar nas Recentes cai no catálogo (a lista inteira, filtrada pelo termo).
  const mostrandoRecentes = recentesAFrente && !busca.trim() && recentesVisiveis.length > 0;
  const mostrandoEnois = aba === "enois";
  const mostrandoComunidade = aba === "community";
  // A grade do DS é todo o catálogo (De terceiros, Da comunidade) e também as Recentes buscadas,
  // que caem nele; Recentes e É Nóis são listas do app, desenhadas aqui.
  const mostrandoGrade = !mostrandoRecentes && aba !== "enois";
  const enoisFiltrados = mostrandoEnois
    ? filterEnoisEmojis(busca).map((item) => ({ code: item.code, src: item.src }))
    : [];
  // A aba que está na grade é a que pede página: trocar de aba não deixa o pedido da anterior em
  // voo para desenhar depois.
  const buscarNaGrade = mostrandoRecentes || mostrandoGrade;
  // Buscar nas Recentes cai na grade de catálogo, e a busca é a da view; É Nóis filtra a lista do
  // app na hora.
  const mostrandoBusca = mostrandoRecentes && Boolean(busca.trim());

  // O formulário de envio é outro diálogo por cima deste. Ele fecha ao publicar: a lista segue
  // aberta, na comunidade, já com a nova figurinha.
  const [envio, setEnvio] = useState(false);
  const abrirEnvio = () => {
    setEnvio(true);
  };

  const escolher = (code: string, thumb?: string) => {
    setRecentes(rememberRecentEmote({ code, thumb: thumb ?? null }));
    onSelect(code);
  };

  // As duas grades de catálogo são a mesma view; o que muda é de onde vem a página. As funções são
  // estáveis (module scope), então cada catálogo guarda a própria página e a própria busca.
  const deTerceiros = useCatalogoDoSeletor(
    "terceiros",
    paginaDeTerceiros,
    pagina,
    termo,
    buscarNaGrade && !mostrandoComunidade,
  );
  const comunidade = useCatalogoDoSeletor(
    "comunidade",
    paginaDaComunidadeSeletor,
    pagina,
    termo,
    buscarNaGrade && mostrandoComunidade,
  );
  const { data, isLoading, isError, isPlaceholderData } = mostrandoComunidade
    ? comunidade
    : deTerceiros;

  // A faixa de abas (a de cá) é a única: a da view fica escondida dentro da moldura que some.
  // Recentes é o estado da abertura, e escolher outra lista as tira de cena; escolher Recentes de
  // volta as traz.
  const escolherAba = (value: string) => {
    setRecentesAFrente(value === "recent");
    setAba(value === "recent" ? "third" : (value as EmotePickerTab));
  };

  const abas = [
    ...(recentesVisiveis.length > 0 && !busca.trim()
      ? [{ value: "recent", label: texts.emotes.tabRecent }]
      : []),
    { value: "enois", label: texts.emotes.tabEnois },
    { value: "third", label: texts.emotes.tabThirdParty },
    { value: "community", label: texts.emotes.tabCommunity },
  ];

  // `src` é o que a grade desenha: a miniatura do proxy (`/api/emotes/...`), como sempre. O
  // clique devolve o caminho CRU do backend (`/emotes/image/...`), que é o formato que o Recentes
  // valida e guarda (`recent-emotes` recusa URL fora do padrão); o do pacote É Nóis
  // (`/emojis/...`) é o mesmo nos dois.
  const crus = mostrandoComunidade
    ? [
        ...(!termo ? publicadas.map(figurinhaDoSeletor) : []),
        ...(data?.items ?? [])
          .filter(
            (emote) =>
              !publicadas.some(({ figurinha }) => codigoDoSeletor(figurinha.codigo) === emote.code),
          )
          .map((emote) => ({ code: emote.code, src: emote.thumb })),
      ]
    : (data?.items ?? []).map((emote) => ({ code: emote.code, src: emote.thumb }));
  const itens = comDesenho(crus);
  // O item volta do clique com o `src` desenhado; o Recentes precisa do cru por trás dele.
  const cruPorDesenho = new Map(crus.map((item, indice) => [itens[indice]?.src, item.src]));
  // Os bytes das publicadas não voltam pelo clique: o Recentes guarda o endereço do servidor.
  const caminhoCru = (item: EmotePickerItem) => cruPorDesenho.get(item.src) ?? item.src;

  // As listas do aparelho e do pacote desenham aqui, nas mesmas células do DS; as de catálogo
  // desenham pela view, que também traz carregando, erro e o rodapé de páginas.
  const locais = comDesenho(mostrandoRecentes ? recentesVisiveis : enoisFiltrados);

  return (
    <>
      {/* O segundo diálogo (o formulário) vai para o corpo: dentro de outro modal, o Radix o põe
          atrás da lista, e o envio parecia não abrir. Da escrita, ele continua no corpo pela
          fileira do Radix. */}
      <Dialog open onOpenChange={mostrarSeletor} modal={!protegido}>
        <DialogContent {...{ className: TEMA_DO_SELETOR }}>
          <DialogHeader>
            <DialogTitle>{texts.emotes.title}</DialogTitle>
          </DialogHeader>

          {caixaDaFaixa(
            TEMA_DA_FAIXA,
            <>
              {caixaDaFaixa(
                TEMA_DAS_ABAS,
                <Tabs value={mostrandoRecentes ? "recent" : aba} onValueChange={escolherAba}>
                  <TabsList>
                    {abas.map((item) => (
                      <TabsTrigger key={item.value} value={item.value}>
                        {item.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>,
              )}

              {caixaDaFaixa(
                TEMA_DO_ENVIO,
                <Button
                  type="button"
                  size="sm"
                  {...{ className: "max-sm:w-full" }}
                  onClick={abrirEnvio}
                >
                  {texts.emotes.botaoEnviar}
                </Button>,
              )}
            </>,
          )}

          {mostrandoBusca || mostrandoGrade ? (
            // A grade da view é todo o catálogo (De terceiros, Da comunidade) e as Recentes buscadas:
            // mesmas células, mesmas colunas e a mesma rolagem, sem estado de carregando, porque a
            // página anterior fica na tela, apagada, até a nova chegar. O fragmento não conta
            // como caixa: a busca, a grade e o rodapé ficam nas linhas delas da caixa de fora.
            <Fragment>
              <BuscaDoSeletor valor={busca} aoMudar={setBusca} />

              {isLoading && <LoadingState label={texts.emotes.loading} />}

              {caixa(
                gradeRolavel(isPlaceholderData),
                <>
                  {isError ? (
                    <EmptyState title={texts.emotes.error} />
                  ) : (
                    <GradeDeFigurinhas>
                      {itens.map((item) => (
                        <EmoteCell
                          key={item.code}
                          code={item.code}
                          src={item.src}
                          onSelect={() => escolher(item.code, caminhoCru(item))}
                        />
                      ))}
                    </GradeDeFigurinhas>
                  )}
                </>,
              )}

              {!isError && (data?.total ?? 0) === 0 && !isLoading && (
                <EmptyState title={texts.emotes.empty} />
              )}

              <RodapeDoSeletor
                total={data?.total ?? 0}
                page={data?.page ?? 1}
                totalPages={data?.totalPages ?? 1}
                onPageChange={setPagina}
              />
            </Fragment>
          ) : (
            <Fragment>
              <BuscaDoSeletor valor={busca} aoMudar={setBusca} />

              {caixa(
                gradeRolavel(false),
                <>
                  {locais.length === 0 ? (
                    <EmptyState title={texts.emotes.empty} />
                  ) : (
                    <GradeDeFigurinhas>
                      {locais.map((item) => (
                        <EmoteCell
                          key={item.code}
                          code={item.code}
                          src={item.src}
                          onSelect={() => escolher(item.code, caminhoCru(item))}
                        />
                      ))}
                    </GradeDeFigurinhas>
                  )}
                </>,
              )}

              {locais.length > 0 &&
                caixa(TEMA_DO_RODAPE, <MetaLine>{texts.emotes.count(locais.length)}</MetaLine>)}
            </Fragment>
          )}

          <Dialog open={envio} onOpenChange={setEnvio}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{texts.figurinhas.envio.titulo}</DialogTitle>
              </DialogHeader>

              <EnvioDeFigurinha
                logado={Boolean(getCurrentUserId())}
                aoPublicar={aoPublicar}
                aoFechar={() => setEnvio(false)}
              />
            </DialogContent>
          </Dialog>

          {/* A dica do rodapé é a mesma da view, e diz como o código entra no texto. */}
          <MetaLine {...{ className: "pt-2" }}>{texts.emotes.hint}</MetaLine>
        </DialogContent>
      </Dialog>
    </>
  );
}

export { EmotePickerIcon };
