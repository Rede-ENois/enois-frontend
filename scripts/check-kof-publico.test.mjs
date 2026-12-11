import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { conferirKofPublico } from "./check-kof-publico.mjs";

// O cenário que pegou a qa: os três caminhos existem, mas o `pacote.json` e o runtime são o
// `index.html` que o servidor devolveu no lugar deles.
function pastaCom(pacote, runtime, documento = "<!doctype html><script>/* ponte */</script>") {
  const pasta = mkdtempSync(join(tmpdir(), "kof-"));
  writeFileSync(join(pasta, "pacote.json"), pacote);
  writeFileSync(join(pasta, "kof-runtime.mjs"), runtime);
  writeFileSync(join(pasta, "kof-sandbox.html"), documento);
  return pasta;
}

const SHA = "19b790e1b15c19436e60b44ab3298ba442b68d988b122dee715e20e359271bb9";
const RUNTIME = '/** KofScript */\nexport const versao = "0.8.1";\n';
const PACOTE = JSON.stringify({ versao: "0.8.1", sha256Runtime: "<sha>" });

test("pacote, runtime e documento no lugar: sem pendência", async () => {
  const { createHash } = await import("node:crypto");
  const sha = createHash("sha256").update(RUNTIME).digest("hex");
  const pendencias = conferirKofPublico(pastaCom(PACOTE.replace("<sha>", sha), RUNTIME));
  assert.deepEqual(pendencias, []);
});

test("o index.html no lugar do pacote é pendência com o texto, não um só caminho", () => {
  const index = "<!doctype html><html><body>app</body></html>";
  const [pendencia] = conferirKofPublico(pastaCom(index, RUNTIME));
  assert.match(pendencia, /pacote\.json não é JSON \(\d+ bytes: <!doctype html>/);
});

test("SHA declarado diferente do runtime é pendência", () => {
  const pendencias = conferirKofPublico(pastaCom(PACOTE.replace("<sha>", SHA), RUNTIME));
  assert.equal(pendencias.length, 1);
  assert.match(pendencias[0], /declara .* e o runtime é/);
});

test("arquivo ausente nomeia o arquivo", () => {
  const pasta = pastaCom(PACOTE, RUNTIME);
  writeFileSync(join(pasta, "kof-sandbox.html"), "");
  const pendencias = conferirKofPublico(join(pasta, "nao-existe"));
  assert.equal(pendencias.length, 3);
  assert.ok(pendencias.every((p) => p.includes("não existe")));
});

test("documento com hash pendente no CSP é pendência", async () => {
  const { createHash } = await import("node:crypto");
  const sha = createHash("sha256").update(RUNTIME).digest("hex");
  const pendencias = conferirKofPublico(
    pastaCom(
      PACOTE.replace("<sha>", sha),
      RUNTIME,
      "<script>'sha256-__KOF_SHA256_PONTE__'</script>",
    ),
  );
  assert.equal(pendencias.length, 1);
  assert.match(pendencias[0], /hash pendente/);
});
