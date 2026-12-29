import { base64UrlEncode } from "../encoding/base64url";

/** SHA-256 em base64url sem padding usando WebCrypto; disponível na janela e no worker. */
export async function sha256Base64Url(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("WebCrypto indisponível neste navegador.");
  }
  const digest = await subtle.digest("SHA-256", bytes);
  return base64UrlEncode(new Uint8Array(digest));
}
