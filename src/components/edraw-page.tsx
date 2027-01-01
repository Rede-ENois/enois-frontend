import { AppContainer } from "@/components/app-container";
import { EdrawGame } from "@/components/design-system/edraw-game-view";
import { MinigamesBackLink } from "@/components/design-system/minigames-back-link";

/** Tela própria do Édraw: só o mural coletivo, sem abas nem outros jogos. */
export function EdrawPage() {
  return (
    <AppContainer>
      <MinigamesBackLink />
      <EdrawGame />
    </AppContainer>
  );
}
