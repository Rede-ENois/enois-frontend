import { useCallback, useEffect, useMemo, useState } from "react";

import { useExperienciasStore } from "@/stores/experiencias.store";
import type { ExperienceRankingEntry } from "@/types/application/experiencias/experience-ranking-entry";
import type { ExperienciasGameId } from "@/types/components/experiencias-game-id";
import { Button, Input } from "@rede-enois/design-system/ui";
import { Bomb, Brain, Flame, HelpCircle, Sparkles, Target, Timer, Wand2, Zap } from "lucide-react";

import { experienciasApi } from "@/lib/api/experiencias";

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
  {
    id: "deuruim",
    title: "Deu Ruim",
    tagline: "Monte a receita na ordem certa antes que a cozinha pegue fogo.",
    icon: Flame,
  },
  {
    id: "sevira",
    title: "Se Vira!",
    tagline: "Escolha o caminho certo em cada perrengue.",
    icon: Zap,
  },
  {
    id: "semcao",
    title: "Sem Caô",
    tagline: "Separe o fato do papo furado.",
    icon: Brain,
  },
  {
    id: "quente",
    title: "Tá Quente / Tá Frio",
    tagline: "Ache o número secreto com dicas de proximidade.",
    icon: Target,
  },
  {
    id: "vale",
    title: "Vale a Pena?",
    tagline: "Compare as ofertas e escolha a que compensa mais.",
    icon: Sparkles,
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
  { items: ["🍕", "🐶", "🐱", "🐸"], odd: 0 },
  { items: ["⚽", "🥕", "🏀", "🎾"], odd: 1 },
  { items: ["🌧️", "☀️", "🧦", "🌈"], odd: 2 },
  { items: ["🚲", "🥦", "🚌", "🚀"], odd: 1 },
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

const RECIPE = ["Ligar o fogo", "Colocar a panela", "Jogar os ingredientes", "Mexer sem parar"];

function DeuRuim({ onExit }: { onExit: () => void }) {
  const order = useMemo(() => [2, 0, 3, 1], []);
  const [progress, setProgress] = useState(0);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const click = (step: number) => {
    if (step === progress) {
      setMessage(null);
      if (progress === RECIPE.length - 1) {
        setScore((value) => value + 100);
        setDone(true);
      } else {
        setProgress((value) => value + 1);
      }
    } else {
      setMessage("Deu ruim! Essa não é a próxima etapa.");
      setScore((value) => Math.max(0, value - 20));
    }
  };
  return (
    <GameShell
      gameId="deuruim"
      title="Deu Ruim"
      score={score}
      round={Math.min(progress + 1, RECIPE.length)}
      total={RECIPE.length}
      done={done}
      shareText={`Deu Ruim: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">
          Receita completa sem queimar a cozinha! {score} pontos.
        </p>
      ) : (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            {order.map((step) => (
              <Button
                key={step}
                variant="outline"
                className="h-auto justify-start whitespace-normal rounded-xl py-3 text-left"
                onClick={() => click(step)}
              >
                {RECIPE[step]}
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

const PERREGUES = [
  {
    cena: "Choveu e você está sem guarda-chuva. Se vira!",
    opcoes: ["Corre debaixo da marquise", "Enfrenta a chuva cantando"],
    certa: 0,
  },
  {
    cena: "Acabou a bateria do celular e você está na rua.",
    opcoes: ["Pergunta as horas para alguém", "Fica olhando para o céu"],
    certa: 0,
  },
  {
    cena: "O Wi-Fi caiu no meio de uma reunião.",
    opcoes: ["Avisa pelo chat do celular", "Finge que travou de propósito"],
    certa: 0,
  },
  {
    cena: "O ingresso acabou de cair no chão da plateia.",
    opcoes: ["Acende a lanterna e pede ajuda", "Desiste do show"],
    certa: 0,
  },
];

function SeVira({ onExit }: { onExit: () => void }) {
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const scene = PERREGUES[round]!;
  const choose = (index: number) => {
    if (index === scene.certa) {
      setScore((value) => value + 100);
      setMessage("Se virou bem!");
      window.setTimeout(() => {
        setMessage(null);
        if (round >= PERREGUES.length - 1) setDone(true);
        else setRound((value) => value + 1);
      }, 350);
    } else {
      setMessage("Essa escolha complicou mais o perrengue.");
    }
  };
  return (
    <GameShell
      gameId="sevira"
      title="Se Vira!"
      score={score}
      round={Math.min(round + 1, PERREGUES.length)}
      total={PERREGUES.length}
      done={done}
      shareText={`Se Vira!: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">
          Você se virou em todos! {score} pontos.
        </p>
      ) : (
        <>
          <p className="text-base font-semibold text-text-strong">{scene.cena}</p>

          <div className="grid gap-2">
            {scene.opcoes.map((option, index) => (
              <Button
                key={option}
                variant="outline"
                className="h-auto justify-start whitespace-normal rounded-xl py-3 text-left"
                onClick={() => choose(index)}
              >
                {option}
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

const FACTS = [
  {
    texto: "O coração bombeia sangue pelo corpo.",
    verdade: true,
    porque: "Fato básico de biologia.",
  },
  {
    texto: "Usamos só 10% do cérebro.",
    verdade: false,
    porque: "Mito famoso: usamos o cérebro inteiro.",
  },
  {
    texto: "A água ferve a 100 °C ao nível do mar.",
    verdade: true,
    porque: "Depende da pressão atmosférica.",
  },
  {
    texto: "Cabelo e unha continuam crescendo depois de morrer.",
    verdade: false,
    porque: "É impressão pela retração da pele.",
  },
  {
    texto: "O Brasil fica no hemisfério ocidental.",
    verdade: true,
    porque: "Está a oeste de Greenwich.",
  },
];

function SemCao({ onExit }: { onExit: () => void }) {
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const fact = FACTS[round]!;
  const answer = (value: boolean) => {
    if (value === fact.verdade) {
      setScore((current) => current + 100);
      setMessage(`Boa! ${fact.porque}`);
      window.setTimeout(() => {
        setMessage(null);
        if (round >= FACTS.length - 1) setDone(true);
        else setRound((current) => current + 1);
      }, 650);
    } else {
      setMessage(`Caô! ${fact.porque}`);
    }
  };
  return (
    <GameShell
      gameId="semcao"
      title="Sem Caô"
      score={score}
      round={Math.min(round + 1, FACTS.length)}
      total={FACTS.length}
      done={done}
      shareText={`Sem Caô: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">Zero caô! {score} pontos.</p>
      ) : (
        <>
          <p className="text-base font-semibold text-text-strong">“{fact.texto}”</p>

          <div className="flex flex-wrap gap-2">
            <Button className="rounded-full" onClick={() => answer(true)}>
              É fato
            </Button>

            <Button variant="outline" className="rounded-full" onClick={() => answer(false)}>
              É caô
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

const SECRETS = [37, 72, 15];

function TaQuenteFrio({ onExit }: { onExit: () => void }) {
  const [round, setRound] = useState(0);
  const [guess, setGuess] = useState("");
  const [tries, setTries] = useState(0);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const secret = SECRETS[round]!;
  const tryGuess = () => {
    const value = Number(guess.trim());
    if (!Number.isInteger(value) || value < 1 || value > 100) {
      setMessage("Digite um número de 1 a 100.");
      return;
    }
    const nextTries = tries + 1;
    const distance = Math.abs(value - secret);
    if (distance === 0) {
      setScore((current) => current + Math.max(20, 120 - nextTries * 20));
      setMessage("Acertou na mosca!");
      window.setTimeout(() => {
        setMessage(null);
        setGuess("");
        setTries(0);
        if (round >= SECRETS.length - 1) setDone(true);
        else setRound((current) => current + 1);
      }, 450);
      return;
    }
    setTries(nextTries);
    setMessage(distance <= 8 ? "Tá quente!" : distance <= 25 ? "Tá morno." : "Tá frio.");
    if (nextTries >= 6) {
      setMessage(`Acabaram as tentativas: o número era ${secret}.`);
      window.setTimeout(() => {
        setMessage(null);
        setGuess("");
        setTries(0);
        if (round >= SECRETS.length - 1) setDone(true);
        else setRound((current) => current + 1);
      }, 700);
    }
  };
  return (
    <GameShell
      gameId="quente"
      title="Tá Quente / Tá Frio"
      score={score}
      round={Math.min(round + 1, SECRETS.length)}
      total={SECRETS.length}
      done={done}
      shareText={`Tá Quente / Tá Frio: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">
          Terminou os três números! {score} pontos.
        </p>
      ) : (
        <>
          <p className="text-sm text-text-subtle">Tentativas: {tries}/6 · Número de 1 a 100</p>

          <Input
            aria-label="Seu palpite"
            value={guess}
            onChange={(event) => setGuess(event.target.value)}
            placeholder="Digite um número"
            inputMode="numeric"
            maxLength={3}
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

const DEALS = [
  {
    pergunta: "100 g por R$ 4,00 ou 250 g por R$ 9,00?",
    a: "100 g por R$ 4,00",
    b: "250 g por R$ 9,00",
    certa: "b",
    porque: "R$ 36/kg contra R$ 40/kg.",
  },
  {
    pergunta: "6 latas por R$ 18,00 ou 10 latas por R$ 28,00?",
    a: "6 latas por R$ 18,00",
    b: "10 latas por R$ 28,00",
    certa: "b",
    porque: "R$ 2,80 por lata contra R$ 3,00.",
  },
  {
    pergunta: "1 kg por R$ 12,00 ou 3 kg por R$ 33,00?",
    a: "1 kg por R$ 12,00",
    b: "3 kg por R$ 33,00",
    certa: "a",
    porque: "R$ 12,00/kg contra R$ 11,00/kg no pacote de 3 kg.",
  },
  {
    pergunta: "2 litros por R$ 7,00 ou 1 litro por R$ 3,20?",
    a: "2 litros por R$ 7,00",
    b: "1 litro por R$ 3,20",
    certa: "b",
    porque: "R$ 3,50/L contra R$ 3,20/L.",
  },
];

function ValeAPena({ onExit }: { onExit: () => void }) {
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const deal = DEALS[round]!;
  const choose = (choice: "a" | "b") => {
    if (choice === deal.certa) {
      setScore((current) => current + 100);
      setMessage(`Compensou! ${deal.porque}`);
      window.setTimeout(() => {
        setMessage(null);
        if (round >= DEALS.length - 1) setDone(true);
        else setRound((current) => current + 1);
      }, 650);
    } else {
      setMessage(`Não compensou: ${deal.porque}`);
    }
  };
  return (
    <GameShell
      gameId="vale"
      title="Vale a Pena?"
      score={score}
      round={Math.min(round + 1, DEALS.length)}
      total={DEALS.length}
      done={done}
      shareText={`Vale a Pena?: ${score} pontos no Énóis`}
      onExit={onExit}
    >
      {done ? (
        <p className="text-lg font-semibold text-text-strong">Economia feita! {score} pontos.</p>
      ) : (
        <>
          <p className="text-base font-semibold text-text-strong">{deal.pergunta}</p>

          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              variant="outline"
              className="h-auto whitespace-normal rounded-xl py-3"
              onClick={() => choose("a")}
            >
              {deal.a}
            </Button>

            <Button
              variant="outline"
              className="h-auto whitespace-normal rounded-xl py-3"
              onClick={() => choose("b")}
            >
              {deal.b}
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
  if (active === "deuruim") return <DeuRuim onExit={exit} />;
  if (active === "sevira") return <SeVira onExit={exit} />;
  if (active === "semcao") return <SemCao onExit={exit} />;
  if (active === "quente") return <TaQuenteFrio onExit={exit} />;
  if (active === "vale") return <ValeAPena onExit={exit} />;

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
          Quinze desafios curtos, sem instalação e sem complicação. Escolha um e tente bater seu
          recorde neste aparelho.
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
