const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const validEnv = {
  DATABASE_URL: "postgresql://localhost/teste",
  JWT_SECRET: "x".repeat(32),
  OPENWEATHER_API_KEY: "chave",
};

function boot(overrides) {
  const { status, stderr } = spawnSync(process.execPath, ["-e", 'require("./src/config/env")'], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, ...validEnv, ...overrides },
    encoding: "utf8",
  });
  return { started: status === 0, stderr };
}

test("sobe com as variáveis obrigatórias", () => {
  assert.equal(boot({}).started, true);
});

for (const [name, overrides] of Object.entries({
  "JWT_SECRET vazio": { JWT_SECRET: "" },
  "JWT_SECRET curto": { JWT_SECRET: "x".repeat(31) },
  "JWT_SECRET de exemplo": { JWT_SECRET: "coloque-uma-chave-secreta-longa-aqui-123456" },
  "DATABASE_URL vazia": { DATABASE_URL: "" },
  "OPENWEATHER_API_KEY vazia": { OPENWEATHER_API_KEY: "" },
})) {
  test(`não sobe com ${name}, e o erro aponta a variável`, () => {
    const { started, stderr } = boot(overrides);
    assert.equal(started, false);
    assert.match(stderr, new RegExp(`- ${Object.keys(overrides)[0]} `));
  });
}
