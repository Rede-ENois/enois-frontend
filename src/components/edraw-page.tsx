import { AppContainer } from "@/components/app-container";
import { EdrawGame } from "@/components/design-system/edraw-game-view";

/** Tela própria do Édraw: só o mural coletivo, sem abas nem outros jogos. */
export function EdrawPage() {
  return (
    <AppContainer>
      <EdrawGame />
    </AppContainer>
  );
}
