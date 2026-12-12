import type { ConversationKeyView } from "@/types/application/e2e/conversation-key-view";
import type { KeypairHistoryView } from "@/types/application/e2e/keypair-history-view";
import type { KeypairView } from "@/types/application/e2e/keypair-view";
import type { PublicKeyView } from "@/types/application/e2e/public-key-view";

import { api } from "../api-client";

export const e2eApi = {
  uploadKeypair: (publicKey: string, encryptedPrivateKey: string, algorithm: string) =>
    api.post<{ id: string; status: string }>("/e2e/keypair", {
      publicKey,
      encryptedPrivateKey,
      algorithm,
    }),

  /**
   * Recifra o histórico inteiro com a senha nova de uma vez. A mesma pública só troca o envelope
   * da privada; as gerações antigas continuam no histórico, agora abertas pela senha nova.
   */
  reencryptKeypairs: (keypairs: Array<{ publicKey: string; encryptedPrivateKey: string }>) =>
    api.post<{ status: string }>("/e2e/keypairs/reencrypt", keypairs),

  myKeypair: () => api.get<KeypairView>("/e2e/keypair"),

  /** Keypairs do próprio usuário, do mais recente pro mais antigo (o ativo é o primeiro). */
  keypairHistory: () => api.get<KeypairHistoryView[]>("/e2e/keypair/history"),

  userPublicKey: (userId: string) =>
    api.get<PublicKeyView>(`/e2e/keypair/${encodeURIComponent(userId)}`),

  /** Retorna a public key ativa de cada usuario. Quem nao tem keypair nao aparece no mapa. */
  batchPublicKeys: (userIds: string[]) =>
    api.post<Record<string, string>>("/e2e/keypairs/batch", userIds),

  distributeConversationKey: (
    conversationId: string,
    participants: Array<{ userId: string; encryptedKey: string }>,
  ) => api.post<{ status: string }>(`/e2e/conversations/${conversationId}/keys`, participants),

  myConversationKey: (conversationId: string) =>
    api.get<ConversationKeyView>(`/e2e/conversations/${conversationId}/key`),
};
