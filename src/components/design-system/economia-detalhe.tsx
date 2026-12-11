// As views de detalhe da economia: a conta do RBU (cofre, base, cotação), os critérios do RPA e o
// painel do admin. Ficam aqui pelo mesmo motivo do economia-section.tsx: o app não desenha markup.
import type { EconomiaLinha } from "@/types/components/wallet/economia-linha";
import { Button } from "@rede-enois/design-system/ui";

/** Uma lista de linhas chave/valor (a conta do RBU, os motivos do dia, a conferência). */
function EconomiaLinhas(props: { linhas: EconomiaLinha[]; title?: string }) {
  if (props.linhas.length === 0) return null;
  return (
    <section className="surface-card space-y-3 p-5">
      {props.title && (
        <h2 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">
          {props.title}
        </h2>
      )}

      <dl className="divide-y divide-border-soft">
        {props.linhas.map((linha) => (
          <div key={linha.key} className="flex items-start justify-between gap-4 py-2">
            <dt className="text-sm text-text-subtle">{linha.label}</dt>

            <dd
              className={`shrink-0 text-right text-sm font-medium tabular-nums ${
                linha.alert ? "text-destructive" : "text-text-strong"
              }`}
            >
              {linha.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * A renda básica como ela é: o valor do dia vem do cofre e da cotação. Mostra a origem (cálculo ou
 * valor manual da administração), a conta inteira e a explicação — o número que muda não é o mesmo
 * número de ontem, e a pessoa precisa ver por quê.
 */
export function RbuDetalhe(props: {
  valorLabel: string;
  proximoPagamentoLabel: string;
  origem: "dinamico" | "manual";
  origemLabel: string;
  avisoManual: string;
  comoEChamado: string;
  calculoTitle: string;
  calculo: EconomiaLinha[];
  nota: string | null;
}) {
  return (
    <section className="surface-card space-y-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium uppercase tracking-widest text-text-subtle">
            {props.origemLabel}
          </div>

          <p className="text-3xl font-semibold tracking-tight text-text-strong tabular-nums">
            {props.valorLabel}
          </p>
        </div>
      </div>

      <p className="text-xs text-text-subtle">{props.proximoPagamentoLabel}</p>

      {props.origem === "manual" && (
        <p className="rounded-xl border border-border-soft p-3 text-xs leading-relaxed text-text-subtle">
          {props.avisoManual}
        </p>
      )}

      <p className="text-sm leading-relaxed text-text-subtle">{props.comoEChamado}</p>

      <div className="border-t border-border-soft pt-3">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-text-subtle">
          {props.calculoTitle}
        </h3>

        <dl className="mt-2 space-y-1 text-xs">
          {props.calculo.map((linha) => (
            <div key={linha.key} className="flex items-start justify-between gap-3">
              <dt className="text-text-subtle">{linha.label}</dt>

              <dd
                className={`text-right tabular-nums ${linha.alert ? "text-destructive" : "text-text-strong"}`}
              >
                {linha.value}
              </dd>
            </div>
          ))}
        </dl>

        {props.nota && <p className="mt-2 leading-relaxed text-text-subtle">{props.nota}</p>}
      </div>
    </section>
  );
}

/** Os critérios do RPA: cada tipo de contribuição e como ele decide o título. */
export function RpaCriterios(props: { title: string; linhas: EconomiaLinha[] }) {
  if (props.linhas.length === 0) return null;
  return (
    <section className="surface-card space-y-3 p-5">
      <h2 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">
        {props.title}
      </h2>

      <ul className="space-y-2">
        {props.linhas.map((linha) => (
          <li key={linha.key} className="text-sm">
            <span className="font-medium capitalize text-text-strong">
              {linha.label.replace(/_/g, " ")}
            </span>

            <span className="text-text-subtle"> — {linha.value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** O painel do RBU: a conta do valor, quem recebeu/não recebeu e a conferência com o ledger. */
export function RbuAdminDetalhe(props: {
  valorLabel: string;
  origemLabel: string;
  calculoTitle: string;
  calculo: EconomiaLinha[];
  motivosTitle: string;
  motivos: EconomiaLinha[];
  painelTitle: string;
  painel: EconomiaLinha[];
  conferenciaTitle: string;
  conferencia: EconomiaLinha[];
  nota: string | null;
}) {
  return (
    <div className="space-y-4">
      <section className="surface-card space-y-2 p-5">
        <div className="text-xs font-medium uppercase tracking-widest text-text-subtle">
          {props.origemLabel}
        </div>

        <p className="text-2xl font-semibold tracking-tight text-text-strong tabular-nums">
          {props.valorLabel}
        </p>

        {props.nota && <p className="text-xs leading-relaxed text-text-subtle">{props.nota}</p>}
      </section>

      <EconomiaLinhas title={props.calculoTitle} linhas={props.calculo} />
      <EconomiaLinhas title={props.painelTitle} linhas={props.painel} />
      <EconomiaLinhas title={props.motivosTitle} linhas={props.motivos} />
      <EconomiaLinhas title={props.conferenciaTitle} linhas={props.conferencia} />
    </div>
  );
}

/** O painel do admin com os comandos do valor e da conferência, por cima das linhas do RBU. */
export function EconomiaAdminDetalhado(props: {
  recalculate: { label: string; pending: boolean; onClick: () => void };
  conferir: { label: string; pending: boolean; onClick: () => void };
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <section className="surface-card flex flex-wrap gap-2 p-5">
        <Button
          variant="outline"
          className="rounded-full"
          disabled={props.recalculate.pending}
          onClick={props.recalculate.onClick}
        >
          {props.recalculate.label}
        </Button>

        <Button
          variant="outline"
          className="rounded-full"
          disabled={props.conferir.pending}
          onClick={props.conferir.onClick}
        >
          {props.conferir.label}
        </Button>
      </section>

      {props.children}
    </div>
  );
}
