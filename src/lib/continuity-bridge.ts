import { isPeerShareablePath } from "./offline-cache";

/**
 * Ponte mínima entre o cliente de API e o Browser Node para a continuidade do cache offline.
 *
 * O runtime ativo (quando existe e tem pares conectados) registra aqui o leitor de respostas
 * públicas; o `api-client` chama o leitor somente depois de falhar a leitura local, e só para
 * rotas públicas (`isPeerShareablePath`). Sem runtime registrado, devolve null na hora.
 */
let provider: ((path: string) => Promise<string | null>) | null = null;

export function registerPeerCacheProvider(
  next: (path: string) => Promise<string | null>,
): () => void {
  provider = next;
  return () => {
    if (provider === next) provider = null;
  };
}

export async function readPeerCachedBody(path: string): Promise<string | null> {
  if (!provider || !isPeerShareablePath(path)) return null;
  try {
    return await provider(path);
  } catch {
    return null;
  }
}
