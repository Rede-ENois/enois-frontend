import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { texts } from "@/texts";
import type { FigurinhaComunidade } from "@/types/application/figurinhas/figurinha-comunidade";
import type { PreparoDoArquivo } from "@/types/application/figurinhas/preparo-do-arquivo";
import type { EmotePickerDialogProps } from "@/types/components/emotes/emote-picker-dialog-props";
import type { PublicadaNoSeletor } from "@/types/components/emotes/publicada-no-seletor";
import { EmotePickerIcon, EmotePickerTriggerButton } from "@rede-enois/design-system/domain";

import { enderecoDoEnvio, soltarEnderecoDoEnvio } from "./enderecos-do-envio";
import { ListaDoSeletor } from "./lista-do-seletor";

/**
 * Seletor de figurinhas, no formato dos chats: busca e a grade. O clique devolve o CÓDIGO
 * (`KEKW`), que entra no texto como qualquer palavra.
 *
 * A lista é UMA só — populares primeiro, depois o resto em ordem alfabética — e vem PAGINADA do
 * backend (`GET /emotes?page&limit&q`), 40 por vez. Não há filtro por coleção: quem escolhe a
 * figurinha quer achar o código, não saber de qual provedor ela veio.
 *
 * A aba É Nóis é o pacote oficial da plataforma, com a lista inteira — e só ele, nada de BTTV ou
 * FrankerFaceZ. Nada aqui fala com esses provedores: quem mantém o catálogo é o nosso backend, que
 * também serve a imagem (`/emotes/image/...`). É isso que garante que toda figurinha da lista já
 * está no cache do site — e aparece igual no texto de quem lê.
 *
 * A aba Da comunidade é o catálogo feito pela rede (`GET /figurinhas`) e a grade dele é a mesma:
 * busca e página no rodapé. Ao lado das abas fica "Enviar figurinha", que abre o mesmo formulário
 * da página de figurinhas: a publicada entra na frente da grade na hora, com o código para copiar,
 * e o que era envio vira mais uma figurinha para escolher no texto.
 *
 * Aqui ficam o estado de aberto, a aba da abertura, as figurinhas publicadas pela gaveta de envio
 * e o botão que abre: a caixa do seletor é a `ListaDoSeletor`, montada a cada abertura.
 */
export function EmotePickerDialog({
  onOpenChange,
  onSelect,
  protegido = false,
}: EmotePickerDialogProps) {
  const [aberto, setAberto] = useState(false);
  // O que foi publicado pela gaveta do envio. Fica aqui, e não na lista: a gaveta fecha o seletor, e
  // a próxima abertura começa na comunidade com a nova figurinha na frente da página.
  // Junto vai o arquivo que o navegador acabou de enviar: a lista desenha com ela, sem baixar do
  // servidor uma figurinha que o próprio navegador acabou de mandar.
  // A cabeça do seletor: o que fica guardado entre aberturas e as funções estáveis que a gaveta do
  // envio (montada fora daqui) e a lista guardam. O state lido dentro da função é o da última
  // renderização: o efeito escreve o mesmo valor no ref quando pinta, e a lista e a gaveta leem dele
  // — assim o que chega por uma função guardada antes não volta uma publicação no tempo.
  const {
    publicadas,
    setPublicadas,
    ultima,
    setUltima,
    publicadasRef,
    abaAoAbrir,
    setAbaAoAbrir,
    botaoId,
  } = useSeletorGuardado();

  // Os dois ganchos do seletor são estáveis: quem os chama é a gaveta, montada fora daqui, e ela
  // guarda a versão de onde foram tirados.
  const aoPublicar = useCallback(
    (figurinha: FigurinhaComunidade, preparo: PreparoDoArquivo) => {
      // O mesmo objeto nos dois lugares: é por identidade que a lista e a linha se reconhecem.
      const publicada = { figurinha, preparo };
      setPublicadas((atuais) => [publicada, ...atuais]);
      setUltima(publicada);
    },
    [setPublicadas, setUltima],
  );
  const onEnviar = useCallback(() => {
    setAbaAoAbrir("community");
    // O envio é a gaveta do `EnviosFlutuantes`, não um diálogo dentro deste: a lista sai de cena
    // e só volta na próxima abertura, já na comunidade.
    setAberto(false);
    onOpenChange?.(false);
  }, [onOpenChange, setAbaAoAbrir]);

  // Fechar o seletor só o tira de cena: a publicada segue no state (e no endereço dos bytes dela)
  // até a lista tirá-la — criado uma vez, reabrir não cria outro.
  const fechar = useCallback(() => {
    setAberto(false);
    onOpenChange?.(false);
  }, [onOpenChange]);

  const abrir = () => {
    setAberto(true);
    onOpenChange?.(true);
  };

  // A linha "publicada" desenha os bytes que subiram, não o endereço do servidor.
  const linha = useMemo(
    () =>
      ultima
        ? {
            codigo: ultima.figurinha.codigo,
            nome: ultima.figurinha.nome,
            imagem: enderecoDoEnvio(ultima.preparo),
          }
        : undefined,
    [ultima],
  );

  // Trocada a rota com o seletor aberto, o endereço da mais recente iria embora com o diálogo. O
  // desmonte solta o que ficou; o ref diz o que ainda está vivo, escrito a cada mudança.
  const vivas = useRef<PublicadaNoSeletor[]>([]);
  useEffect(() => {
    vivas.current = publicadas;
  }, [publicadas]);
  useEffect(
    () => () => {
      for (const { preparo } of vivas.current) soltarEnderecoDoEnvio(preparo);
    },
    [],
  );

  // A publicada fica na lista entre aberturas: fechar o seletor só troca a aba de baixo, e a
  // próxima abertura começa na comunidade, com ela na frente. O endereço dos bytes só é solto
  // quando a publicada sai de cena: escolhida no texto, ou a lista fechada com a linha à vista.
  const aoEscolherPublicada = useCallback(
    (publicada: PublicadaNoSeletor) => {
      setPublicadas((atuais) => atuais.filter((item) => item !== publicada));
      soltarEnderecoDoEnvio(publicada.preparo);
    },
    [setPublicadas],
  );

  // Quem fecha é a lista (o "Fechar" dela): fechar não tira a publicada da lista.
  const aoFechar = useCallback(() => fechar(), [fechar]);
  // A lista avisa que fechou (o Radix tirou ela da tela, ou a escolha fechou o seletor): o diálogo
  // some com ela — o Radix não o desmonta sozinho, e a próxima abertura mostraria a lista de antes.
  const aoAbertoMudou = useCallback((aberto: boolean) => {
    if (!aberto) setAberto(false);
  }, []);
  const lembrarAbertura = useCallback(
    (aba: "third" | "community") => {
      setAbaAoAbrir(aba);
      setAberto(false);
      onOpenChange?.(false);
    },
    [onOpenChange, setAbaAoAbrir],
  );

  // A lista fechou com a linha de uma publicada à vista (o Radix a tirou, com a gaveta ou sem): é a
  // publicada que a linha mostrava que sai, e a listagem não espera a próxima abertura para não
  // desenhá-la.
  const descartarLinha = useCallback(
    (codigoDaLinha?: string) => {
      const alvo = publicadasRef.current.find((item) => item.figurinha.codigo === codigoDaLinha);
      if (!alvo) return;
      setPublicadas((atuais) => atuais.filter((item) => item !== alvo));
      setUltima((atual) => (atual === alvo ? null : atual));
      soltarEnderecoDoEnvio(alvo.preparo);
    },
    [publicadasRef, setPublicadas, setUltima],
  );
  // Se a gaveta publicou: a linha que ela abriu com (que a lista guardou ao abrir) sai só quando
  // ela fecha sem publicar. A gaveta guarda as funções do antepassado de renderizações antigas,
  // então o estado mora no ref.
  const daGaveta = useRef({ publicou: false });
  const publicouNaGaveta = useCallback(() => {
    daGaveta.current.publicou = true;
  }, []);
  // Publicou algo, a publicação fica na lista; fechou com a linha vazia, o que sai é a linha da
  // publicada anterior que ela estava mostrando.
  const gavetaFechou = useCallback(
    (linhaAoAbrir?: string) => {
      if (linhaAoAbrir && !daGaveta.current.publicou) descartarLinha(linhaAoAbrir);
      daGaveta.current.publicou = false;
    },
    [descartarLinha],
  );

  return (
    <>
      {/* Montada a cada abertura: a próxima começa do começo, na aba que a abertura pedir. */}
      {aberto && (
        <ListaDoSeletor
          onAbertoMudou={aoAbertoMudou}
          aoFecharGaveta={lembrarAbertura}
          aoPublicarNaGaveta={publicouNaGaveta}
          aoFecharAGaveta={gavetaFechou}
          onSelect={onSelect}
          onEnviar={onEnviar}
          abaInicial={abaAoAbrir}
          publicadas={publicadas}
          aoEscolherPublicada={aoEscolherPublicada}
          aoPublicar={aoPublicar}
          linhaPublicada={linha}
          onFormularioFechou={descartarLinha}
          aoFechar={aoFechar}
          protegido={protegido}
        />
      )}

      {/* A caixa da lista cobre o botão, mas ele fica por baixo: fechada, é dele que se abre o
          seletor de novo. */}
      <EmotePickerTriggerButton
        id={botaoId}
        trigger={<EmotePickerIcon />}
        label={texts.emotes.button}
        onOpen={abrir}
      />
    </>
  );
}

export { EmotePickerIcon };

/** O que o seletor guarda entre aberturas, com a cópia viva da lista de publicadas. */
function useSeletorGuardado() {
  const [publicadas, setPublicadas] = useState<PublicadaNoSeletor[]>([]);
  // A publicada mais recente, para a linha do formulário desenhar o mesmo endereço da lista.
  const [ultima, setUltima] = useState<PublicadaNoSeletor | null>(null);
  // A mesma lista em ref, escrita na pintura: a gaveta e a lista guardam funções daqui de
  // renderizações anteriores, e o que chega por elas é lido no ref, não no state capturado.
  const publicadasRef = useRef<PublicadaNoSeletor[]>(publicadas);
  useEffect(() => {
    publicadasRef.current = publicadas;
  }, [publicadas]);
  const [abaAoAbrir, setAbaAoAbrir] = useState<"third" | "community">("third");
  const botaoId = useId();
  // Os setters e o ref são estáveis: entram para o lint, não mudam a função.
  return useMemo(
    () => ({
      publicadas,
      setPublicadas,
      ultima,
      setUltima,
      publicadasRef,
      abaAoAbrir,
      setAbaAoAbrir,
      botaoId,
    }),
    [publicadas, ultima, abaAoAbrir, botaoId],
  );
}
