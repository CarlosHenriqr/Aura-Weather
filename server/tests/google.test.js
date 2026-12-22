const { describe, test, before, after, beforeEach, mock } = require("node:test");
const assert = require("node:assert/strict");
const { generateKeyPairSync } = require("node:crypto");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const { startApp, cookieOf, GOOGLE_CLIENT_ID } = require("./helpers/app");

const pem = {
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
};
const google = generateKeyPairSync("rsa", { modulusLength: 2048, ...pem });
const attacker = generateKeyPairSync("rsa", { modulusLength: 2048, ...pem });

// Só as chaves públicas do Google são simuladas: a validação do token é a real
const certs = mock.method(OAuth2Client.prototype, "getFederatedSignonCertsAsync", async () => ({
  certs: { k1: google.publicKey },
}));

const ana = { sub: "g-ana", email: "ana@example.com", email_verified: true, name: "Ana" };
const password = "senha-segura";

function credentialOf(claims = {}, { key = google.privateKey, ...options } = {}) {
  return jwt.sign({ ...ana, ...claims }, key, {
    algorithm: "RS256",
    keyid: "k1",
    audience: GOOGLE_CLIENT_ID,
    issuer: "https://accounts.google.com",
    expiresIn: "1h",
    ...options,
  });
}

let app;
before(async () => (app = await startApp()));
after(() => app.close());
beforeEach(() => app.reset());

const enter = (credential = credentialOf()) => app.post("/api/auth/google", { body: { credential } });
const register = () =>
  app.post("/api/auth/register", { body: { name: "Ana", email: ana.email, password } });
const login = (value) =>
  app.post("/api/auth/login", { body: { email: ana.email, password: value } });

describe("login com o Google", () => {
  test("cria a conta no primeiro acesso e reutiliza nos próximos", async () => {
    const first = await enter();
    assert.equal(first.status, 200);
    assert.deepEqual(Object.keys(first.body.user).sort(), ["createdAt", "email", "id", "name"]);
    assert.equal((await app.post("/api/auth/refresh", { cookie: cookieOf(first) })).status, 200);

    // O e-mail pode mudar no Google: quem identifica a conta é o sub
    const second = await enter(credentialOf({ email: "novo@example.com" }));
    assert.equal(second.body.user.id, first.body.user.id);
    assert.equal(await app.prisma.user.count(), 1);
  });

  test("acessos simultâneos criam uma conta só", async () => {
    const results = await Promise.all([1, 2, 3].map(() => enter()));
    assert.deepEqual(results.map((r) => r.status), [200, 200, 200]);
    assert.equal(await app.prisma.user.count(), 1);
  });

  test("limpa o nome e usa o e-mail quando ele falta", async () => {
    assert.equal((await enter(credentialOf({ name: "<b>Tom</b>" }))).body.user.name, "Tom");
    const unnamed = credentialOf({ sub: "g-bia", email: "Bia@example.com", name: undefined });
    assert.equal((await enter(unnamed)).body.user.name, "bia");
  });

  test("conta sem senha não entra por senha, nem com a do hash de comparação", async () => {
    await enter();
    for (const value of ["senha-inexistente", "qualquer-outra"]) {
      const res = await login(value);
      assert.deepEqual([res.status, res.body.error], [401, "E-mail ou senha incorretos."]);
    }
    assert.equal((await register()).status, 409);
  });

  test("vincula a conta existente, mas anula a senha e as sessões antigas", async () => {
    const old = await register();
    const res = await enter();
    assert.equal(res.body.user.id, old.body.user.id);
    assert.equal((await login(password)).status, 401);
    assert.equal((await app.post("/api/auth/refresh", { cookie: cookieOf(old) })).status, 401);
    assert.equal((await app.post("/api/auth/refresh", { cookie: cookieOf(res) })).status, 200);
  });

  test("não entrega a conta a outro usuário do Google com o mesmo e-mail", async () => {
    await enter();
    assert.equal((await enter(credentialOf({ sub: "g-outro" }))).status, 409);
  });

  test("recusa credenciais inválidas", async () => {
    for (const [name, credential] of Object.entries({
      lixo: "abc",
      "assinada por outra chave": credentialOf({}, { key: attacker.privateKey }),
      "emitida para outro app": credentialOf({}, { audience: "outro-app" }),
      "de outro emissor": credentialOf({}, { issuer: "https://evil.example" }),
      vencida: credentialOf({}, { expiresIn: "-1h" }),
      "com e-mail não confirmado": credentialOf({ email_verified: false }),
    })) {
      const res = await enter(credential);
      assert.equal(res.status, 401, name);
      assert.equal(res.headers.get("set-cookie"), null, name);
    }
    assert.equal(await app.prisma.user.count(), 0);
  });

  test("exige a credencial", async () => {
    assert.equal((await app.post("/api/auth/google")).status, 400);
  });

  test("Google fora do ar vira 502, e não credencial inválida", async () => {
    certs.mock.mockImplementationOnce(async () => {
      throw new Error("ETIMEDOUT");
    });
    assert.equal((await enter()).status, 502);
  });

  test("sem GOOGLE_CLIENT_ID, responde 503", async () => {
    const env = require("../src/config/env");
    env.GOOGLE_CLIENT_ID = "";
    try {
      assert.equal((await enter()).status, 503);
    } finally {
      env.GOOGLE_CLIENT_ID = GOOGLE_CLIENT_ID;
    }
  });

  test("tem limite de tentativas", async () => {
    for (let i = 0; i < 10; i++) await enter("abc");
    assert.equal((await enter()).status, 429);
  });
});
