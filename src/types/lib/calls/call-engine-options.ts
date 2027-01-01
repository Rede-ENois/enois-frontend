import type { CallEngineApi } from "@/types/application/call/call-engine-api";
import type { CallJoin } from "@/types/application/call/call-join";
import type { CallKind } from "@/types/application/call/call-kind";

/** Tudo que o motor P2P recebe ao entrar numa sala; a mídia inicial já vem do clique da pessoa. */
export interface CallEngineOptions {
  callId: string;
  localUserId: string;
  kind: CallKind;
  join: CallJoin;
  initialMedia: MediaStream | null;
  mediaNotice: string | null;
  api: CallEngineApi;
}
