import { useEffect, useRef } from "react";

import type { WordDoubleState } from "@/types/application/daily-games/word-double-state";
import type { WordMark } from "@/types/application/daily-games/word-mark";
import { useMessages } from "@rede-enois/design-system";

const KEYS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const MAX_ATTEMPTS = 6;

const markClass = (mark: WordMark | null, letter: string) => {
  if (!letter) return "border-border-soft bg-card text-text-strong";
  if (mark === "CORRECT") return "border-emerald-600 bg-emerald-600 text-white";
  if (mark === "PRESENT") return "border-amber-500 bg-amber-500 text-white";
  if (mark === "ABSENT") return "border-border-soft bg-muted text-muted-foreground";
  return "border-border-soft bg-card text-text-strong";
};

function DoubleBoard({
  title,
  guesses,
  draft,
  active,
  marksKey,
}: {
  title: string;
  guesses: WordDoubleState["guesses"];
  draft: string;
  active: boolean;
  marksKey: "marksA" | "marksB";
}) {
  const solved = guesses.some((guess) => guess[marksKey].every((mark) => mark === "CORRECT"));
  return (
    <div className="min-w-0 flex-1 space-y-2" aria-label={title}>
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-text-subtle">
        {title}
        {solved && (
          <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] text-white">
            Resolvida
          </span>
        )}
      </p>

      <div className="mx-auto grid w-full max-w-[240px] gap-1">
        {Array.from({ length: MAX_ATTEMPTS }, (_, row) => {
          const guess = guesses[row];
          const activeRow = active && row === guesses.length;
          const letters = guess?.word.split("") ?? (activeRow ? draft.split("") : []);
          return (
            <div key={row} role="row" className="grid grid-cols-5 gap-1">
              {Array.from({ length: 5 }, (_, col) => {
                const letter = letters[col] ?? "";
                const mark = guess ? guess[marksKey][col] : null;
                return (
                  <span
                    key={col}
                    className={`grid aspect-square place-items-center rounded-md border text-sm font-bold uppercase ${markClass(mark, letter)}`}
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

/** Duetto do Palavra: duas respostas, 6 tentativas compartilhadas, cada palpite vale nos dois quadros. */
export function WordDoubleView({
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
  state?: WordDoubleState;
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
        aria-label="Dobrar aposta"
      >
        Carregando Dobrar aposta…
      </section>
    );
  }
  if (error) {
    return (
      <section
        className="surface-card mt-4 space-y-2 p-5 text-sm text-text-subtle"
        aria-label="Dobrar aposta"
      >
        <p>Não foi possível carregar o Dobrar aposta.</p>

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
      <section className="surface-card mt-4 space-y-3 p-5 sm:p-6" aria-label="Dobrar aposta">
        <h3 className="text-lg font-semibold text-text-strong">Dobrar aposta</h3>

        <p className="text-sm text-text-subtle">
          Desafio extra estilo Duetto: descubra <strong>duas palavras</strong> em até 6 tentativas
          compartilhadas. Cada letra joga nos dois quadros. Acertar as duas na mesma sessão dobra o
          prêmio; falhar em uma delas perde a vitória do dia.
        </p>

        <button
          type="button"
          disabled={startPending}
          onClick={onStart}
          className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {startPending ? "Iniciando…" : "Dobrar aposta"}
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
      <section className="surface-card mt-4 space-y-4 p-5 sm:p-6" aria-label="Dobrar aposta">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-semibold text-text-strong">Dobrar aposta · Duetto</h3>

          <span className="text-xs text-text-subtle">
            Tentativa {state.guesses.length + 1}/{MAX_ATTEMPTS}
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
          className="flex flex-col gap-5 sm:flex-row sm:gap-6"
          onClick={() => nativeInputRef.current?.focus()}
        >
          <DoubleBoard
            title="Palavra 1"
            guesses={state.guesses}
            draft={draft}
            active
            marksKey="marksA"
          />
          <DoubleBoard
            title="Palavra 2"
            guesses={state.guesses}
            draft={draft}
            active
            marksKey="marksB"
          />
        </div>

        <div className="w-full sm:hidden">
          <label
            htmlFor="word-double-native-input"
            className="mb-1 block text-[11px] font-semibold text-muted-foreground"
          >
            {messages.nativeInputLabel}
          </label>

          <input
            id="word-double-native-input"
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
            data-testid="word-double-native-input"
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

        <div className="mx-auto max-w-md space-y-1.5" aria-label="Teclado do Dobrar aposta">
          {KEYS.map((row, i) => (
            <div key={row} className="flex justify-center gap-1">
              {i === 2 && (
                <button
                  type="button"
                  onClick={() => onKey("ENTER")}
                  disabled={guessPending || draft.length < 5}
                  className="min-h-11 rounded-md border border-border-soft bg-card px-2.5 py-2 text-[11px] font-semibold disabled:opacity-40"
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
      aria-label="Resultado do Dobrar aposta"
    >
      <h3 className="text-lg font-semibold text-text-strong">
        {won
          ? "Aposta dobrada! Você acertou as duas palavras."
          : "Aposta perdida: uma das palavras escapou."}
      </h3>

      <p className="text-sm text-text-subtle">
        {won
          ? "O prêmio do dia foi dobrado no ranking do Palavra."
          : "A vitória do desafio normal foi desfeita e você sai do ranking de hoje."}
      </p>

      <p className="text-sm text-text-strong">
        Palavras: <strong>{state.answerA}</strong> e <strong>{state.answerB}</strong>
      </p>

      <div className="flex gap-6 pt-2">
        <DoubleBoard
          title="Palavra 1"
          guesses={state.guesses}
          draft=""
          active={false}
          marksKey="marksA"
        />
        <DoubleBoard
          title="Palavra 2"
          guesses={state.guesses}
          draft=""
          active={false}
          marksKey="marksB"
        />
      </div>
    </section>
  );
}
