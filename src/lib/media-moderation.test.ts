import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api-client";
import { isNetworkFailure, isProhibitedContent } from "@/lib/media-moderation";

describe("classificação do erro de envio do anexo", () => {
  it("reconhece a queda de rede como falha de envio, não como imagem bloqueada", () => {
    expect(isNetworkFailure(new ApiError(0, "NETWORK_ERROR", "sem conexão", "/media/uploads"))).toBe(
      true,
    );
    expect(isNetworkFailure(new ApiError(0, "SESSION_CHECK_UNAVAILABLE", "sem conexão"))).toBe(
      true,
    );
  });

  it("não trata recusa de conteúdo nem recusa do servidor como falha de rede", () => {
    expect(isNetworkFailure(new ApiError(400, "IMAGE_CONTENT_NOT_ALLOWED", "conteúdo"))).toBe(
      false,
    );
    expect(isNetworkFailure(new ApiError(413, "MEDIA_TOO_LARGE", "grande demais"))).toBe(false);
    expect(isNetworkFailure(new Error("Upload falhou: 0"))).toBe(false);
    expect(isNetworkFailure(null)).toBe(false);
  });

  it("continua separando a recusa de conteúdo, que abre a lição de bons modos", () => {
    expect(isProhibitedContent(new ApiError(400, "IMAGE_CONTENT_NOT_ALLOWED", "conteúdo"))).toBe(
      true,
    );
    expect(isProhibitedContent(new ApiError(0, "NETWORK_ERROR", "sem conexão"))).toBe(false);
  });
});
