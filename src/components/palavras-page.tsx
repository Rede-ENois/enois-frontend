import { AppContainer } from "@/components/app-container";
import { DailyWord } from "@/components/daily-word";
import { MinigamesBackLink } from "@/components/design-system/minigames-back-link";

/** Tela própria de Palavras: só o desafio diário e o ranking, sem abas nem Édraw/Labirinto. */
export function PalavrasPage() {
  return (
    <AppContainer>
      <MinigamesBackLink />
      <DailyWord />
    </AppContainer>
  );
}
