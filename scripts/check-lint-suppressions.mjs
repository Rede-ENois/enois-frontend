// eslint-suppressions.json freezes lint debt that predates a rule. It may only shrink: a pull
// request that raises a count (for example by running `eslint --suppress-all` to hide a new
// violation) fails here.
//
// As regras são explícitas para não abrir buraco:
// - arquivo que entra novo no baseline falha, mesmo que outro arquivo tenha sido apagado;
// - regra nova num arquivo que já estava no baseline falha pelo mesmo motivo;
// - contagem que sobe num arquivo/regra existente só passa quando um arquivo realmente removido
//   (fora do git do HEAD e do disco) liberou a mesma regra — a remoção não paga dívida de outra
//   regra;
// - renomeação só migra a supressão quando o git a reconhece como renomeação e nenhuma contagem
//   por regra cresceu. Sem essa prova, falha: o caminho é corrigir a violação e rodar
//   `npx eslint . --prune-suppressions`.
//
// A esteira tem duas bases, e cada uma responde pelo que a outra vai receber:
// - a `qa` é avaliada contra ela mesma: um pedido para a `qa` não sobe dívida em relação ao que já
//   mora na `qa`;
// - a `qa` vai para a `main` no pedido de volta. Contra a `main` só fica pendente a dívida que
//   sobe além do que a `qa` já leva; a dívida que a `qa` já levou foi pautada pelo pedido de volta
//   e não é cobrada de novo em cada pedido para a esteira.
//
// Usage: node scripts/check-lint-suppressions.mjs [<base-ref>]
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const FILE = "eslint-suppressions.json";
const QA_BASES = ["origin/qa"];
const PROD_BASES = ["origin/main"];

const failures = [];
const problems = [];

function git(args) {
  return execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

// null: a base não existe (é pulada); false: a base existe mas não respondeu (falha).
function readBase(baseRef) {
  try {
    git(["rev-parse", "--verify", "--quiet", `${baseRef}^{commit}`]);
    git(["cat-file", "-e", `${baseRef}:${FILE}`]);
  } catch {
    return null;
  }

  let text;
  try {
    text = git(["show", `${baseRef}:${FILE}`]);
  } catch {
    console.error(`Não foi possível ler ${FILE} em ${baseRef}.`);
    return false;
  }

  try {
    return JSON.parse(text);
  } catch {
    console.error(`${FILE} não é um JSON válido em ${baseRef}.`);
    process.exit(2);
  }
}

function resolve(refs, role) {
  const out = [];
  for (const baseRef of refs) {
    const base = readBase(baseRef);
    if (base === false) failures.push(`a base ${role} ${baseRef} não respondeu`);
    else if (base !== null) out.push({ ref: baseRef, base });
  }
  return out;
}

function trackedFiles(ref) {
  const output = git(["ls-tree", "-r", "--name-only", ref]);
  return new Set(output.split("\n").filter(Boolean));
}

// O git só entra como prova de renomeação; sem um `R` explícito, o arquivo de destino é tratado
// como novo e falha. A similaridade padrão (50%) evita aceitar uma reescrita como mudança de lugar.
function renamesFrom(base) {
  const output = git(["diff", "--name-status", "-M", "--diff-filter=R", base, "HEAD", "--"]);
  const byTarget = new Map();
  for (const line of output.split("\n")) {
    if (!line) continue;
    const [status, from, to] = line.split("\t");
    if (status.startsWith("R") && from && to) byTarget.set(to, from);
  }
  return byTarget;
}

function countsByRule(suppressions) {
  const byRule = new Map();
  for (const [file, rules] of Object.entries(suppressions)) {
    for (const [rule, { count }] of Object.entries(rules)) {
      if (!byRule.has(rule)) byRule.set(rule, new Map());
      byRule.get(rule).set(file, count);
    }
  }
  return byRule;
}

function totalByRule(byRule) {
  const totals = new Map();
  for (const [rule, files] of byRule) {
    let total = 0;
    for (const count of files.values()) total += count;
    totals.set(rule, total);
  }
  return totals;
}

function describeRules(rules) {
  return Object.entries(rules)
    .map(([rule, { count }]) => `${rule} (${count})`)
    .join(", ");
}

/**
 * Compara a árvore atual com uma base. Devolve as violações de texto (arquivo novo, regra nova,
 * renomeação sem prova), um problema por regra que cresceu — com `debt` dizendo se a remoção de
 * arquivos paga o crescimento — e quanto cada regra cresceu.
 */
function compare(base, baseRef) {
  const renames = renamesFrom(baseRef);
  const renameSources = new Set(renames.values());
  const baseByRule = countsByRule(base);
  const headByRule = countsByRule(head);
  const baseTotal = totalByRule(baseByRule);
  const headTotal = totalByRule(headByRule);
  const messages = [];
  const growthByRule = new Map();

  for (const [file, rules] of Object.entries(head)) {
    const baseRules = base[file];
    const oldPath = renames.get(file);

    if (baseRules === undefined && oldPath === undefined) {
      messages.push(`arquivo novo com supressão: ${file} (${describeRules(rules)})`);
      continue;
    }

    if (baseRules === undefined && oldPath !== undefined) {
      const oldRules = base[oldPath] ?? {};
      const reasons = [];

      if (headTracked.has(oldPath) || existsSync(oldPath)) {
        reasons.push(`a origem ${oldPath} ainda existe`);
      }

      for (const [rule, { count }] of Object.entries(rules)) {
        const before = oldRules[rule]?.count;
        if (before === undefined) {
          reasons.push(`a regra ${rule} não existia em ${oldPath}`);
        } else if (count > before) {
          reasons.push(`${rule}: ${before} -> ${count}`);
        } else if (headTotal.get(rule) > (baseTotal.get(rule) ?? 0)) {
          reasons.push(
            `o total da regra ${rule} cresceu (${baseTotal.get(rule) ?? 0} -> ${headTotal.get(rule)})`,
          );
        }
      }

      if (reasons.length > 0) {
        messages.push(
          `renomeação não comprovada: ${oldPath} -> ${file}\n      ${reasons.join("\n      ")}`,
        );
      }
      continue;
    }

    for (const [rule, { count }] of Object.entries(rules)) {
      const before = baseRules[rule]?.count;
      if (before === undefined) {
        messages.push(`regra nova em arquivo existente: ${file}: ${rule} (${count})`);
      } else if (count > before) {
        if (!growthByRule.has(rule)) growthByRule.set(rule, []);
        growthByRule.get(rule).push({ file, before, count });
      }
    }
  }

  const grown = [];
  for (const [rule, lines] of growthByRule) {
    const baseFiles = baseByRule.get(rule) ?? new Map();
    const headFiles = headByRule.get(rule) ?? new Map();

    // Só a remoção de verdade abre espaço: o arquivo precisa ter sumido do git do HEAD e do disco.
    // Arquivo renomeado não libera nada; a contagem dele é validada como migração no laço acima.
    let freed = 0;
    for (const [file, count] of baseFiles) {
      if (headFiles.has(file)) continue;
      if (renameSources.has(file)) continue;
      if (headTracked.has(file) || existsSync(file)) continue;
      freed += count;
    }

    const added = lines.reduce((sum, line) => sum + (line.count - line.before), 0);
    const detail = lines.map((line) => `${line.file}: ${line.before} -> ${line.count}`);
    grown.push({
      rule,
      added,
      debt: added - freed,
      text: `contagem aumentou na regra ${rule}:\n      ${detail.join("\n      ")}`,
    });
  }

  return { messages, grown };
}

let head;
try {
  head = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};
} catch {
  console.error(`${FILE} não é um JSON válido na árvore atual.`);
  process.exit(2);
}

const headTracked = trackedFiles("HEAD");
const qa = resolve(QA_BASES, "da esteira");
const prod = resolve(PROD_BASES, "de produção");
const qaPoint = qa.at(-1);
const prodPoint = prod.at(-1);

// Num pedido para a `qa`, só a dívida em relação à `qa` (não paga por remoção) reprova.
if (qaPoint) {
  const { messages, grown } = compare(qaPoint.base, qaPoint.ref);
  for (const message of messages) problems.push(`${message} (base ${qaPoint.ref})`);
  for (const growth of grown) {
    if (growth.debt > 0) problems.push(`${growth.text}\n      (base ${qaPoint.ref})`);
  }
}

// Contra a `main` fica só o que sobe além do que a `qa` já leva, e só se nenhuma remoção paga:
// a dívida anterior da `qa` foi pautada pelo pedido de `qa` para `main`.
if (prodPoint) {
  const main = compare(prodPoint.base, prodPoint.ref);
  const carried = new Map(
    qaPoint ? compare(prodPoint.base, qaPoint.ref).grown.map((g) => [g.rule, g.added]) : [],
  );
  for (const message of main.messages) problems.push(`${message} (base ${prodPoint.ref})`);
  for (const growth of main.grown) {
    const detached = growth.added - (carried.get(growth.rule) ?? 0);
    if (detached > 0 && detached > growth.debt) {
      problems.push(`${growth.rule}: +${detached} sem remoção que pague (base ${prodPoint.ref})`);
    }
  }
} else if (!qaPoint) {
  const baseRef = process.argv[2];
  if (!baseRef) {
    console.error("Usage: node scripts/check-lint-suppressions.mjs [<base-ref>]");
    process.exit(2);
  }
  const base = readBase(baseRef);
  if (base === null) {
    console.error(`Base ref ${baseRef} não resolve para um commit.`);
    process.exit(2);
  }
  if (base !== false) {
    const { messages, grown } = compare(base, baseRef);
    for (const message of messages) problems.push(`${message} (base ${baseRef})`);
    for (const growth of grown) {
      if (growth.debt > 0) problems.push(`${growth.text}\n      (base ${baseRef})`);
    }
  }
}

// Uma base ilegível falha; só o pedido para a `qa` segue sem ela, contra a própria `qa`.
if (failures.length > 0 && !qaPoint) {
  console.error("A dívida não pôde ser conferida:\n");
  for (const failure of failures) console.error(`  ${failure}\n`);
  process.exit(2);
}

if (problems.length > 0) {
  console.error(
    `${FILE} ganhou dívida nova. Violação nova se corrige; não se esconde no baseline:\n`,
  );
  for (const problem of problems) console.error(`  ${problem}\n`);
  console.error(
    "Corrija as violações (views pertencem ao @rede-enois/design-system) e rode `npx eslint . --prune-suppressions`.",
  );
  process.exit(1);
}

console.log(`${FILE} did not grow.`);
