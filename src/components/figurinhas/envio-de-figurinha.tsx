import { useCallback, useEffect, useState } from "react";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { texts } from "@/texts";
import type { AvisoDeEnvio } from "@/types/application/figurinhas/aviso-de-envio";
import type { EnvioPermitido } from "@/types/application/figurinhas/envio-permitido";
import type { FigurinhaComunidade } from "@/types/application/figurinhas/figurinha-comunidade";
import { FigurinhaComunidadeEnvio, FigurinhaComunidadeRow } from "@rede-enois/design-system/domain";
import { ImageCropDialog } from "@rede-enois/design-system/patterns";
import { Button, EmptyState, useToast } from "@rede-enois/design-system/ui";

import { figurinhasApi } from "@/lib/figurinhas/api";
import { CODIGO_COMUNIDADE, publicarFigurinha } from "@/lib/figurinhas/load";
import { abaixoDoLimite } from "@/lib/figurinhas/reduzir";

/** O que dizer para cada recusa: a local (`sintomaDoArquivo`) e a do servidor, pelo código. */
const MENSAGENS: Record<string, string> = {
  FIGURINHA_ARQUIVO_GRANDE: texts.figurinhas.envio.arquivoGrande,
  FIGURINHA_FORMATO: texts.figurinhas.envio.formato,
  FIGURINHA_DIMENSOES: texts.figurinhas.envio.dimensoes,
  FIGURINHA_CODIGO_INVALIDO: texts.figurinhas.envio.codigoInvalido,
  FIGURINHA_CODIGO_RESERVADO: texts.figurinhas.envio.codigoReservadoErro,
  FIGURINHA_CODIGO_EM_USO: texts.figurinhas.envio.codigoEmUso,
  REPUTACAO_INDISPONIVEL: texts.figurinhas.envio.reputacaoTitulo,
  LOW_REPUTATION: texts.figurinhas.envio.semPermissao,
  RATE_LIMIT_EXCEEDED: texts.figurinhas.envio.falhou,
};

/** Quem não pode enviar vê um aviso no lugar do formulário, com o caminho para destravar. */
function FigurinhaComunidadeAviso({
  texto,
  acao,
  onAcao,
}: {
  texto: string;
  acao: string;
  onAcao: () => void;
}) {
  return (
    <EmptyState title={texts.figurinhas.envio.titulo} description={texto}>
      <Button size="sm" onClick={onAcao}>
        {acao}
      </Button>
    </EmptyState>
  );
}

/** Texto do porquê a conta não pode enviar ainda, com o número de reputação quando há. */
function motivoDoEnvio(permissao: EnvioPermitido): string {
  if (permissao.motivo === "IDENTITY_REQUIRED") return texts.figurinhas.envio.reputacaoIdentidade;
  return texts.figurinhas.envio.reputacaoBaixa(permissao.reputacao, permissao.reputacaoMinima);
}

/**
 * Envio de uma figurinha para o catálogo da comunidade.
 *
 * Antes do formulário a tela pergunta ao servidor se a conta pode enviar (identidade verificada e
 * reputação mínima); quem não pode vê o que falta, com os números. O botão só libera com imagem,
 * código no formato e nome. A checagem da imagem acontece duas vezes: aqui, para dizer o que
 * corrigir antes de subir, e no servidor, que é quem decide. A figurinha publicada aparece na hora
 * abaixo do formulário com o código para copiar.
 *
 * A imagem escolhida abre o recorte da tela (o mesmo da foto de perfil), e o recorte é quadrado
 * como a figurinha. Imagem que ainda passa de 400×400 em algum lado é encolhida na hora, sem
 * aviso: a pessoa só vê a figurinha pronta.
 *
 * `aoPublicar` deixa o seletor de figurinhas mostrar a nova na hora, sem esperar o cache expirar.
 */
export function EnvioDeFigurinha({
  logado,
  aoPublicar,
}: {
  logado: boolean;
  aoPublicar?: (figurinha: FigurinhaComunidade) => void;
}) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [codigo, setCodigo] = useState("");
  const [nome, setNome] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [publicada, setPublicada] = useState<FigurinhaComunidade | null>(null);
  const [seletor, setSeletor] = useState(0);
  // O arquivo escolhido antes do recorte: o recorte devolve o quadrado como `arquivo`.
  const [recortando, setRecortando] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: permissao } = useQuery({
    queryKey: ["figurinhas", "envio-permitido"],
    queryFn: figurinhasApi.envioPermitido,
    enabled: logado,
    staleTime: 60_000,
  });

  const codigoLimpo = codigo
    .trim()
    .replace(/^:+|:+$/g, "")
    .toLowerCase();

  // O endereço da imagem em recorte é criado uma vez; sai quando o recorte fecha, por qualquer caminho.
  useEffect(() => {
    if (!recortando) return;
    return () => URL.revokeObjectURL(recortando);
  }, [recortando]);

  const escolherArquivo = async (escolhido: File | null) => {
    setErro(null);
    if (!escolhido) {
      setArquivo(null);
      return;
    }
    // GIF animado e SVG são vetor/quadros: o recorte só tem o primeiro desenho, então eles seguem
    // sem recorte. O resto abre o recorte da tela.
    if (escolhido.type !== "image/gif" && escolhido.type !== "image/svg+xml") {
      setRecortando(URL.createObjectURL(escolhido));
      return;
    }
    setArquivo(await abaixoDoLimite(escolhido));
  };

  const aoRecortar = useCallback(async (blob: Blob) => {
    const extensao = blob.type === "image/png" ? "png" : "jpg";
    const recortada = new File([blob], `figurinha.${extensao}`, { type: blob.type });
    setRecortando(null);
    setArquivo(await abaixoDoLimite(recortada));
  }, []);

  const enviar = async () => {
    if (!arquivo) return;
    setEnviando(true);
    setErro(null);
    const resultado = await publicarFigurinha(arquivo, codigo, nome);
    setEnviando(false);
    if (!resultado.ok) {
      setErro(MENSAGENS[resultado.erro] ?? texts.figurinhas.envio.falhou);
      return;
    }
    setPublicada(resultado.figurinha);
    toast(texts.figurinhas.envio.publicado, "success");
    setArquivo(null);
    setCodigo("");
    setNome("");
    setSeletor((atual) => atual + 1);
    void queryClient.invalidateQueries({ queryKey: ["figurinhas"] });
    aoPublicar?.(resultado.figurinha);
  };

  const aviso: AvisoDeEnvio | null = !logado
    ? {
        texto: texts.figurinhas.envio.login,
        acao: texts.figurinhas.envio.entrar,
        onAcao: () => void navigate({ to: "/entrar", search: { tab: "login" } }),
      }
    : permissao && !permissao.pode
      ? {
          texto: `${motivoDoEnvio(permissao)} ${texts.figurinhas.envio.reputacaoAjuda}`,
          acao: texts.figurinhas.envio.diretrizes,
          onAcao: () => void navigate({ to: "/diretrizes" }),
        }
      : null;

  if (aviso) {
    return <FigurinhaComunidadeAviso {...aviso} />;
  }

  return (
    <FigurinhaComunidadeEnvio
      logado={logado}
      codigo={codigo}
      onCodigoChange={setCodigo}
      nome={nome}
      onNomeChange={setNome}
      onArquivo={(escolhido) => void escolherArquivo(escolhido)}
      arquivoReset={seletor}
      enviando={enviando}
      podeEnviar={!!arquivo && CODIGO_COMUNIDADE.test(codigoLimpo) && !!nome.trim()}
      onEnviar={() => void enviar()}
      erro={erro}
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
          imagem={publicada.imagem}
        />
      )}
      {recortando && (
        <ImageCropDialog
          open
          onOpenChange={(aberto) => {
            if (!aberto) setRecortando(null);
          }}
          imageSrc={recortando}
          aspect={1}
          title={texts.figurinhas.envio.recortarTitulo}
          onCropComplete={aoRecortar}
        />
      )}
    </FigurinhaComunidadeEnvio>
  );
}
