import { texts } from "@/texts";
import { Switch } from "@rede-enois/design-system/ui";

/**
 * Efeito 3D do cartão de perfil dentro da "Aparência do perfil": o mesmo controle que morava
 * só em Conta → Uso saudável, agora a um toque de quem está editando o próprio perfil.
 *
 * É escolha do aparelho, não do perfil: aplica e grava na hora (como o BATATA), sem "Salvar",
 * porque não muda nada que quem visita veja. Mora numa view própria porque desenha markup e a
 * regra `no-front-markup` proíbe isso na rota.
 */
export function ProfileCardTiltControl({
  checked,
  onChange,
  divided = true,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Linha divisória em cima: separa dos ajustes do nome quando vem depois deles na identidade. */
  divided?: boolean;
}) {
  return (
    <section className={divided ? "space-y-2 border-t border-border-soft pt-4" : "space-y-2"}>
      <label className="flex items-start justify-between gap-3 rounded-xl border border-border-soft bg-surface-card p-3">
        <span className="min-w-0">
          <span className="block text-sm font-medium text-text-strong">
            {texts.profile.cardTilt.title}
          </span>

          <span className="mt-0.5 block text-xs text-text-subtle">
            {texts.profile.cardTilt.description}
          </span>
        </span>

        <Switch checked={checked} onCheckedChange={onChange} />
      </label>
    </section>
  );
}
