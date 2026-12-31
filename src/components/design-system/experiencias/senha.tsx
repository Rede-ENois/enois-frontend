import { useMemo, useState } from "react";

import type { FaseJogo } from "@/types/components/experiencias/fase-jogo";
import { Button, Input } from "@rede-enois/design-system/ui";
import { Bomb, Check, Lock, ShieldAlert, ShieldCheck } from "lucide-react";

import {
  REGRAS_SENHA,
  SENHA_TENTATIVAS,
  pontuacaoSenha,
  regrasQueFalharam,
} from "@/lib/experiencias/regras";
import { cn } from "@/lib/utils";

import { GameFrame, IntroPanel, Lives, Meter, ResultPanel, StatChip } from "./ui";

export function SenhaDoInferno({ onExit }: { onExit: () => void }) {
  const [fase, setFaseJogo] = useState<FaseJogo>("intro");
  const [rodada, setRodada] = useState(1);
  const [tentativas, setTentativas] = useState(SENHA_TENTATIVAS);
  const [senha, setSenha] = useState("");
  const [mensagem, setMensagem] = useState<{ texto: string; tom: "erro" | "ok" } | null>(null);
  const [venceu, setVenceu] = useState(false);
  const [abalando, setAbalando] = useState(0);
  const [regrasVencidas, setRegrasVencidas] = useState(0);

  const statusRegras = useMemo(
    () =>
      REGRAS_SENHA.slice(0, rodada).map((regra, indice) => ({
        ...regra,
        indice,
        ok: senha.length > 0 && regra.ok(senha),
      })),
    [rodada, senha],
  );

  const pontuacao = pontuacaoSenha(regrasVencidas, venceu, tentativas);

  const iniciar = () => {
    setRodada(1);
    setTentativas(SENHA_TENTATIVAS);
    setSenha("");
    setMensagem(null);
    setVenceu(false);
    setRegrasVencidas(0);
    setAbalando(0);
    setFaseJogo("jogando");
  };

  const validar = () => {
    if (fase !== "jogando") return;
    if (!senha) {
      setMensagem({ texto: "Digite uma senha antes de validar.", tom: "erro" });
      return;
    }
    const falhas = regrasQueFalharam(senha, rodada);
    if (falhas.length > 0) {
      const restantes = tentativas - 1;
      setTentativas(restantes);
      setAbalando((valor) => valor + 1);
      if (restantes <= 0) {
        setVenceu(false);
        setMensagem({ texto: "O inferno venceu: tentativas esgotadas.", tom: "erro" });
        setFaseJogo("fim");
        return;
      }
      setMensagem({
        texto: `Falhou em: ${falhas.map((indice) => REGRAS_SENHA[indice]!.texto).join("; ")}. −1 tentativa.`,
        tom: "erro",
      });
      return;
    }
    if (rodada >= REGRAS_SENHA.length) {
      setRegrasVencidas(REGRAS_SENHA.length);
      setVenceu(true);
      setMensagem({ texto: "Todas as regras passaram! O portão abriu.", tom: "ok" });
      setFaseJogo("fim");
      return;
    }
    setRegrasVencidas(rodada);
    setRodada((valor) => valor + 1);
    setMensagem({
      texto: `Regra ${rodada} vencida! Agora a senha também precisa cumprir a regra ${rodada + 1}.`,
      tom: "ok",
    });
  };

  return (
    <GameFrame
      title="Senha do Inferno"
      tagline="Regras que aparecem para atrapalhar"
      icon={Bomb}
      accent="from-rose-600/20 via-transparent to-orange-500/15"
      onExit={onExit}
      stats={
        fase === "jogando" ? (
          <>
            <StatChip label="Regra" value={`${rodada}/${REGRAS_SENHA.length}`} />
            <StatChip label="Pontos" value={pontuacao} tone="accent" />

            <div className="flex items-center gap-2 rounded-2xl border border-border-soft bg-surface-2/80 px-3 py-1.5">
              <span className="text-xs text-text-subtle">Tentativas</span>

              <Lives total={SENHA_TENTATIVAS} current={tentativas} />
            </div>
          </>
        ) : undefined
      }
    >
      {fase === "intro" ? (
        <IntroPanel
          gameId="senha"
          emoji="🔐"
          objective={`Sobreviva às ${REGRAS_SENHA.length} regras do inferno com ${SENHA_TENTATIVAS} tentativas.`}
          rules={[
            "A cada etapa uma regra nova entra e vale junto com todas as anteriores.",
            "Digite uma senha e valide: se falhar em qualquer regra, perde 1 tentativa.",
            "A regra revela exatamente o que faltou, então use o aviso para ajustar a mesma senha.",
            "Cada regra vencida vale 100 pontos; sobrar tentativas no fim dá +25 cada.",
          ]}
          onStart={iniciar}
          startLabel="Entrar no inferno"
        />
      ) : fase === "jogando" ? (
        <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
          <form
            key={abalando}
            className={cn(
              "space-y-4 rounded-3xl border border-rose-500/25 bg-gradient-to-b from-rose-500/10 to-surface-2 p-4",
              abalando > 0 && "exp-shake",
            )}
            onSubmit={(event) => {
              event.preventDefault();
              validar();
            }}
          >
            <div className="flex items-center gap-2">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-rose-500/15 text-rose-500">
                <ShieldAlert className="h-5 w-5" />
              </span>

              <div>
                <p className="text-sm font-bold text-text-strong">
                  Etapa {rodada} de {REGRAS_SENHA.length}
                </p>

                <p className="text-xs text-text-subtle">
                  A senha precisa cumprir todas as regras ativas.
                </p>
              </div>
            </div>

            <Meter value={rodada - 1} max={REGRAS_SENHA.length} tone="danger" />
            <Input
              autoFocus
              aria-label="Sua senha"
              value={senha}
              onChange={(event) => setSenha(event.target.value)}
              maxLength={64}
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-base"
              placeholder="Digite a senha que cumpre as regras..."
            />
            {mensagem ? (
              <p
                role={mensagem.tom === "erro" ? "alert" : "status"}
                className={cn(
                  "rounded-xl px-3 py-2 text-sm font-medium",
                  mensagem.tom === "erro"
                    ? "bg-rose-500/10 text-rose-500"
                    : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
                )}
              >
                {mensagem.texto}
              </p>
            ) : null}
            <Button
              type="submit"
              size="lg"
              className="w-full rounded-full"
              disabled={!senha.trim()}
            >
              <Lock className="h-4 w-4" /> Validar senha (Enter)
            </Button>
          </form>

          <div className="rounded-3xl border border-border-soft bg-surface-2/60 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-text-subtle">
              Regras ativas
            </p>

            <ul className="mt-3 space-y-2">
              {statusRegras.map((regra, indice) => (
                <li
                  key={regra.texto}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border px-3 py-2 text-sm transition-all",
                    regra.ok
                      ? "border-emerald-500/40 bg-emerald-500/10 text-text-strong"
                      : senha.length > 0
                        ? "border-rose-500/40 bg-rose-500/10 text-text-strong"
                        : "border-border-soft bg-surface-card text-text-strong",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold",
                      regra.ok
                        ? "bg-emerald-500 text-white"
                        : senha.length > 0
                          ? "bg-rose-500 text-white"
                          : "bg-surface-3 text-text-subtle",
                    )}
                  >
                    {regra.ok ? <Check className="h-3.5 w-3.5" /> : indice + 1}
                  </span>

                  <span className="flex-1">{regra.texto}</span>
                  {regra.ok ? <ShieldCheck className="h-4 w-4 text-emerald-500" /> : null}
                </li>
              ))}
            </ul>

            <p className="mt-3 text-xs text-text-subtle">
              Regras futuras ficam escondidas até a etapa delas. A senha não é apagada entre etapas.
            </p>
          </div>
        </div>
      ) : (
        <ResultPanel
          gameId="senha"
          title="Senha do Inferno"
          emoji={venceu ? "😈" : "🔥"}
          score={pontuacao}
          won={venceu}
          headline={venceu ? "Você domou o inferno!" : "O inferno venceu desta vez"}
          detail={
            venceu
              ? `Passou pelas ${REGRAS_SENHA.length} regras com ${tentativas} tentativa(s) sobrando.`
              : `Você parou na regra ${rodada}: ${REGRAS_SENHA[rodada - 1]?.texto ?? ""}.`
          }
          breakdown={[
            {
              label: `Regras vencidas (${regrasVencidas} × 100)`,
              value: `${regrasVencidas * 100}`,
            },
            {
              label: `Tentativas restantes (${venceu ? tentativas : 0} × 25)`,
              value: `${venceu ? tentativas * 25 : 0}`,
            },
          ]}
          shareText={`Senha do Inferno: ${venceu ? "sobrevivi" : `parei na regra ${rodada}`} com ${pontuacao} pontos no Énóis!`}
          onReplay={iniciar}
          onExit={onExit}
        />
      )}
    </GameFrame>
  );
}
