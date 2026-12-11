import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./check-lint-suppressions.mjs", import.meta.url));

function git(dir, args) {
  return execFileSync("git", args, {
    cwd: dir,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function makeRepo(t) {
  const dir = mkdtempSync(join(tmpdir(), "enois-lint-baseline-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  git(dir, ["init", "-q"]);
  git(dir, ["config", "user.email", "teste@example.invalid"]);
  git(dir, ["config", "user.name", "Teste"]);
  return dir;
}

function write(dir, file, content) {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), content);
}

function suppressions(entries) {
  return `${JSON.stringify(entries, null, 2)}\n`;
}

function commit(dir, message) {
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-q", "-m", message]);
  return git(dir, ["rev-parse", "HEAD"]).trim();
}

function check(dir, base) {
  return spawnSync(process.execPath, [script, base], {
    cwd: dir,
    encoding: "utf8",
  });
}

const CONTEUDO_ANTIGO = "export const legado = 1;\n".repeat(20);
const CONTEUDO_NOVO = "export const novidade = true;\n".repeat(20);

test("arquivo novo com supressão falha mesmo quando um arquivo apagado libera a mesma regra", (t) => {
  const dir = makeRepo(t);
  write(dir, "src/legado.ts", CONTEUDO_ANTIGO);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/legado.ts": { "regra-x": { count: 5 } } }),
  );
  const base = commit(dir, "base");

  rmSync(join(dir, "src/legado.ts"));
  write(dir, "src/novo.ts", CONTEUDO_NOVO);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/novo.ts": { "regra-x": { count: 1 } } }),
  );
  commit(dir, "cabeça");

  const result = check(dir, base);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /arquivo novo com supressão: src\/novo\.ts/);
  assert.doesNotMatch(result.stdout, /did not grow/);
});

test("regra nova em arquivo existente falha mesmo quando um arquivo apagado libera a regra", (t) => {
  const dir = makeRepo(t);
  write(dir, "src/a.ts", CONTEUDO_ANTIGO);
  write(dir, "src/legado.ts", CONTEUDO_NOVO);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({
      "src/a.ts": { "regra-x": { count: 2 } },
      "src/legado.ts": { "regra-y": { count: 3 } },
    }),
  );
  const base = commit(dir, "base");

  rmSync(join(dir, "src/legado.ts"));
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/a.ts": { "regra-x": { count: 2 }, "regra-y": { count: 1 } } }),
  );
  commit(dir, "cabeça");

  const result = check(dir, base);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /regra nova em arquivo existente: src\/a\.ts: regra-y/);
  assert.doesNotMatch(result.stdout, /did not grow/);
});

test("aumento de contagem em arquivo existente falha sem remoção que pague a regra", (t) => {
  const dir = makeRepo(t);
  write(dir, "src/a.ts", CONTEUDO_ANTIGO);
  write(dir, "eslint-suppressions.json", suppressions({ "src/a.ts": { "regra-x": { count: 2 } } }));
  const base = commit(dir, "base");

  write(dir, "eslint-suppressions.json", suppressions({ "src/a.ts": { "regra-x": { count: 3 } } }));
  commit(dir, "cabeça");

  const result = check(dir, base);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /contagem aumentou na regra regra-x/);
  assert.match(result.stderr, /src\/a\.ts: 2 -> 3/);
});

test("arquivo removido de verdade libera a contagem da mesma regra", (t) => {
  const dir = makeRepo(t);
  write(dir, "src/a.ts", CONTEUDO_ANTIGO);
  write(dir, "src/legado.ts", CONTEUDO_NOVO);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({
      "src/a.ts": { "regra-x": { count: 2 } },
      "src/legado.ts": { "regra-x": { count: 3 } },
    }),
  );
  const base = commit(dir, "base");

  rmSync(join(dir, "src/legado.ts"));
  write(dir, "eslint-suppressions.json", suppressions({ "src/a.ts": { "regra-x": { count: 4 } } }));
  commit(dir, "cabeça");

  const result = check(dir, base);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /did not grow/);
});

test("arquivo apagado que ainda existe no disco não libera a contagem", (t) => {
  const dir = makeRepo(t);
  write(dir, "src/a.ts", CONTEUDO_ANTIGO);
  write(dir, "src/legado.ts", CONTEUDO_NOVO);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({
      "src/a.ts": { "regra-x": { count: 2 } },
      "src/legado.ts": { "regra-x": { count: 3 } },
    }),
  );
  const base = commit(dir, "base");

  git(dir, ["rm", "-q", "src/legado.ts"]);
  write(dir, "eslint-suppressions.json", suppressions({ "src/a.ts": { "regra-x": { count: 4 } } }));
  commit(dir, "cabeça");
  write(dir, "src/legado.ts", CONTEUDO_NOVO);

  const result = check(dir, base);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /contagem aumentou na regra regra-x/);
});

test("arquivo apagado que ainda existe no git do HEAD não libera a contagem", (t) => {
  const dir = makeRepo(t);
  write(dir, "src/a.ts", CONTEUDO_ANTIGO);
  write(dir, "src/legado.ts", CONTEUDO_NOVO);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({
      "src/a.ts": { "regra-x": { count: 2 } },
      "src/legado.ts": { "regra-x": { count: 3 } },
    }),
  );
  const base = commit(dir, "base");

  rmSync(join(dir, "src/legado.ts"));
  write(dir, "eslint-suppressions.json", suppressions({ "src/a.ts": { "regra-x": { count: 4 } } }));

  const result = check(dir, base);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /contagem aumentou na regra regra-x/);
});

test("renomeação reconhecida pelo git migra as mesmas contagens", (t) => {
  const dir = makeRepo(t);
  write(dir, "src/antigo.ts", CONTEUDO_ANTIGO);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/antigo.ts": { "regra-x": { count: 3 } } }),
  );
  const base = commit(dir, "base");

  git(dir, ["mv", "src/antigo.ts", "src/novo.ts"]);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/novo.ts": { "regra-x": { count: 3 } } }),
  );
  commit(dir, "cabeça");

  const result = check(dir, base);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /did not grow/);
});

test("renomeação reconhecida pelo git não pode aumentar a contagem", (t) => {
  const dir = makeRepo(t);
  write(dir, "src/antigo.ts", CONTEUDO_ANTIGO);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/antigo.ts": { "regra-x": { count: 3 } } }),
  );
  const base = commit(dir, "base");

  git(dir, ["mv", "src/antigo.ts", "src/novo.ts"]);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/novo.ts": { "regra-x": { count: 4 } } }),
  );
  commit(dir, "cabeça");

  const result = check(dir, base);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /renomeação não comprovada: src\/antigo\.ts -> src\/novo\.ts/);
  assert.match(result.stderr, /regra-x: 3 -> 4/);
});

test("arquivo reescrito sem o git reconhecer renomeação falha como arquivo novo", (t) => {
  const dir = makeRepo(t);
  write(dir, "src/antigo.ts", CONTEUDO_ANTIGO);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/antigo.ts": { "regra-x": { count: 3 } } }),
  );
  const base = commit(dir, "base");

  rmSync(join(dir, "src/antigo.ts"));
  write(dir, "src/novo.ts", CONTEUDO_NOVO);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/novo.ts": { "regra-x": { count: 3 } } }),
  );
  commit(dir, "cabeça");

  const result = check(dir, base);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /arquivo novo com supressão: src\/novo\.ts/);
  assert.doesNotMatch(result.stdout, /did not grow/);
});

test("o pedido para a qa não pode subir dívida em relação à qa", (t) => {
  const dir = makeRepo(t);
  write(dir, "src/legado.ts", CONTEUDO_ANTIGO);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/legado.ts": { "regra-x": { count: 5 } } }),
  );
  const base = commit(dir, "base");
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/legado.ts": { "regra-x": { count: 6 } } }),
  );
  const qa = commit(dir, "qa");
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/legado.ts": { "regra-x": { count: 7 } } }),
  );
  commit(dir, "cabeça");
  git(dir, ["update-ref", "refs/remotes/origin/main", base]);
  git(dir, ["update-ref", "refs/remotes/origin/qa", qa]);

  const result = spawnSync(process.execPath, [script], { cwd: dir, encoding: "utf8" });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /contagem aumentou na regra regra-x/);
  assert.match(result.stderr, /origin\/qa/);
});

test("o pedido para a qa não sobe dívida em relação à qa; a dívida dela passa para o pedido de main", (t) => {
  const dir = makeRepo(t);
  write(dir, "src/legado.ts", CONTEUDO_ANTIGO);
  write(dir, "src/antigo.ts", CONTEUDO_NOVO);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({
      "src/legado.ts": { "regra-x": { count: 5 } },
      "src/antigo.ts": { "regra-x": { count: 2 } },
    }),
  );
  const base = commit(dir, "base");
  rmSync(join(dir, "src/antigo.ts"));
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/legado.ts": { "regra-x": { count: 7 } } }),
  );
  const qa = commit(dir, "qa");
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/legado.ts": { "regra-x": { count: 8 } } }),
  );
  commit(dir, "cabeça");
  git(dir, ["update-ref", "refs/remotes/origin/main", base]);
  git(dir, ["update-ref", "refs/remotes/origin/qa", qa]);

  const result = spawnSync(process.execPath, [script], { cwd: dir, encoding: "utf8" });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /contagem aumentou na regra regra-x[\s\S]*origin\/qa/);
});

test("a main não recebe a dívida que a qa sobe, só a que a main já tinha", (t) => {
  const dir = makeRepo(t);
  write(dir, "src/legado.ts", CONTEUDO_ANTIGO);
  write(dir, "src/antigo.ts", CONTEUDO_NOVO);
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({
      "src/legado.ts": { "regra-x": { count: 5 } },
      "src/antigo.ts": { "regra-x": { count: 2 } },
    }),
  );
  const base = commit(dir, "base");
  rmSync(join(dir, "src/antigo.ts"));
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/legado.ts": { "regra-x": { count: 7 } } }),
  );
  const qa = commit(dir, "qa");
  write(
    dir,
    "eslint-suppressions.json",
    suppressions({ "src/legado.ts": { "regra-x": { count: 8 } } }),
  );
  commit(dir, "cabeça");
  git(dir, ["update-ref", "refs/remotes/origin/main", base]);
  git(dir, ["update-ref", "refs/remotes/origin/qa", qa]);

  const result = spawnSync(process.execPath, [script], { cwd: dir, encoding: "utf8" });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /contagem aumentou na regra regra-x/);
  assert.match(result.stderr, /origin\/qa/);
});
