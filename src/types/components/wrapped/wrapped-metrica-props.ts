/** Um número grande da capa, com o rótulo, a paleta do card e um texto secundário opcional. */
export type WrappedMetricaProps = {
  valor: number | string;
  rotulo: string;
  tom: "primaria" | "oposta" | "destaque" | "crescimento" | "oportunidade" | "amor";
  secundario?: string;
};
