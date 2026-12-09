import { useQuery } from "@tanstack/react-query";

import { TrendingUp } from "lucide-react";

import { walletApi } from "@/lib/api";
import { faiscaToBrlMicros, formatBrlMicros } from "@/lib/faisca";

/**
 * A MINI BOLSA (plano C7/Fase 5): a cotação de REFERÊNCIA da faísca em BRL e o seu
 * histórico no gráfico. Cotação publicada pela plataforma — não é câmbio: comprar
 * faísca com dinheiro é Fase 6/7, condicionada a parecer jurídico.
 */
export function CotacaoCard({ mf }: { mf: number }) {
  const { data: cotacao } = useQuery({
    queryKey: ["cotacao"],
    queryFn: () => walletApi.cotacao(90),
  });
  if (!cotacao) return null;

  const pontos = [...cotacao.historico].reverse();
  const atual = cotacao.brlMicros;
  const anterior = pontos.length > 1 ? pontos[pontos.length - 2].brlMicros : atual;
  const subiu = atual >= anterior;

  return (
    <section className="surface-card space-y-3 p-6" aria-label="Cotação da faísca">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-text-subtle">
          <TrendingUp className="h-4 w-4 text-primary" />

          <span className="text-xs font-medium uppercase tracking-widest">
            Cotação de referência
          </span>
        </div>

        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-text-subtle">
          não é câmbio
        </span>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-2xl font-semibold tracking-tight text-text-strong">
          1 faísca = {formatBrlMicros(atual)}
        </p>

        <p className="text-sm text-text-subtle">
          Seu saldo ≈{" "}
          <span className="font-semibold text-text-strong">
            {formatBrlMicros(faiscaToBrlMicros(mf, atual))}
          </span>
        </p>
      </div>

      {pontos.length > 1 && <Sparkline valores={pontos.map((p) => p.brlMicros)} subiu={subiu} />}

      <p className="text-xs leading-relaxed text-text-subtle">
        Preço de referência recalculado pela plataforma a partir do uso da moeda (marketplace,
        serviços e transferências) e da emissão automática. O histórico fica no gráfico acima.
        Comprar faísca com dinheiro ainda não existe.
      </p>
    </section>
  );
}

/** O sparkline do histórico da cotação: SVG puro, sem biblioteca. */
function Sparkline({ valores, subiu }: { valores: number[]; subiu: boolean }) {
  const width = 320;
  const height = 48;
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const span = max - min || 1;
  const step = valores.length > 1 ? width / (valores.length - 1) : width;
  const pontos = valores
    .map(
      (v, i) =>
        `${(i * step).toFixed(1)},${(height - 6 - ((v - min) / span) * (height - 12)).toFixed(1)}`,
    )
    .join(" ");
  const cor = subiu ? "text-green-600 dark:text-green-400" : "text-destructive";

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-12 w-full"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polyline
        points={pontos}
        fill="none"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        className={cor}
        stroke="currentColor"
      />
    </svg>
  );
}
