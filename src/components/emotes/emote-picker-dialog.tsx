import { useCallback, useId, useState } from "react";

import { texts } from "@/texts";
import type { FigurinhaComunidade } from "@/types/application/figurinhas/figurinha-comunidade";
import type { PreparoDoArquivo } from "@/types/application/figurinhas/preparo-do-arquivo";
import type { EmotePickerDialogProps } from "@/types/components/emotes/emote-picker-dialog-props";
import { EmotePickerIcon, EmotePickerTriggerButton } from "@rede-enois/design-system/domain";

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
  const [publicadas, setPublicadas] = useState<
    { figurinha: FigurinhaComunidade; preparo: PreparoDoArquivo }[]
  >([]);
  const [abaAoAbrir, setAbaAoAbrir] = useState<"third" | "community">("third");
  const botaoId = useId();

  // Os dois ganchos do seletor são estáveis: quem os chama é a gaveta, montada fora daqui, e ela
  // guarda a versão de onde foram tirados.
  const aoPublicar = useCallback(
    (figurinha: FigurinhaComunidade, preparo: PreparoDoArquivo) =>
      setPublicadas((atuais) => [{ figurinha, preparo }, ...atuais]),
    [],
  );
  const onEnviar = useCallback(() => {
    setAbaAoAbrir("community");
    // O envio é a gaveta do `EnviosFlutuantes`, não um diálogo dentro deste: a lista sai de cena
    // e só volta na próxima abertura, já na comunidade.
    setAberto(false);
    onOpenChange?.(false);
  }, [onOpenChange]);

  const abrir = () => {
    setAberto(true);
    onOpenChange?.(true);
  };
  const fechar = () => {
    setAberto(false);
    onOpenChange?.(false);
  };

  return (
    <>
      {/* Montada a cada abertura: a próxima começa do começo, na aba que a abertura pedir. */}
      {aberto && (
        <ListaDoSeletor
          onAbertoMudou={fechar}
          onSelect={onSelect}
          onEnviar={onEnviar}
          abaInicial={abaAoAbrir}
          publicadas={publicadas}
          aoPublicar={aoPublicar}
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
