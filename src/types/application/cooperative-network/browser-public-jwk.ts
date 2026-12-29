/** JWK público EC P-256 canônico (sem membro privado `d`). */
export type BrowserPublicJwk = {
  kty: "EC";
  crv: "P-256";
  x: string;
  y: string;
};
