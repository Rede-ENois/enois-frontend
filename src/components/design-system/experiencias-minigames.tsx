import { useCallback, useEffect, useMemo, useState } from "react";

import { useExperienciasStore } from "@/stores/experiencias.store";
import type { ExperienceRankingEntry } from "@/types/application/experiencias/experience-ranking-entry";
import type { ExperienciasGameId } from "@/types/components/experiencias-game-id";
import { Button, Input } from "@rede-enois/design-system/ui";
import { Bomb, Brain, Flame, HelpCircle, Target, Timer, Wand2, Zap } from "lucide-react";

import { experienciasApi } from "@/lib/api/experiencias";
import {
  REGRAS_SENHA,
  dicaTemperatura,
  misturar,
  pontuacaoNaMosca,
  pontuacaoTorrada,
  regrasQueFalharam,
} from "@/lib/experiencias/regras";

const GAMES: {
  id: ExperienciasGameId;
  title: string;
  tagline: string;
  objective: string;
  icon: typeof Flame;
}[] = [
  {
    id: "mistureba",
    title: "Mistureba",
    tagline: "Combine elementos e descubra receitas.",
    objective: "Descubra 6 receitas antes de acabar o combustível.",
    icon: Wand2,
  },
  {
    id: "senha",
    title: "Senha do Inferno",
    tagline: "Sobreviva a regras cada vez mais cruéis.",
    objective: "Passe pelas 7 regras com 3 tentativas.",
    icon: Bomb,
  },
  {
    id: "mosca",
    title: "Na Mosca",
    tagline: "Precisão e reflexo em 10 alvos.",
    objective: "Faça pontos antes que o alvo encolha; 3 fugas encerram.",
    icon: Target,
  },
  {
    id: "torrar",
    title: "Torrar Tudo",
    tagline: "Simulador de compras absurdas.",
    objective: "Gaste até R$ 100 e maximize a felicidade em 6 compras.",
    icon: Flame,
  },
  {
    id: "marcha",
    title: "Mete Marcha",
    tagline: "Corrida de digitação contra o relógio.",
    objective: "Digite 12 palavras em 30s; erros custam tempo e combo.",
    icon: Timer,
  },
  {
    id: "ligado",
    title: "Tá Ligado?",
    tagline: "Memória de sequência em 8 níveis.",
    objective: "Repita sequências crescentes com 3 vidas.",
    icon: Brain,
  },
  {
    id: "deuruim",
    title: "Deu Ruim",
    tagline: "Cozinha sob pressão.",
    objective: "Monte a receita na ordem antes do tempo; 3 erros queimam.",
    icon: Zap,
  },
  {
    id: "quente",
    title: "Tá Quente / Tá Frio",
    tagline: "Dedução numérica em 3 rodadas.",
    objective: "Ache os 3 números com dicas de distância e 6 palpites cada.",
    icon: HelpCircle,
  },
];

function ShareResultButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: "Brincadeiras do Énóis", text });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      // compartilhamento cancelado
    }
  };
  return (
    <Button
      variant="secondary"
      size="sm"
      className="w-auto rounded-full"
      onClick={() => void share()}
    >
      {copied ? "Resultado copiado!" : "Compartilhar resultado"}
    </Button>
  );
}

function GameShell({
  gameId,
  title,
  objective,
  score,
  progress,
  lives,
  done,
  shareText,
  onExit,
  children,
}: {
  gameId: ExperienciasGameId;
  title: string;
  objective: string;
  score: number;
  progress: string;
  lives?: number;
  done: boolean;
  shareText: string;
  onExit: () => void;
  children: React.ReactNode;
}) {
  const best = useExperienciasStore((state) => state.best[gameId] ?? 0);
  const recordScore = useExperienciasStore((state) => state.recordScore);
  const [ranking, setRanking] = useState<ExperienceRankingEntry[]>([]);
  useEffect(() => {
    if (!done) return;
    recordScore(gameId, score);
    void experienciasApi.submitScore(gameId, score).catch(() => undefined);
    void experienciasApi
      .leaderboard(gameId)
      .then((result) => setRanking(result.items.slice(0, 3)))
      .catch(() => undefined);
  }, [done, gameId, recordScore, score]);
  return (
    <section className="surface-card space-y-4 p-5 sm:p-6" aria-label={title}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold text-text-strong">{title}</h2>

          <p className="mt-1 text-xs text-text-subtle">{objective}</p>

          <p className="mt-1 text-sm font-medium text-text-strong">
            Pontos: {score} · {progress}
            {lives !== undefined ? ` · Vidas: ${lives}` : ""}
            {best > 0 ? ` · Recorde: ${best}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {done ? <ShareResultButton text={shareText} /> : null}
          <Button variant="outline" size="sm" className="rounded-full" onClick={onExit}>
            Voltar
          </Button>
        </div>
      </div>
      {children}
      {done && ranking.length > 0 ? (
        <div className="rounded-xl border border-border-soft bg-surface-2 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-subtle">Top 3</p>

          <ol className="mt-1 space-y-1 text-xs text-text-strong">
            {ranking.map((entry, index) => (
              <li key={entry.username}>
                {index + 1}. {entry.name} — {entry.score} pts
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  );
}

function Mistureba({ onExit }: { onExit: () => void }) {
  const [elements, setElements] = useState(["Agua", "Fogo", "Terra", "Ar"]);
  const [picked, setPicked] = useState<string[]>([]);
  const [fuel, setFuel] = useState(10);
  const [found, setFound] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const mix = () => {
    if (picked.length !== 2 || done) return;
    const result = misturar(picked[0]!, picked[1]!);
    const nextFuel = fuel - (result ? 1 : 2);
    if (result) {
      if (!found.includes(result)) {
        setFound((list) => [...list, result]);
        setElements((list) => [...list, result]);
        setScore((value) => value + 100);
        setMessage(`Descobriu ${result}! +100 pontos`);
        if (found.length + 1 >= 6) setDone(true);
      } else {
        setScore((value) => value + 20);
        setMessage(`${result} já era conhecido. +20`);
      }
    } else {
      setMessage("Não deu em nada... -2 de combustível.");
    }
    setFuel(Math.max(0, nextFuel));
    if (nextFuel <= 0) setDone(true);
    setPicked([]);
  };
  const toggle = (element: string) => {
    if (done) return;
    setMessage(null);
    setPicked((current) =>
      current.includes(element)
        ? current.filter((item) => item !== element)
        : current.length < 2
          ? [...current, element]
          : current,
    );
  };
  return (
    <GameShell
      gameId="mistureba"
      title="Mistureba"
      objective={GAMES[0]!.objective}
      score={score}
      progress={`${found.length}/6 receitas · combustível ${fuel}/10`}
      done={done}
      shareText={`Mistureba: ${found.length} receitas e ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <div className="space-y-2">
          <p className="text-lg font-semibold text-text-strong">
            Você descobriu {found.length} receita(s) e fez {score} pontos.
          </p>

          <p className="text-sm text-text-subtle">Receitas: {found.join(", ") || "nenhuma"}.</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {elements.map((element) => (
              <Button
                key={element}
                size="sm"
                variant={picked.includes(element) ? "default" : "outline"}
                className="rounded-full"
                onClick={() => toggle(element)}
              >
                {element}
              </Button>
            ))}
          </div>

          <p className="text-sm text-text-subtle">
            Mistura atual: {picked.join(" + ") || "escolha 2 elementos"}
          </p>
          {message ? (
            <p role="status" className="text-sm font-medium text-text-strong">
              {message}
            </p>
          ) : null}
          <Button className="rounded-full" disabled={picked.length !== 2} onClick={mix}>
            Misturar (-1, erro custa 2)
          </Button>
        </>
      )}
    </GameShell>
  );
}

function SenhaDoInferno({ onExit }: { onExit: () => void }) {
  const [round, setRound] = useState(1);
  const [attempts, setAttempts] = useState(3);
  const [senha, setSenha] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const won = round > REGRAS_SENHA.length;
  const score = won ? REGRAS_SENHA.length * 100 + attempts * 25 : (round - 1) * 100;
  const testar = () => {
    if (done) return;
    const failed = regrasQueFalharam(senha, round);
    if (failed.length > 0) {
      const nextAttempts = attempts - 1;
      setAttempts(nextAttempts);
      setMessage(`Falhou: ${failed.map((index) => REGRAS_SENHA[index]!.texto).join(", ")}.`);
      if (nextAttempts <= 0) setDone(true);
      return;
    }
    if (round >= REGRAS_SENHA.length) {
      setDone(true);
      setMessage("Todas as regras passaram!");
    } else {
      setRound((value) => value + 1);
      setMessage(`Regra ${round} vencida! Próxima regra adicionada.`);
    }
  };
  return (
    <GameShell
      gameId="senha"
      title="Senha do Inferno"
      objective={GAMES[1]!.objective}
      score={score}
      progress={`regra ${Math.min(round, REGRAS_SENHA.length)}/${REGRAS_SENHA.length}`}
      lives={attempts}
      done={done}
      shareText={`Senha do Inferno: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">
          {won
            ? `Você sobreviveu com ${score} pontos!`
            : `O inferno venceu desta vez: ${score} pontos.`}
        </p>
      ) : (
        <>
          <ul className="space-y-1 text-sm text-text-strong">
            {REGRAS_SENHA.slice(0, round).map((rule, index) => (
              <li key={rule.texto}>
                {index + 1}ª regra: {rule.texto}
              </li>
            ))}
          </ul>

          <Input
            aria-label="Sua senha"
            value={senha}
            onChange={(event) => setSenha(event.target.value)}
            maxLength={64}
            placeholder="Digite a senha que cumpre todas as regras"
          />
          {message ? (
            <p role="alert" className="text-sm text-destructive">
              {message}
            </p>
          ) : null}
          <Button className="rounded-full" onClick={testar}>
            Validar senha (Enter)
          </Button>
        </>
      )}
    </GameShell>
  );
}

function NaMosca({ onExit }: { onExit: () => void }) {
  const [round, setRound] = useState(1);
  const [lives, setLives] = useState(3);
  const [size, setSize] = useState(100);
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const advance = useCallback(
    (missed: boolean) => {
      if (round >= 10) setDone(true);
      else {
        setRound((value) => value + 1);
        setSize(100);
        setRunning(true);
        if (missed) setLives((value) => value);
      }
    },
    [round],
  );
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(
      () => setSize((value) => Math.max(20, value - Math.max(2, 6 - Math.floor(round / 2)))),
      70,
    );
    return () => window.clearInterval(timer);
  }, [running, round]);
  useEffect(() => {
    if (!running || size > 20 || done) return;
    setRunning(false);
    setMessage("O alvo escapou! -1 vida");
    setLives((value) => value - 1);
    const nextLives = lives - 1;
    if (nextLives <= 0) {
      setDone(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setMessage(null);
      setRound((value) => {
        if (value >= 10) setDone(true);
        else {
          setSize(100);
          setRunning(true);
        }
        return value >= 10 ? value : value + 1;
      });
    }, 550);
    return () => window.clearTimeout(timer);
  }, [done, lives, running, size]);
  const hit = () => {
    if (!running || done) return;
    setRunning(false);
    const { pontos, rotulo } = pontuacaoNaMosca(size);
    setScore((value) => value + pontos);
    setMessage(`${rotulo} +${pontos}`);
    if (round >= 10) {
      setDone(true);
      return;
    }
    window.setTimeout(() => {
      setMessage(null);
      setRound((value) => value + 1);
      setSize(100);
      setRunning(true);
    }, 300);
  };
  return (
    <GameShell
      gameId="mosca"
      title="Na Mosca"
      objective={GAMES[2]!.objective}
      score={score}
      progress={`alvo ${Math.min(round, 10)}/10`}
      lives={lives}
      done={done}
      shareText={`Na Mosca: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">Fim de jogo: {score} pontos.</p>
      ) : (
        <>
          <div className="grid min-h-44 place-items-center rounded-2xl bg-surface-2">
            {running ? (
              <button
                type="button"
                aria-label="Alvo"
                onClick={hit}
                className="grid place-items-center rounded-full bg-primary text-primary-foreground"
                style={{
                  width: `${Math.max(44, size * 1.5)}px`,
                  height: `${Math.max(44, size * 1.5)}px`,
                }}
              >
                <Target className="h-6 w-6" />
              </button>
            ) : (
              <Button className="rounded-full" onClick={() => setRunning(true)}>
                Começar alvo
              </Button>
            )}
          </div>
          {message ? (
            <p role="status" className="text-center text-sm font-medium text-text-strong">
              {message}
            </p>
          ) : null}
        </>
      )}
    </GameShell>
  );
}

const CATALOGO = [
  { name: "Pastel de feira", price: 8, felicidade: 4 },
  { name: "Coxinha gigante", price: 14, felicidade: 6 },
  { name: "Ingresso de show", price: 45, felicidade: 9 },
  { name: "Fone importado", price: 60, felicidade: 8 },
  { name: "Café especial", price: 18, felicidade: 5 },
  { name: "Livro novo", price: 25, felicidade: 6 },
  { name: "Ração para o pet", price: 22, felicidade: 5 },
  { name: "Viagem de ônibus", price: 50, felicidade: 7 },
  { name: "Chaveiro de lembrança", price: 5, felicidade: 2 },
  { name: "Curso online", price: 38, felicidade: 8 },
];
const ORCAMENTO = 100;

function TorrarTudo({ onExit }: { onExit: () => void }) {
  const [round, setRound] = useState(1);
  const [budget, setBudget] = useState(ORCAMENTO);
  const [happiness, setHappiness] = useState(0);
  const [spent, setSpent] = useState(0);
  const [seed, setSeed] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const offers = useMemo(() => {
    const start = (seed + (round - 1) * 3) % CATALOGO.length;
    return [0, 1, 2].map((offset) => CATALOGO[(start + offset) % CATALOGO.length]!);
  }, [round, seed]);
  const score = pontuacaoTorrada(happiness, spent, ORCAMENTO);
  const buy = (item: { name: string; price: number; felicidade: number }) => {
    if (done || item.price > budget) return;
    const nextSpent = spent + item.price;
    setSpent(nextSpent);
    setBudget((value) => value - item.price);
    setHappiness((value) => value + item.felicidade);
    setMessage(`Comprou ${item.name}: +${item.felicidade} de felicidade.`);
    if (round >= 6) setDone(true);
    else setRound((value) => value + 1);
  };
  const restart = () => {
    setRound(1);
    setBudget(ORCAMENTO);
    setHappiness(0);
    setSpent(0);
    setSeed((value) => value + 1);
    setMessage(null);
    setDone(false);
  };
  return (
    <GameShell
      gameId="torrar"
      title="Torrar Tudo"
      objective={GAMES[3]!.objective}
      score={score}
      progress={`compra ${Math.min(round, 6)}/6 · saldo R$ ${budget}`}
      done={done}
      shareText={`Torrar Tudo: felicidade ${happiness}, ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <div className="space-y-2">
          <p className="text-lg font-semibold text-text-strong">
            Felicidade {happiness} · gastou R$ {spent} · {score} pontos.
          </p>

          <Button variant="outline" className="rounded-full" onClick={restart}>
            Tentar outra vez
          </Button>
        </div>
      ) : (
        <>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${(spent / ORCAMENTO) * 100}%` }}
            />
          </div>

          <p className="text-sm text-text-subtle">
            Felicidade: {happiness} · Gasto: R$ {spent}/{ORCAMENTO}
          </p>

          <div className="grid gap-2 sm:grid-cols-3">
            {offers.map((item) => (
              <button
                key={item.name}
                type="button"
                disabled={item.price > budget}
                onClick={() => buy(item)}
                className="rounded-xl border border-border-soft p-3 text-left transition hover:bg-surface-2 disabled:opacity-40"
              >
                <span className="block text-sm font-semibold text-text-strong">{item.name}</span>

                <span className="mt-1 block text-xs text-text-subtle">
                  R$ {item.price} · +{item.felicidade} felicidade
                </span>
              </button>
            ))}
          </div>
          {message ? (
            <p role="status" className="text-sm text-text-strong">
              {message}
            </p>
          ) : null}
        </>
      )}
    </GameShell>
  );
}

const PALAVRAS = [
  "BRASIL",
  "SAUDADE",
  "PRAIA",
  "FUTEBOL",
  "CAFE",
  "CARNAVAL",
  "FEIJOADA",
  "MALANDRO",
  "SERTAO",
  "GIRIA",
  "PASTEL",
  "FAROFA",
];

function MeteMarcha({ onExit }: { onExit: () => void }) {
  const [wordIndex, setWordIndex] = useState(0);
  const [time, setTime] = useState(30);
  const [typed, setTyped] = useState("");
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (done) return;
    const timer = window.setInterval(
      () =>
        setTime((value) => {
          if (value <= 1) {
            setDone(true);
            return 0;
          }
          return value - 1;
        }),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [done]);
  const word = PALAVRAS[wordIndex % PALAVRAS.length]!;
  const submit = () => {
    if (done) return;
    if (typed.trim().toUpperCase() === word) {
      const nextCombo = combo + 1;
      const points = 50 + nextCombo * 10;
      setScore((value) => value + points);
      setCombo(nextCombo);
      setTyped("");
      setMessage(`Mandou bem! +${points} (combo x${nextCombo})`);
      if (wordIndex + 1 >= 12) {
        setDone(true);
        return;
      }
      setWordIndex((value) => value + 1);
    } else {
      setCombo(0);
      setTime((value) => Math.max(0, value - 2));
      setMessage("Errou: -2 segundos e combo zerado.");
    }
  };
  return (
    <GameShell
      gameId="marcha"
      title="Mete Marcha"
      objective={GAMES[4]!.objective}
      score={score}
      progress={`${time}s · palavra ${Math.min(wordIndex + 1, 12)}/12`}
      done={done}
      shareText={`Mete Marcha: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">Corrida encerrada: {score} pontos.</p>
      ) : (
        <>
          <p className="text-center text-2xl font-bold tracking-widest text-text-strong">{word}</p>

          <Input
            aria-label="Digite a palavra"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            maxLength={40}
            placeholder="Digite a palavra e aperte Enter"
            onKeyDown={(event) => {
              if (event.key === "Enter") submit();
            }}
          />
          {message ? (
            <p role="status" className="text-sm text-text-strong">
              {message}
            </p>
          ) : null}
          <Button className="rounded-full" onClick={submit}>
            Mete marcha!
          </Button>
        </>
      )}
    </GameShell>
  );
}

const SYMBOLS = ["🍕", "🍔", "🍟", "🌮"];

function TaLigado({ onExit }: { onExit: () => void }) {
  const [level, setLevel] = useState(1);
  const [lives, setLives] = useState(3);
  const [phase, setPhase] = useState<"ready" | "show" | "input">("ready");
  const [input, setInput] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const sequence = useMemo(
    () => Array.from({ length: level + 2 }, (_, index) => (index * 2 + level) % SYMBOLS.length),
    [level],
  );
  useEffect(() => {
    if (phase !== "show") return;
    const timer = window.setTimeout(() => setPhase("input"), 500 + sequence.length * 280);
    return () => window.clearTimeout(timer);
  }, [phase, sequence.length]);
  const start = () => {
    setMessage(null);
    setInput([]);
    setPhase("show");
  };
  const click = (value: number) => {
    if (phase !== "input" || done) return;
    const next = [...input, value];
    if (next.some((item, index) => item !== sequence[index])) {
      setLives((value) => value - 1);
      setPhase("ready");
      setInput([]);
      setMessage("Na mosca não: a sequência era outra. Perdeu 1 vida.");
      if (lives - 1 <= 0) setDone(true);
      return;
    }
    setInput(next);
    if (next.length === sequence.length) {
      const points = level * 50;
      setScore((value) => value + points);
      setMessage(`Nível ${level} vencido! +${points}`);
      if (level >= 8) setDone(true);
      else {
        setLevel((value) => value + 1);
        setPhase("ready");
        setInput([]);
      }
    }
  };
  return (
    <GameShell
      gameId="ligado"
      title="Tá Ligado?"
      objective={GAMES[5]!.objective}
      score={score}
      progress={`nível ${Math.min(level, 8)}/8`}
      lives={lives}
      done={done}
      shareText={`Tá Ligado?: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">Fim: {score} pontos.</p>
      ) : (
        <>
          {phase === "show" ? (
            <p role="status" className="text-center text-3xl tracking-[0.4em]">
              {sequence.map((value, index) => (
                <span key={index}>{SYMBOLS[value]}</span>
              ))}
            </p>
          ) : phase === "input" ? (
            <p className="text-center text-sm text-text-subtle">
              Repita: {input.length}/{sequence.length}
            </p>
          ) : (
            <Button className="rounded-full" onClick={start}>
              Mostrar sequência
            </Button>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            {SYMBOLS.map((symbol, index) => (
              <Button
                key={symbol}
                variant="outline"
                className="h-12 w-12 rounded-xl p-0 text-xl"
                disabled={phase !== "input"}
                onClick={() => click(index)}
                aria-label={`Símbolo ${symbol}`}
              >
                {symbol}
              </Button>
            ))}
          </div>
          {message ? (
            <p role="status" className="text-sm text-text-strong">
              {message}
            </p>
          ) : null}
        </>
      )}
    </GameShell>
  );
}

const RECEITA = [
  "Ligar o fogo",
  "Colocar a panela",
  "Colocar o óleo",
  "Jogar os ingredientes",
  "Mexer sem parar",
  "Temperar",
  "Desligar o fogo",
  "Servir",
];
const ORDEM_BOTOES = [2, 0, 5, 1, 7, 3, 6, 4];

function DeuRuim({ onExit }: { onExit: () => void }) {
  const [progress, setProgress] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [time, setTime] = useState(45);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (done) return;
    const timer = window.setInterval(
      () =>
        setTime((value) => {
          if (value <= 1) {
            setDone(true);
            return 0;
          }
          return value - 1;
        }),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [done]);
  const click = (step: number) => {
    if (done) return;
    if (step === progress) {
      const next = progress + 1;
      setProgress(next);
      setScore((value) => value + 50);
      setMessage(null);
      if (next >= RECEITA.length) {
        setScore((value) => value + time * 2);
        setDone(true);
      }
    } else {
      const nextStrikes = strikes + 1;
      setStrikes(nextStrikes);
      setScore((value) => Math.max(0, value - 20));
      setMessage("Deu ruim! Essa não é a próxima etapa. -20 pontos.");
      if (nextStrikes >= 3) setDone(true);
    }
  };
  return (
    <GameShell
      gameId="deuruim"
      title="Deu Ruim"
      objective={GAMES[6]!.objective}
      score={score}
      progress={`${time}s · etapa ${Math.min(progress + 1, RECEITA.length)}/${RECEITA.length}`}
      lives={3 - strikes}
      done={done}
      shareText={`Deu Ruim: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">
          {progress >= RECEITA.length
            ? `Receita completa! ${score} pontos.`
            : `A cozinha apagou o fogo: ${score} pontos.`}
        </p>
      ) : (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            {ORDEM_BOTOES.map((step) => (
              <Button
                key={step}
                variant="outline"
                className="h-auto justify-start whitespace-normal rounded-xl py-3 text-left"
                onClick={() => click(step)}
              >
                {RECEITA[step]}
              </Button>
            ))}
          </div>
          {message ? (
            <p role="alert" className="text-sm text-destructive">
              {message}
            </p>
          ) : null}
        </>
      )}
    </GameShell>
  );
}

const TARGETS = [37, 128, 342];
const RANGES = [100, 200, 500];

function TaQuenteFrio({ onExit }: { onExit: () => void }) {
  const [round, setRound] = useState(0);
  const [guess, setGuess] = useState("");
  const [tries, setTries] = useState(0);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const target = TARGETS[round]!;
  const max = RANGES[round]!;
  const nextRound = (gained: number, text: string) => {
    setScore((value) => value + gained);
    setMessage(text);
    window.setTimeout(() => {
      setMessage(null);
      setGuess("");
      setTries(0);
      if (round >= TARGETS.length - 1) setDone(true);
      else setRound((value) => value + 1);
    }, 550);
  };
  const tryGuess = () => {
    if (done) return;
    const value = Number(guess.trim());
    if (!Number.isInteger(value) || value < 1 || value > max) {
      setMessage(`Digite um número inteiro de 1 a ${max}.`);
      return;
    }
    const nextTries = tries + 1;
    const distance = Math.abs(value - target);
    if (distance === 0) nextRound(Math.max(20, 120 - nextTries * 15), "Acertou na mosca!");
    else {
      setTries(nextTries);
      setMessage(dicaTemperatura(distance));
      if (nextTries >= 6) nextRound(0, `Acabaram os palpites: o número era ${target}.`);
    }
  };
  return (
    <GameShell
      gameId="quente"
      title="Tá Quente / Tá Frio"
      objective={GAMES[7]!.objective}
      score={score}
      progress={`rodada ${Math.min(round + 1, TARGETS.length)}/3 · ${tries}/6 palpites · 1–${max}`}
      done={done}
      shareText={`Tá Quente / Tá Frio: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">
          Fim das três rodadas: {score} pontos.
        </p>
      ) : (
        <>
          <Input
            aria-label="Seu palpite"
            value={guess}
            onChange={(event) => setGuess(event.target.value)}
            placeholder={`Número de 1 a ${max}`}
            inputMode="numeric"
            maxLength={3}
            onKeyDown={(event) => {
              if (event.key === "Enter") tryGuess();
            }}
          />
          {message ? (
            <p role="status" className="text-sm font-medium text-text-strong">
              {message}
            </p>
          ) : null}
          <Button className="rounded-full" onClick={tryGuess}>
            Chutar
          </Button>
        </>
      )}
    </GameShell>
  );
}

export function ExperienciasMinigames() {
  const [active, setActive] = useState<ExperienciasGameId | null>(null);
  const exit = useCallback(() => setActive(null), []);
  if (active === "mistureba") return <Mistureba onExit={exit} />;
  if (active === "senha") return <SenhaDoInferno onExit={exit} />;
  if (active === "mosca") return <NaMosca onExit={exit} />;
  if (active === "torrar") return <TorrarTudo onExit={exit} />;
  if (active === "marcha") return <MeteMarcha onExit={exit} />;
  if (active === "ligado") return <TaLigado onExit={exit} />;
  if (active === "deuruim") return <DeuRuim onExit={exit} />;
  if (active === "quente") return <TaQuenteFrio onExit={exit} />;
  return (
    <section className="mx-auto w-full max-w-4xl space-y-4" aria-labelledby="experiencias-title">
      <header className="surface-card p-5 sm:p-6">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary-text">
          <Timer className="h-4 w-4" /> Experiências do Énóis
        </p>

        <h1 id="experiencias-title" className="mt-1 text-2xl font-semibold text-text-strong">
          Brincadeiras com consequência
        </h1>

        <p className="mt-1 text-sm text-text-subtle">
          Oito jogos com objetivo, risco, progressão e recorde. Errar custa alguma coisa em cada um
          deles.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {GAMES.map((game) => {
          const Icon = game.icon;
          return (
            <button
              key={game.id}
              type="button"
              onClick={() => setActive(game.id)}
              className="surface-card flex items-start gap-3 p-4 text-left transition hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-text">
                <Icon className="h-5 w-5" />
              </span>

              <span className="min-w-0">
                <span className="block font-semibold text-text-strong">{game.title}</span>

                <span className="mt-1 block text-sm text-text-subtle">{game.tagline}</span>

                <span className="mt-1 block text-xs text-text-subtle">{game.objective}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
