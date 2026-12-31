import { useCallback, useEffect, useMemo, useState } from "react";

import { useExperienciasStore } from "@/stores/experiencias.store";
import type { ExperienciasGameId } from "@/types/components/experiencias-game-id";
import { Button, Input } from "@rede-enois/design-system/ui";
import { Bomb, Brain, Flame, HelpCircle, Sparkles, Target, Timer, Wand2, Zap } from "lucide-react";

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
  {
    id: "jose",
    title: "E Agora, José?",
    tagline: "Escolha entre dilemas do cotidiano e veja o desfecho de cada decisão.",
    icon: HelpCircle,
  },
  {
    id: "ligado",
    title: "Tá Ligado?",
    tagline: "Memorize a sequência de símbolos e repita sem vacilar.",
    icon: Brain,
  },
  {
    id: "loucura",
    title: "Que Loucura!",
    tagline: "Descubra qual símbolo não combina com os outros.",
    icon: Zap,
  },
  {
    id: "marcha",
    title: "Mete Marcha",
    tagline: "Digite as palavras na velocidade que o teclado deixar.",
    icon: Timer,
  },
  {
    id: "sorte",
    title: "Boa Sorte Aí",
    tagline: "Cara ou coroa em três rodadas de pura sorte.",
    icon: Sparkles,
  },
  {
    id: "boca",
    title: "Boca Livre",
    tagline: "Monte uma frase absurda escolhendo os blocos.",
    icon: Wand2,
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
      await navigator.clipboard?.writeText(text);
      setCopied(true);
    } catch {
      // Compartilhamento cancelado ou indisponível: o botão continua disponível.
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
  score,
  round,
  total,
  done,
  shareText,
  hideScore,
  onExit,
  children,
}: {
  gameId: ExperienciasGameId;
  title: string;
  score: number;
  round: number;
  total: number;
  done: boolean;
  shareText: string;
  hideScore?: boolean;
  onExit: () => void;
  children: React.ReactNode;
}) {
  const best = useExperienciasStore((state) => state.best[gameId] ?? 0);
  const recordScore = useExperienciasStore((state) => state.recordScore);
  useEffect(() => {
    if (done) recordScore(gameId, score);
  }, [done, gameId, recordScore, score]);

  return (
    <section className="surface-card space-y-4 p-5 sm:p-6" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold text-text-strong">{title}</h2>

          <p className="text-xs text-text-subtle">
            Rodada {round} de {total}
            {hideScore ? "" : ` · Pontos: ${score}`}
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
      gameId="senha"
      done={done}
      shareText={`Senha do Inferno: ${score} pontos no Énóis`}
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
      gameId="mistureba"
      done={done}
      shareText={`Mistureba: ${score} pontos no Énóis`}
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
    <GameShell
      gameId="torrar"
      done={done}
      shareText={`Torrar Tudo: ${score} pontos no Énóis`}
      title="Torrar Tudo"
      score={score}
      round={round}
      total={5}
      onExit={onExit}
    >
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
    <GameShell
      gameId="mosca"
      done={done}
      shareText={`Na Mosca: ${score} pontos no Énóis`}
      title="Na Mosca"
      score={score}
      round={round}
      total={5}
      onExit={onExit}
    >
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

const DILEMMAS = [
  {
    pergunta: "O ônibus passa às 7h e são 7h02. O que você faz?",
    opcoes: ["Corro atrás gritando", "Finjo que nem era esse", "Aceito que hoje não era meu dia"],
  },
  {
    pergunta: "Achou R$ 20 na rua. E agora, José?",
    opcoes: [
      "Devolvo se tiver dono por perto",
      "Guardo e agradeço ao universo",
      "Divido com quem está do lado",
    ],
  },
  {
    pergunta: "O grupo da família mandou 47 bom-dias. Você:",
    opcoes: ["Responde com figurinha", "Só olha de longe", "Silencia por uma semana"],
  },
  {
    pergunta: "O pastel caiu no chão. Cinco segundos de regra...",
    opcoes: ["Soprei, tá limpo", "Perdi o pastel, ganhei história", "Depende do sabor"],
  },
];

function EagoraJose({ onExit }: { onExit: () => void }) {
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const dilemma = DILEMMAS[index]!;
  const choose = (option: number) => {
    setChosen(option);
    window.setTimeout(() => {
      setChosen(null);
      if (index >= DILEMMAS.length - 1) setDone(true);
      else setIndex((value) => value + 1);
    }, 450);
  };
  return (
    <GameShell
      gameId="jose"
      title="E Agora, José?"
      score={0}
      round={Math.min(index + 1, DILEMMAS.length)}
      total={DILEMMAS.length}
      done={done}
      shareText="Joguei E Agora, José? no Énóis!"
      hideScore
      onExit={onExit}
    >
      {done ? (
        <div className="space-y-2">
          <p className="text-lg font-semibold text-text-strong">
            Você decidiu tudo. O resto é consequência.
          </p>

          <Button className="rounded-full" onClick={onExit}>
            Voltar ao início
          </Button>
        </div>
      ) : (
        <>
          <p className="text-base font-semibold text-text-strong">{dilemma.pergunta}</p>

          <div className="grid gap-2">
            {dilemma.opcoes.map((option, optionIndex) => (
              <Button
                key={option}
                variant={chosen === optionIndex ? "default" : "outline"}
                className="h-auto justify-start whitespace-normal rounded-xl py-3 text-left"
                disabled={chosen !== null}
                onClick={() => choose(optionIndex)}
              >
                {option}
              </Button>
            ))}
          </div>
        </>
      )}
    </GameShell>
  );
}

const SEQUENCES = [
  [0, 1, 2],
  [1, 0, 2, 1],
  [2, 1, 0, 2, 0],
];
const SYMBOLS = ["🍕", "🍔", "🍟"];

function TaLigado({ onExit }: { onExit: () => void }) {
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<"ready" | "show" | "input">("ready");
  const [input, setInput] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const sequence = SEQUENCES[round] ?? [];

  useEffect(() => {
    if (phase !== "show") return;
    const timer = window.setTimeout(() => setPhase("input"), 1400);
    return () => window.clearTimeout(timer);
  }, [phase]);

  const startRound = () => {
    setMessage(null);
    setInput([]);
    setPhase("show");
  };

  const clickSymbol = (value: number) => {
    if (phase !== "input") return;
    const next = [...input, value];
    setInput(next);
    if (next.some((item, index) => item !== sequence[index])) {
      setMessage("Ops, a sequência era outra. Tente de novo!");
      setPhase("ready");
      setInput([]);
      return;
    }
    if (next.length === sequence.length) {
      const gained = 50 + round * 25;
      setScore((current) => current + gained);
      setMessage(`Boa! +${gained} pontos`);
      if (round >= SEQUENCES.length - 1) setDone(true);
      else {
        setRound((value) => value + 1);
        setPhase("ready");
      }
    }
  };

  return (
    <GameShell
      gameId="ligado"
      title="Tá Ligado?"
      score={score}
      round={Math.min(round + 1, SEQUENCES.length)}
      total={SEQUENCES.length}
      done={done}
      shareText={`Tá Ligado?: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">
          Memória afiada! Pontuação final: {score}.
        </p>
      ) : (
        <>
          {phase === "show" ? (
            <p className="text-center text-3xl tracking-[0.5em]" role="status">
              {sequence.map((value, index) => (
                <span key={index}>{SYMBOLS[value]}</span>
              ))}
            </p>
          ) : phase === "input" ? (
            <p className="text-center text-sm text-text-subtle">
              Repita a sequência ({input.length}/{sequence.length})
            </p>
          ) : (
            <Button className="rounded-full" onClick={startRound}>
              Mostrar sequência
            </Button>
          )}
          <div className="flex flex-wrap justify-center gap-3">
            {SYMBOLS.map((symbol, index) => (
              <Button
                key={symbol}
                variant="outline"
                className="h-14 w-14 rounded-2xl p-0 text-2xl"
                disabled={phase !== "input"}
                onClick={() => clickSymbol(index)}
                aria-label={`Símbolo ${symbol}`}
              >
                {symbol}
              </Button>
            ))}
          </div>
          {message ? (
            <p role="status" className="text-sm text-text-subtle">
              {message}
            </p>
          ) : null}
        </>
      )}
    </GameShell>
  );
}

const ODD_GROUPS: { items: string[]; odd: number }[] = [
  { items: ["🍎", "🍌", "🍇", "🚗"], odd: 3 },
  { items: ["🐶", "🐱", "🐸", "🍕"], odd: 3 },
  { items: ["⚽", "🏀", "🎾", "🥕"], odd: 3 },
  { items: ["🌧️", "☀️", "🌈", "🧦"], odd: 3 },
  { items: ["🚲", "🚌", "🚀", "🥦"], odd: 3 },
];

function QueLoucura({ onExit }: { onExit: () => void }) {
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const group = ODD_GROUPS[round]!;
  const pick = (index: number) => {
    if (index !== group.odd) {
      setMessage("Esse combina! Olha o intruso de novo.");
      return;
    }
    setScore((value) => value + 100);
    setMessage("Isso, achou o intruso!");
    window.setTimeout(() => {
      setMessage(null);
      if (round >= ODD_GROUPS.length - 1) setDone(true);
      else setRound((value) => value + 1);
    }, 350);
  };
  return (
    <GameShell
      gameId="loucura"
      title="Que Loucura!"
      score={score}
      round={Math.min(round + 1, ODD_GROUPS.length)}
      total={ODD_GROUPS.length}
      done={done}
      shareText={`Que Loucura!: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">
          Você desvendou todas as loucuras! {score} pontos.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-2">
            {group.items.map((item, index) => (
              <Button
                key={`${round}-${index}`}
                variant="outline"
                className="h-16 rounded-xl p-0 text-3xl"
                onClick={() => pick(index)}
                aria-label={`Símbolo ${item}`}
              >
                {item}
              </Button>
            ))}
          </div>
          {message ? (
            <p role="status" className="text-sm font-medium text-text-strong">
              {message}
            </p>
          ) : null}
        </>
      )}
    </GameShell>
  );
}

const SPEED_WORDS = ["CAFÉ", "PRAIA", "FUTEBOL", "SAUDADE", "CARNAVAL"];

function MeteMarcha({ onExit }: { onExit: () => void }) {
  const [round, setRound] = useState(0);
  const [typed, setTyped] = useState("");
  const [score, setScore] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const word = SPEED_WORDS[round]!;
  const check = () => {
    if (typed.trim().toUpperCase() === word) {
      setScore((value) => value + 100);
      setTyped("");
      setError(null);
      if (round >= SPEED_WORDS.length - 1) setDone(true);
      else setRound((value) => value + 1);
    } else {
      setError(`Quase! A palavra era ${word}.`);
    }
  };
  return (
    <GameShell
      gameId="marcha"
      title="Mete Marcha"
      score={score}
      round={Math.min(round + 1, SPEED_WORDS.length)}
      total={SPEED_WORDS.length}
      done={done}
      shareText={`Mete Marcha: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">Pé na tábua! {score} pontos.</p>
      ) : (
        <>
          <p className="text-center text-2xl font-bold tracking-widest text-text-strong">{word}</p>

          <Input
            aria-label="Digite a palavra"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            placeholder="Digite exatamente a palavra acima"
            maxLength={40}
          />
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <Button className="rounded-full" onClick={check}>
            Mete marcha!
          </Button>
        </>
      )}
    </GameShell>
  );
}

function BoaSorteAi({ onExit }: { onExit: () => void }) {
  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const flip = (choice: "cara" | "coroa") => {
    const roll = crypto.getRandomValues(new Uint8Array(1))[0]! % 2;
    const result = roll === 0 ? "cara" : "coroa";
    const won = result === choice;
    setScore((value) => value + (won ? 100 : 0));
    setMessage(won ? `Deu ${result}! Você ganhou 100 pontos.` : `Deu ${result}. Azarou dessa vez!`);
    window.setTimeout(() => {
      setMessage(null);
      if (round >= 3) setDone(true);
      else setRound((value) => value + 1);
    }, 500);
  };
  return (
    <GameShell
      gameId="sorte"
      title="Boa Sorte Aí"
      score={score}
      round={Math.min(round, 3)}
      total={3}
      done={done}
      shareText={`Boa Sorte Aí: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">
          Fim das três moedas: {score} pontos.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Button className="rounded-full" onClick={() => flip("cara")}>
              Cara
            </Button>

            <Button variant="outline" className="rounded-full" onClick={() => flip("coroa")}>
              Coroa
            </Button>
          </div>
          {message ? (
            <p role="status" className="text-sm font-medium text-text-strong">
              {message}
            </p>
          ) : null}
        </>
      )}
    </GameShell>
  );
}

const PHRASE_PARTS = [
  ["Hoje eu acordei", "No meio da reunião", "Depois do café", "Na fila do mercado"],
  ["com vontade de", "sem paciência para", "pensando em", "fingindo que ia"],
  ["dançar forró", "comer pastel", "resolver tudo", "tirar um cochilo"],
];

function BocaLivre({ onExit }: { onExit: () => void }) {
  const [parts, setParts] = useState<string[]>([]);
  const [built, setBuilt] = useState<string | null>(null);
  const choose = (part: string) => setParts((current) => [...current, part]);
  const build = () => {
    if (parts.length !== 3) return;
    setBuilt(parts.join(" "));
  };
  return (
    <GameShell
      gameId="boca"
      title="Boca Livre"
      score={0}
      round={Math.min(parts.length + 1, 3)}
      total={3}
      done={built !== null}
      shareText={`Minha frase no Boca Livre: ${built ?? ""}`}
      hideScore
      onExit={onExit}
    >
      {built ? (
        <div className="space-y-2">
          <p className="text-lg font-semibold text-text-strong">“{built}.”</p>

          <Button
            variant="outline"
            className="rounded-full"
            onClick={() => {
              setBuilt(null);
              setParts([]);
            }}
          >
            Montar outra
          </Button>
        </div>
      ) : (
        <>
          {PHRASE_PARTS.map((options, index) => (
            <div key={index} className="flex flex-wrap gap-2">
              {options.map((option) => (
                <Button
                  key={option}
                  size="sm"
                  variant={parts[index] === option ? "default" : "outline"}
                  className="rounded-full"
                  disabled={parts.length !== index}
                  onClick={() => choose(option)}
                >
                  {option}
                </Button>
              ))}
            </div>
          ))}
          <Button className="rounded-full" disabled={parts.length !== 3} onClick={build}>
            Falar a frase
          </Button>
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
  if (active === "jose") return <EagoraJose onExit={exit} />;
  if (active === "ligado") return <TaLigado onExit={exit} />;
  if (active === "loucura") return <QueLoucura onExit={exit} />;
  if (active === "marcha") return <MeteMarcha onExit={exit} />;
  if (active === "sorte") return <BoaSorteAi onExit={exit} />;
  if (active === "boca") return <BocaLivre onExit={exit} />;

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
