import { useEffect, useRef } from "react";

import type { WordAcheFacilState } from "@/types/application/daily-games/word-ache-facil-state";
import type { WordMark } from "@/types/application/daily-games/word-mark";
import { useMessages } from "@rede-enois/design-system";

const KEYS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const WORD_LENGTH = 7;

const markClass = (mark: WordMark | null, letter: string) => {
  if (!letter) return "border-border-soft bg-card text-text-strong";
  if (mark === "CORRECT") return "border-emerald-600 bg-emerald-600 text-white";
  if (mark === "PRESENT") return "border-amber-500 bg-amber-500 text-white";
  if (mark === "ABSENT") return "border-border-soft bg-muted text-muted-foreground";
  return "border-border-soft bg-card text-text-strong";
};

function AcheFacilBoard({
  title,
  guesses,
  draft,
  active,
  marksKey,
  testId,
}: {
  title: string;
  guesses: WordAcheFacilState["guesses"];
  draft: string;
  active: boolean;
  marksKey: "marksA" | "marksB" | "marksC" | "marksD";
  testId: string;
}) {
  const solved = guesses.some((guess) => guess[marksKey].every((mark) => mark === "CORRECT"));
  return (
    <div className="min-w-0 space-y-1.5" aria-label={title} data-testid={testId}>
      <p className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-text-subtle sm:text-xs">
        {title}
        {solved && (
          <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[9px] text-white">
            Resolvida
          </span>
        )}
      </p>

      <div className="mx-auto grid w-full gap-0.5 sm:gap-1">
        {Array.from({ length: 10 }, (_, row) => {
          const guess = guesses[row];
          const activeRow = active && row === guesses.length;
          const letters = guess?.word.split("") ?? (activeRow ? draft.split("") : []);
          return (
            <div key={row} role="row" className="grid grid-cols-7 gap-0.5 sm:gap-1">
              {Array.from({ length: WORD_LENGTH }, (_, col) => {
                const letter = letters[col] ?? "";
                const mark = guess ? guess[marksKey][col] : null;
                return (
                  <span
                    key={col}
                    data-testid={`${testId}-cell-${row}-${col}`}
                    data-mark={mark ?? ""}
                    className={`grid aspect-square place-items-center rounded border text-[10px] font-bold uppercase sm:text-xs ${markClass(mark, letter)}`}
                  >
                    {letter}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Ache Fácil: 4 palavras de 7 letras, 10 tentativas compartilhadas, prêmio 4× (dobro do Dobrar aposta). */
export function WordAcheFacilView({
  state,
  loading,
  error,
  onRetry,
  onStart,
  startPending,
  startError,
  draft,
  onKey,
  guessPending,
  localError,
}: {
  state?: WordAcheFacilState;
  loading: boolean;
  error?: boolean;
  onRetry: () => void;
  onStart: () => void;
  startPending: boolean;
  startError: string | null;
  draft: string;
  onKey: (key: string) => void;
  guessPending: boolean;
  localError: string | null;
}) {
  const messages = useMessages().dailyWord;
  const nativeInputRef = useRef<HTMLInputElement>(null);
  const playing = state?.status === "IN_PROGRESS";
  const maxAttempts = state?.maxAttempts ?? 10;

  useEffect(() => {
    if (!playing) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      const key =
        event.key === "Enter" ? "ENTER" : event.key === "Backspace" ? "⌫" : event.key.toUpperCase();
      if (!/^[A-Z]$/.test(key) && key !== "ENTER" && key !== "⌫") return;
      event.preventDefault();
      onKey(key);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onKey, playing]);

  if (loading) {
    return (
      <section
        className="surface-card mt-4 p-5 text-sm text-muted-foreground"
        aria-label="Ache Fácil"
      >
        Carregando Ache Fácil…
      </section>
    );
  }
  if (error) {
    return (
      <section
        className="surface-card mt-4 space-y-2 p-5 text-sm text-text-subtle"
        aria-label="Ache Fácil"
      >
        <p>Não foi possível carregar o Ache Fácil.</p>

        <button type="button" onClick={onRetry} className="font-medium text-primary underline">
          Tentar novamente
        </button>
      </section>
    );
  }
  if (!state) return null;
  if (state.status === "NOT_STARTED" && !state.canStart) return null;
  if (state.status === "NOT_STARTED") {
    return (
      <section
        className="surface-card mt-4 space-y-3 p-5 sm:p-6"
        aria-label="Ache Fácil"
        data-testid="ache-facil"
      >
        <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
          Terceiro modo · mais difícil
        </p>

        <h3 className="text-lg font-semibold text-text-strong">Ache Fácil</h3>

        <p className="text-sm text-text-subtle">
          Descubra <strong>quatro palavras de 7 letras</strong> em até{" "}
          <strong>10 tentativas</strong> compartilhadas. Cada palpite vale nos quatro quadros.
          Acertar todas paga <strong>o dobro do Dobrar aposta</strong> (4× o prêmio do dia); falhar
          desfaz a vitória do dia.
        </p>

        <button
          type="button"
          disabled={startPending}
          onClick={onStart}
          data-testid="ache-facil-start"
          className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {startPending ? "Iniciando…" : "Jogar Ache Fácil"}
        </button>
        {startError && (
          <p className="text-sm text-destructive" role="alert">
            {startError}
          </p>
        )}
      </section>
    );
  }
  if (playing) {
    return (
      <section
        className="surface-card mt-4 space-y-4 p-4 sm:p-6"
        aria-label="Ache Fácil"
        data-testid="ache-facil"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-semibold text-text-strong">Ache Fácil · 4 palavras</h3>

          <span className="text-xs text-text-subtle" data-testid="ache-facil-attempts">
            Tentativa {state.guesses.length + 1}/{maxAttempts}
          </span>
        </div>
        {localError && (
          <p
            className="rounded bg-card px-3 py-1.5 text-sm font-medium text-destructive shadow"
            role="alert"
          >
            {localError}
          </p>
        )}
        <div
          className="grid grid-cols-2 gap-3 sm:gap-5"
          onClick={() => nativeInputRef.current?.focus()}
        >
          <AcheFacilBoard
            title="Palavra 1"
            guesses={state.guesses}
            draft={draft}
            active
            marksKey="marksA"
            testId="ache-facil-board-a"
          />
          <AcheFacilBoard
            title="Palavra 2"
            guesses={state.guesses}
            draft={draft}
            active
            marksKey="marksB"
            testId="ache-facil-board-b"
          />
          <AcheFacilBoard
            title="Palavra 3"
            guesses={state.guesses}
            draft={draft}
            active
            marksKey="marksC"
            testId="ache-facil-board-c"
          />
          <AcheFacilBoard
            title="Palavra 4"
            guesses={state.guesses}
            draft={draft}
            active
            marksKey="marksD"
            testId="ache-facil-board-d"
          />
        </div>

        <div className="w-full sm:hidden">
          <label
            htmlFor="ache-facil-native-input"
            className="mb-1 block text-[11px] font-semibold text-muted-foreground"
          >
            {messages.nativeInputLabel}
          </label>

          <input
            id="ache-facil-native-input"
            ref={nativeInputRef}
            type="text"
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            defaultValue=""
            aria-label={messages.nativeInputLabel}
            placeholder={messages.nativeInputPlaceholder}
            data-testid="ache-facil-native-input"
            className="h-11 w-full rounded-xl border border-border bg-card px-3 text-base font-semibold uppercase tracking-widest text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary"
            onChange={(event) => {
              const letters = event.currentTarget.value.toUpperCase().replace(/[^A-Z]/g, "");
              event.currentTarget.value = "";
              for (const letter of letters) onKey(letter);
            }}
            onKeyDown={(event) => {
              if (event.key === "Backspace") {
                event.preventDefault();
                onKey("⌫");
              } else if (event.key === "Enter") {
                event.preventDefault();
                onKey("ENTER");
              }
            }}
          />
        </div>

        <div
          className="mx-auto max-w-md space-y-1.5"
          role="group"
          aria-label="Teclado do Ache Fácil"
        >
          {KEYS.map((row, i) => (
            <div key={row} className="flex justify-center gap-1">
              {i === 2 && (
                <button
                  type="button"
                  onClick={() => onKey("ENTER")}
                  disabled={guessPending || draft.length < WORD_LENGTH}
                  className="min-h-11 rounded-md border border-border-soft bg-card px-2 py-2 text-[11px] font-semibold disabled:opacity-40"
                >
                  ENTER
                </button>
              )}
              {row.split("").map((letter) => (
                <button
                  key={letter}
                  type="button"
                  onClick={() => onKey(letter)}
                  className="min-h-11 min-w-0 flex-1 rounded-md border border-border-soft bg-card text-xs font-semibold sm:text-sm"
                >
                  {letter}
                </button>
              ))}
              {i === 2 && (
                <button
                  type="button"
                  onClick={() => onKey("⌫")}
                  aria-label="Apagar"
                  className="min-h-11 rounded-md border border-border-soft bg-card px-2 py-2 text-xs font-semibold"
                >
                  ⌫
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    );
  }
  const won = state.status === "WON";
  return (
    <section
      className="surface-card mt-4 space-y-2 p-5 sm:p-6"
      aria-label="Resultado do Ache Fácil"
      data-testid="ache-facil-result"
    >
      <h3 className="text-lg font-semibold text-text-strong">
        {won
          ? "Ache Fácil vencido! Prêmio quadruplicado."
          : "Ache Fácil perdido: uma das palavras escapou."}
      </h3>

      <p className="text-sm text-text-subtle">
        {won
          ? "As quatro palavras foram achadas: o prêmio do dia vale 4× (o dobro do Dobrar aposta)."
          : "A vitória do desafio normal foi desfeita e você sai do ranking de hoje."}
      </p>

      <dl className="grid grid-cols-2 gap-2 pt-2 text-sm">
        {[
          ["Palavra 1", state.answerA],
          ["Palavra 2", state.answerB],
          ["Palavra 3", state.answerC],
          ["Palavra 4", state.answerD],
        ].map(([label, answer]) => (
          <div key={label} className="rounded-lg border border-border-soft bg-card px-3 py-2">
            <dt className="text-[10px] uppercase tracking-wider text-text-subtle">{label}</dt>

            <dd className="font-mono text-base font-bold tracking-wider text-text-strong">
              {answer}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
