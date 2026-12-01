import { useEffect, useState } from "react";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { texts } from "@/texts";
import type { AvisoDeEnvio } from "@/types/application/figurinhas/aviso-de-envio";
import type { EnvioPermitido } from "@/types/application/figurinhas/envio-permitido";
import type { PreparoDoArquivo } from "@/types/application/figurinhas/preparo-do-arquivo";
import type { EnvioDeFigurinhaProps } from "@/types/components/figurinhas/envio-de-figurinha-props";
import { FigurinhaComunidadeEnvio, FigurinhaComunidadeRow } from "@rede-enois/design-system/domain";
import { ImageCropDialog } from "@rede-enois/design-system/patterns";
import { Button, EmptyState, useToast } from "@rede-enois/design-system/ui";

import { figurinhasApi } from "@/lib/figurinhas/api";
import { CODIGO_COMUNIDADE, decidirEnvio, publicarFigurinha } from "@/lib/figurinhas/load";
import {
  desenhavel,
  prepararArquivo,
  recorteComoFigurinha,
} from "@/lib/figurinhas/preparo-do-arquivo";

/**
 * O que dizer para cada recusa: a local (`sintomaDoArquivo`) e a do servidor, pelo código. O
 * "Não foi possível enviar" fica só para o que não tem explicação própria (rede, servidor fora).
 */
const MENSAGENS: Record<string, string> = {
  FIGURINHA_ARQUIVO_GRANDE: texts.figurinhas.envio.arquivoGrande,
  FIGURINHA_FORMATO: texts.figurinhas.envio.formato,
  FIGURINHA_DIMENSOES: texts.figurinhas.envio.dimensoes,
  FIGURINHA_IMAGEM_INVALIDA: texts.figurinhas.envio.imagemInvalida,
  FIGURINHA_CODIGO_INVALIDO: texts.figurinhas.envio.codigoInvalido,
  FIGURINHA_CODIGO_RESERVADO: texts.figurinhas.envio.codigoReservadoErro,
  FIGURINHA_CODIGO_EM_USO: texts.figurinhas.envio.codigoEmUso,
  FIGURINHA_CODIGO_BANIDO: texts.figurinhas.envio.codigoBanido,
  FIGURINHA_NOME_OBRIGATORIO: texts.figurinhas.envio.nomeObrigatorio,
  FIGURINHA_NOME_LONGO: texts.figurinhas.envio.nomeLongo,
  FIGURINHA_NOME_NAO_PERMITIDO: texts.figurinhas.envio.nomeNaoPermitido,
  FIGURINHA_LIMITE_ATINGIDO: texts.figurinhas.envio.limiteAtingido,
  FIGURINHA_ENVIO_NAO_ENCONTRADO: texts.figurinhas.envio.envioExpirado,
  FIGURINHA_IMAGEM_NAO_ENVIADA: texts.figurinhas.envio.imagemNaoEnviada,
  FIGURINHAS_INDISPONIVEIS: texts.figurinhas.envio.envioIndisponivel,
  FIGURINHAS_ENVIO_FALHOU: texts.figurinhas.envio.envioIndisponivel,
  EMAIL_NOT_VERIFIED: texts.figurinhas.envio.emailNaoVerificado,
  UNAUTHENTICATED: texts.figurinhas.envio.sessaoExpirada,
  NETWORK_ERROR: texts.figurinhas.envio.rede,
  // 403 do filtro de sessão por cookie: o servidor recusou a requisição, não é a conexão.
  CSRF_REQUIRED: texts.figurinhas.envio.falhou,
  RATE_LIMIT_EXCEEDED: texts.figurinhas.envio.falhou,
};

/** Quem não pode enviar vê um aviso no lugar do formulário, com o caminho para destravar. */
function FigurinhaComunidadeAviso({
  titulo,
  texto,
  acao,
  onAcao,
}: {
  titulo: string;
  texto: string;
  acao: string;
  onAcao: () => void;
}) {
  return (
    <EmptyState title={titulo} description={texto}>
      <Button size="sm" onClick={onAcao}>
        {acao}
      </Button>
    </EmptyState>
  );
}

/** Texto do porquê a conta não pode enviar ainda, com o número de reputação. */
function motivoDoEnvio(permissao: EnvioPermitido): string {
  return texts.figurinhas.envio.reputacaoBaixa(permissao.reputacao, permissao.reputacaoMinima);
}

/**
 * Envio de uma figurinha para o catálogo da comunidade.
 *
 * Antes do formulário a tela pergunta ao servidor se a conta pode enviar (reputação mínima);
 * quem não pode vê o que falta, com os números. O botão só libera com imagem,
 * código no formato e nome. A checagem da imagem acontece duas vezes: aqui, para dizer o que
 * corrigir antes de subir, e no servidor, que é quem decide. A figurinha publicada aparece na hora
 * abaixo do formulário com o código para copiar.
 *
 * Escolher a imagem abre o mesmo recorte da foto de perfil; o que passar de 400×400 é reduzido
 * sozinho (GIF e SVG entram como vêm, sem recorte). `aoPublicar` deixa o seletor mostrar a nova na
 * hora, sem esperar o cache expirar, e `aoFechar` fecha o formulário aberto por cima dele.
 */
export function EnvioDeFigurinha({ logado, aoPublicar, aoFechar }: EnvioDeFigurinhaProps) {
  const [imagem, setImagem] = useState<PreparoDoArquivo | null>(null);
  // A imagem escolhida enquanto o recorte está aberto: o recorte é que vira a figurinha.
  const [recorte, setRecorte] = useState<{ blob: Blob; src: string } | null>(null);
  const [codigo, setCodigo] = useState("");
  const [nome, setNome] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  // O que já é a figurinha, no navegador: o código e a imagem vinda dos bytes enviados.
  const [publicada, setPublicada] = useState<{ codigo: string; nome: string; src: string } | null>(
    null,
  );
  const [seletor, setSeletor] = useState(0);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const consultaDaPermissao = useQuery({
    queryKey: ["figurinhas", "envio-permitido"],
    queryFn: figurinhasApi.envioPermitido,
    enabled: logado,
    staleTime: 60_000,
  });
  const permissao = decidirEnvio(consultaDaPermissao.data);

  // A figurinha recém-publicada é desenhada do arquivo enviado, não do endereço do servidor:
  // baixá-la do bucket é o que demorava, e os bytes são exatamente a mesma imagem.
  useEffect(() => {
    if (!publicada) return;
    return () => URL.revokeObjectURL(publicada.src);
  }, [publicada]);

  // A URL do recorte vive enquanto ele está aberto; trocar ou fechar solta o objeto.
  useEffect(() => {
    if (!recorte) return;
    return () => URL.revokeObjectURL(recorte.src);
  }, [recorte]);

  const codigoLimpo = codigo
    .trim()
    .replace(/^:+|:+$/g, "")
    .toLowerCase();

  const escolher = async (escolhido: File | null) => {
    setErro(null);
    setImagem(null);
    if (!escolhido) return;
    // GIF e SVG não têm o que recortar sem perder a graça (a animação, o vetor): entram como vêm.
    const animado =
      escolhido.type === "image/gif" ||
      escolhido.type === "image/svg+xml" ||
      /\.(gif|svg)$/i.test(escolhido.name);
    if (animado) {
      setImagem(await prepararArquivo(escolhido, escolhido.name));
      return;
    }
    setRecorte({ blob: escolhido, src: URL.createObjectURL(escolhido) });
  };

  const concluirRecorte = async (blob: Blob) => {
    setImagem(await recorteComoFigurinha(blob));
    setRecorte(null);
  };

  const enviar = async () => {
    if (!imagem) return;
    setEnviando(true);
    setErro(null);
    const resultado = await publicarFigurinha(imagem, codigo, nome);
    setEnviando(false);
    if (!resultado.ok) {
      setErro(MENSAGENS[resultado.erro] ?? texts.figurinhas.envio.falhou);
      return;
    }
    setPublicada({
      codigo: resultado.figurinha.codigo,
      nome: resultado.figurinha.nome,
      src: URL.createObjectURL(desenhavel(resultado.preparo)),
    });
    toast(texts.figurinhas.envio.publicado, "success");
    setImagem(null);
    setCodigo("");
    setNome("");
    setSeletor((atual) => atual + 1);
    void queryClient.invalidateQueries({ queryKey: ["figurinhas"] });
    aoPublicar?.(resultado.figurinha, resultado.preparo);
    aoFechar?.();
  };

  const aviso: AvisoDeEnvio | null = !logado
    ? {
        titulo: texts.figurinhas.envio.titulo,
        texto: texts.figurinhas.envio.login,
        acao: texts.figurinhas.envio.entrar,
        onAcao: () => void navigate({ to: "/entrar", search: { tab: "login" } }),
      }
    : imagem?.grande
      ? {
          // A redução automática não deu conta do arquivo: melhor avisar aqui do que só no envio.
          titulo: texts.figurinhas.envio.titulo,
          texto: texts.figurinhas.envio.arquivoGrandeReducao,
          acao: texts.figurinhas.envio.escolherOutra,
          onAcao: () => setImagem(null),
        }
      : !permissao.pode
        ? {
            titulo: texts.figurinhas.envio.envioSemReputacao,
            // Sem a resposta do servidor não há número para mostrar: "Você tem 0" seria mentira.
            texto:
              permissao.reputacaoMinima > 0
                ? `${motivoDoEnvio(permissao)} ${texts.figurinhas.envio.reputacaoAjuda}`
                : texts.figurinhas.envio.reputacaoVerificando,
            acao:
              permissao.reputacaoMinima > 0
                ? texts.figurinhas.envio.diretrizes
                : texts.figurinhas.envio.reputacaoRecarregar,
            onAcao:
              permissao.reputacaoMinima > 0
                ? () => void navigate({ to: "/diretrizes" })
                : () => void consultaDaPermissao.refetch(),
          }
        : null;

  if (aviso) {
    return <FigurinhaComunidadeAviso {...aviso} />;
  }

  return (
    <>
      <FigurinhaComunidadeEnvio
        logado={logado}
        codigo={codigo}
        onCodigoChange={setCodigo}
        nome={nome}
        onNomeChange={setNome}
        onArquivo={(escolhido) => void escolher(escolhido)}
        arquivoReset={seletor}
        enviando={enviando}
        podeEnviar={!!imagem && CODIGO_COMUNIDADE.test(codigoLimpo) && !!nome.trim()}
        onEnviar={() => void enviar()}
        erro={erro}
        avisoArquivo={
          imagem
            ? imagem.reduzida
              ? texts.figurinhas.envio.imagemReduzida
              : texts.figurinhas.envio.imagemPronta(imagem.largura, imagem.altura)
            : null
        }
        labels={{
          titulo: texts.figurinhas.envio.titulo,
          intro: texts.figurinhas.envio.intro,
          arquivo: texts.figurinhas.envio.arquivo,
          ajudaArquivo: texts.figurinhas.envio.arquivoAjuda,
          codigo: texts.figurinhas.envio.codigo,
          codigoExemplo: texts.figurinhas.envio.codigoExemplo,
          codigoAjuda: texts.figurinhas.envio.codigoAjuda,
          codigoReservado: texts.figurinhas.envio.codigoReservado,
          nome: texts.figurinhas.envio.nome,
          nomeAjuda: texts.figurinhas.envio.nomeAjuda,
          dica: texts.figurinhas.envio.dica,
          enviar: texts.figurinhas.envio.enviar,
          enviando: texts.figurinhas.envio.enviando,
          diretrizes: texts.figurinhas.envio.diretrizes,
          entrar: texts.figurinhas.envio.entrar,
          login: texts.figurinhas.envio.login,
        }}
        onAbrirDiretrizes={() => void navigate({ to: "/diretrizes" })}
        onEntrar={() => void navigate({ to: "/entrar", search: { tab: "login" } })}
      >
        {publicada && (
          <FigurinhaComunidadeRow
            codigo={publicada.codigo}
            nome={publicada.nome}
            imagem={publicada.src}
          />
        )}
      </FigurinhaComunidadeEnvio>

      {recorte && (
        <ImageCropDialog
          open
          onOpenChange={(aberto) => {
            if (!aberto) setRecorte(null);
          }}
          imageSrc={recorte.src}
          aspect={1}
          title={texts.figurinhas.envio.recorte}
          onCropComplete={concluirRecorte}
        />
      )}
    </>
  );
}
