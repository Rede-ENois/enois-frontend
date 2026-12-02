import { useCallback, useEffect, useId, useMemo, useState } from "react";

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
  const [publicadas, setPublicadas] = useState<PublicadaNoSeletor[]>([]);
  // A publicada mais recente, para a linha do formulário desenhar o mesmo endereço da lista.
  const [ultima, setUltima] = useState<PublicadaNoSeletor | null>(null);
  const [abaAoAbrir, setAbaAoAbrir] = useState<"third" | "community">("third");
  const botaoId = useId();

  // Os dois ganchos do seletor são estáveis: quem os chama é a gaveta, montada fora daqui, e ela
  // guarda a versão de onde foram tirados.
  const aoPublicar = useCallback((figurinha: FigurinhaComunidade, preparo: PreparoDoArquivo) => {
    setPublicadas((atuais) => [{ figurinha, preparo }, ...atuais]);
    setUltima({ figurinha, preparo });
  }, []);
  const onEnviar = useCallback(() => {
    setAbaAoAbrir("community");
    // O envio é a gaveta do `EnviosFlutuantes`, não um diálogo dentro deste: a lista sai de cena
    // e só volta na próxima abertura, já na comunidade.
    setAberto(false);
    onOpenChange?.(false);
  }, [onOpenChange]);

  // Fechar o seletor tira da frente dele o que foi publicado nesta sessão — dali em diante quem
  // mostra a figurinha é o catálogo do servidor. O endereço dos bytes segue com a publicada até ela
  // sair da lista: criado uma vez, reabrir não cria outro, e fechar sem ver não segura imagem.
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

  // Só a mais recente sobrevive à lista fechada; trocada a rota com ela ainda na mão, o endereço
  // vai junto no desmonte (e ao substituí-la, se outro caminho não soltou antes).
  useEffect(() => {
    if (!ultima) return;
    const { preparo } = ultima;
    return () => soltarEnderecoDoEnvio(preparo);
  }, [ultima]);

  // Lista fechada, o que fica é o catálogo do servidor: as publicadas saem da frente dele, e os
  // bytes dos endereços que ninguém mais desenha vão junto — reabrir pega a figurinha no catálogo.
  // A mais recente é a exceção: ela ainda tem a linha do formulário, e fica.
  const esquecer = useCallback(
    (figurinha: FigurinhaComunidade) => {
      setPublicadas((atuais) => {
        const alvo = atuais.find((item) => item.figurinha.id === figurinha.id);
        if (!alvo) return atuais;
        // Enquanto a linha do formulário desenha os bytes, o endereço é dela; aqui só sai da lista.
        if (alvo !== ultima && alvo.figurinha.codigo !== linha?.codigo) {
          soltarEnderecoDoEnvio(alvo.preparo);
        }
        return atuais.filter((item) => item !== alvo);
      });
    },
    [linha, ultima],
  );

  const fecharDaLista = useCallback(() => {
    fechar();
    setPublicadas((atuais) => {
      const antigas = atuais.filter((item) => item !== ultima);
      for (const item of antigas) soltarEnderecoDoEnvio(item.preparo);
      return ultima ? [ultima] : [];
    });
  }, [fechar, ultima]);

  // Fechado o formulário, a mais recente perde a linha; com ela fora da lista também, o endereço
  // dos bytes dela vai junto.
  const descartarLinha = useCallback(
    (codigoPublicado?: string) => {
      const publicada =
        ultima ?? publicadas.find((item) => item.figurinha.codigo === codigoPublicado);
      if (!publicada) return;
      if (publicada === ultima) setUltima(null);
      setPublicadas((atuais) => atuais.filter((item) => item !== publicada));
    },
    [publicadas, ultima],
  );

  return (
    <>
      {/* Montada a cada abertura: a próxima começa do começo, na aba que a abertura pedir. */}
      {aberto && (
        <ListaDoSeletor
          onAbertoMudou={fecharDaLista}
          onSelect={onSelect}
          onEnviar={onEnviar}
          abaInicial={abaAoAbrir}
          publicadas={publicadas}
          aoPublicar={aoPublicar}
          linhaPublicada={linha}
          onFormularioFechou={descartarLinha}
          onEsquecer={esquecer}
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
