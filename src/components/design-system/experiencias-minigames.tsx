import { useCallback, useEffect, useMemo, useState } from "react";

import type { ExperienciasGameId } from "@/types/components/experiencias-game-id";
import { Button, Input } from "@rede-enois/design-system/ui";
import { Bomb, Flame, Target, Timer, Wand2 } from "lucide-react";

const GAMES: { id: ExperienciasGameId; title: string; tagline: string; icon: typeof Flame }[] = [
  {
    id: "senha",
    title: "Senha do Inferno",
    tagline: "Crie uma senha que sobreviva a regras cada vez mais absurdas.",
    icon: Bomb,
  },
  {
    id: "mistureba",
    title: "Mistureba",
    tagline: "Desembaralhe as letras antes que o cérebro derreta.",
    icon: Wand2,
  },
  {
    id: "torrar",
    title: "Torrar Tudo",
    tagline: "Pare a torradeira na hora exata do ponto perfeito.",
    icon: Flame,
  },
  {
    id: "mosca",
    title: "Na Mosca",
    tagline: "Clique no alvo enquanto ele ainda está grande o bastante.",
    icon: Target,
  },
];

function GameShell({
  title,
  score,
  round,
  total,
  onExit,
  children,
}: {
  title: string;
  score: number;
  round: number;
  total: number;
  onExit: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="surface-card space-y-4 p-5 sm:p-6" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold text-text-strong">{title}</h2>

          <p className="text-xs text-text-subtle">
            Rodada {round} de {total} · Pontos: {score}
          </p>
        </div>

        <Button variant="outline" size="sm" className="rounded-full" onClick={onExit}>
          Voltar
        </Button>
      </div>
      {children}
    </section>
  );
}

function SenhaDoInferno({ onExit }: { onExit: () => void }) {
  const rules = [
    "Pelo menos 6 caracteres",
    "Pelo menos um número",
    "Pelo menos uma letra maiúscula",
    "Pelo menos um símbolo (!@#$%)",
    "Não pode conter a letra A",
  ];
  const [round, setRound] = useState(1);
  const [password, setPassword] = useState("");
  const [score, setScore] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const validate = () => {
    const checks = [
      password.length >= 6,
      /\d/.test(password),
      /[A-Z]/.test(password),
      /[!@#$%^&*]/.test(password),
      !/[aA]/.test(password),
    ];
    const failed = checks.slice(0, round).findIndex((ok) => !ok);
    if (failed >= 0) {
      setError(`Ainda não: ${rules[failed]}.`);
      return;
    }
    const next = score + 100 + round * 20;
    setScore(next);
    setError(null);
    setPassword("");
    if (round >= rules.length) setDone(true);
    else setRound(round + 1);
  };

  return (
    <GameShell
      title="Senha do Inferno"
      score={score}
      round={Math.min(round, rules.length)}
      total={rules.length}
      onExit={onExit}
    >
      {done ? (
        <div className="space-y-2">
          <p className="text-lg font-semibold text-text-strong">
            Você sobreviveu ao inferno das senhas!
          </p>

          <p className="text-sm text-text-subtle">
            Pontuação final: {score}. Senha aprovada pelo regulamento mais chato da internet.
          </p>
        </div>
      ) : (
        <>
          <ul className="space-y-1 text-sm text-text-strong">
            {rules.slice(0, round).map((rule) => (
              <li key={rule}>• {rule}</li>
            ))}
          </ul>

          <Input
            aria-label="Sua senha"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Digite a senha liberada até agora"
            maxLength={64}
          />
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <Button className="rounded-full" onClick={validate}>
            Testar senha
          </Button>
        </>
      )}
    </GameShell>
  );
}

const WORDS = [
  "BRASIL",
  "SAUDADE",
  "CAFE",
  "PRAIA",
  "FUTEBOL",
  "GIRIA",
  "MALANDRO",
  "FEIJOADA",
  "CARNAVAL",
  "SERTAO",
];

function Mistureba({ onExit }: { onExit: () => void }) {
  const words = useMemo(() => WORDS.slice(0, 5), []);
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const word = words[round] ?? "";
  const letters = useMemo(() => {
    const source = word.split("").map((letter, index) => ({ letter, index }));
    const shift = word.length > 0 ? round % word.length : 0;
    return [...source.slice(shift), ...source.slice(0, shift)];
  }, [word, round]);
  const answer = picked
    .map((index) => letters.find((item) => item.index === index)?.letter ?? "")
    .join("");

  const choose = (index: number) => {
    if (picked.includes(index) || answer.length >= word.length) return;
    const next = [...picked, index];
    setPicked(next);
    if (next.length === word.length) {
      const correct =
        next.map((i) => letters.find((item) => item.index === i)?.letter ?? "").join("") === word;
      if (correct) setScore((value) => value + 100);
      window.setTimeout(() => {
        setPicked([]);
        if (round >= words.length - 1) setDone(true);
        else setRound((value) => value + 1);
      }, 350);
    }
  };

  return (
    <GameShell
      title="Mistureba"
      score={score}
      round={Math.min(round + 1, words.length)}
      total={words.length}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">
          Misturou tudo e acertou! Pontuação: {score}.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {letters.map((item) => (
              <Button
                key={item.index}
                variant={picked.includes(item.index) ? "ghost" : "outline"}
                className="h-10 w-10 rounded-lg p-0"
                disabled={picked.includes(item.index)}
                onClick={() => choose(item.index)}
              >
                {item.letter}
              </Button>
            ))}
          </div>

          <p className="min-h-8 text-center text-xl font-semibold tracking-widest text-text-strong">
            {answer || "…"}
          </p>
        </>
      )}
    </GameShell>
  );
}

function TorrarTudo({ onExit }: { onExit: () => void }) {
  const [position, setPosition] = useState(0);
  const [direction, setDirection] = useState(1);
  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setPosition((value) => {
        const next = value + direction * 4;
        if (next >= 100) {
          setDirection(-1);
          return 100;
        }
        if (next <= 0) {
          setDirection(1);
          return 0;
        }
        return next;
      });
    }, 40);
    return () => window.clearInterval(timer);
  }, [running, direction]);

  const toast = () => {
    if (!running) return;
    setRunning(false);
    const distance = Math.abs(position - 50);
    const points = distance <= 8 ? 100 : distance <= 20 ? 50 : 0;
    setScore((value) => value + points);
    setMessage(
      points === 100
        ? "Na medida certa!"
        : points === 50
          ? "Quase torrou, deu para o gasto."
          : "Queimou (ou passou do ponto).",
    );
    window.setTimeout(() => {
      setMessage(null);
      setPosition(0);
      setDirection(1);
      if (round >= 5) setDone(true);
      else {
        setRound((value) => value + 1);
        setRunning(true);
      }
    }, 550);
  };

  return (
    <GameShell title="Torrar Tudo" score={score} round={round} total={5} onExit={onExit}>
      {done ? (
        <p className="text-lg font-semibold text-text-strong">
          Cinco torradas depois: {score} pontos.
        </p>
      ) : (
        <>
          <div
            className="relative h-10 overflow-hidden rounded-full border border-border-soft bg-surface-2"
            aria-label="Barra da torradeira"
          >
            <div className="absolute inset-y-0 left-[42%] w-[16%] bg-amber-400/50" />
            <div
              className="absolute inset-y-0 w-2 rounded bg-amber-600 transition-none"
              style={{ left: `${position}%` }}
            />
          </div>
          {message ? (
            <p role="status" className="text-sm font-medium text-text-strong">
              {message}
            </p>
          ) : null}
          <Button className="rounded-full" onClick={() => (running ? toast() : setRunning(true))}>
            {running ? "Torrar agora!" : "Começar torrada"}
          </Button>
        </>
      )}
    </GameShell>
  );
}

function NaMosca({ onExit }: { onExit: () => void }) {
  const [size, setSize] = useState(100);
  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSize((value) => (value <= 22 ? 22 : value - 3));
    }, 70);
    return () => window.clearInterval(timer);
  }, [running]);

  const shoot = () => {
    if (!running) return;
    setRunning(false);
    const points = size >= 75 ? 100 : size >= 45 ? 60 : 20;
    setScore((value) => value + points);
    setMessage(
      points === 100 ? "Na mosca!" : points === 60 ? "Pegou de raspão." : "Foi por pouco…",
    );
    window.setTimeout(() => {
      setMessage(null);
      setSize(100);
      if (round >= 5) setDone(true);
      else {
        setRound((value) => value + 1);
        setRunning(true);
      }
    }, 500);
  };

  return (
    <GameShell title="Na Mosca" score={score} round={round} total={5} onExit={onExit}>
      {done ? (
        <p className="text-lg font-semibold text-text-strong">Pontuação final: {score}.</p>
      ) : (
        <>
          <div className="grid min-h-40 place-items-center">
            <Button
              aria-label="Alvo"
              className="rounded-full bg-primary p-0 text-primary-foreground"
              style={{
                width: `${Math.max(44, size * 1.6)}px`,
                height: `${Math.max(44, size * 1.6)}px`,
              }}
              onClick={() => (running ? shoot() : setRunning(true))}
            >
              <Target className="h-6 w-6" />
            </Button>
          </div>
          {message ? (
            <p role="status" className="text-center text-sm font-medium text-text-strong">
              {message}
            </p>
          ) : null}
          <p className="text-center text-xs text-text-subtle">
            {running ? "Clique no alvo antes que ele encolha!" : "Clique para começar."}
          </p>
        </>
      )}
    </GameShell>
  );
}

export function ExperienciasMinigames() {
  const [active, setActive] = useState<ExperienciasGameId | null>(null);
  const exit = useCallback(() => setActive(null), []);

  if (active === "senha") return <SenhaDoInferno onExit={exit} />;
  if (active === "mistureba") return <Mistureba onExit={exit} />;
  if (active === "torrar") return <TorrarTudo onExit={exit} />;
  if (active === "mosca") return <NaMosca onExit={exit} />;

  return (
    <section className="mx-auto w-full max-w-4xl space-y-4" aria-labelledby="experiencias-title">
      <header className="surface-card p-5 sm:p-6">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary-text">
          <Timer className="h-4 w-4" /> Experiências rápidas
        </p>

        <h1 id="experiencias-title" className="mt-1 text-2xl font-semibold text-text-strong">
          Brincadeiras do Énóis
        </h1>

        <p className="mt-1 text-sm text-text-subtle">
          Quatro desafios curtos, sem instalação e sem complicação. Escolha um e tente bater seu
          recorde da sessão.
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
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
