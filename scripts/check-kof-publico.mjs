// Os três arquivos que o quadro do KofScript busca em `/kof/*` têm de sair no build como estáticos —
// e, um dia, saíram como `index.html`: o `cp` chegava ao `public/` depois do `vite build`, e o
// servidor respondia o HTML no lugar do `pacote.json` ("Não foi possível carregar o interpretador").
//
// Confere o conteúdo, não só a existência: o `pacote.json` precisa ser JSON, e o SHA-256 que ele
// declara precisa ser o do runtime ao lado — é a conta que o pai faz antes de entregar o runtime.
//
//   node scripts/check-kof-publico.mjs                       # a pasta instalada, antes da cópia
//   node scripts/check-kof-publico.mjs public/kof            # a pasta que o build vai servir
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const PACOTE = "node_modules/@rede-enois/design-system/kof";

/** As pendências encontradas em `pasta` (vazio: tudo certo). */
export function conferirKofPublico(pasta) {
  const ler = (nome) => {
    try {
      return readFileSync(join(pasta, nome), "utf8");
    } catch {
      return null;
    }
  };

  const pendencias = [];
  const pacote = ler("pacote.json");
  const runtime = ler("kof-runtime.mjs");
  const documento = ler("kof-sandbox.html");
  for (const [nome, texto] of [
    ["pacote.json", pacote],
    ["kof-runtime.mjs", runtime],
    ["kof-sandbox.html", documento],
  ]) {
    if (texto === null) pendencias.push(`${pasta}/${nome} não existe`);
  }
  if (pendencias.length) return pendencias;

  let manifesto;
  try {
    manifesto = JSON.parse(pacote);
  } catch {
    pendencias.push(
      `${pasta}/pacote.json não é JSON (${pacote.length} bytes: ${pacote.slice(0, 60).trim()})`,
    );
    return pendencias;
  }
  const sha = createHash("sha256").update(runtime).digest("hex");
  const declarado = manifesto?.sha256Runtime ?? manifesto?.arquivo?.sha256;
  if (declarado !== sha) {
    pendencias.push(`${pasta}/pacote.json declara ${declarado} e o runtime é ${sha}`);
  }
  if (documento.includes("__KOF_SHA256_")) {
    pendencias.push(`${pasta}/kof-sandbox.html saiu com hash pendente no CSP`);
  }
  return pendencias;
}

if (import.meta.url.endsWith(pathToFileURL(process.argv[1]).pathname)) {
  const pasta = process.argv[2] ?? PACOTE;
  const pendencias = conferirKofPublico(pasta);
  if (pendencias.length) {
    console.error(`O /kof/* não está pronto (${pasta}):\n- ${pendencias.join("\n- ")}`);
    process.exit(1);
  }
  console.log(`ok /kof/* em ${pasta} (pacote, runtime e o SHA do runtime batem)`);
}
