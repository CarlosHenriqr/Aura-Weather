const { describe, test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { startApp, cookieOf, JWT_SECRET, FRONTEND_ORIGIN } = require("./helpers/app");

const ana = { name: "Ana", email: "ana@example.com", password: "senha-segura" };
const DAY_MS = 24 * 60 * 60 * 1000;

let app;
before(async () => (app = await startApp()));
after(() => app.close());
beforeEach(() => app.reset());

const register = (body = ana, options) => app.post("/api/auth/register", { body, ...options });
const login = (body = ana, options) => app.post("/api/auth/login", { body, ...options });
const refresh = (cookie) => app.post("/api/auth/refresh", { cookie });
const logout = (cookie) => app.post("/api/auth/logout", { cookie });
const me = (token) => app.call("/api/auth/me", { token });
const sessionIdOf = (cookie) => cookie.replace("refreshToken=", "").split(".")[0];

function assertInvalidField(res, field) {
  assert.equal(res.status, 400);
  assert.ok(
    res.body.details.some((d) => d.field === field && d.message),
    `esperava erro em "${field}": ${JSON.stringify(res.body)}`
  );
}

describe("registro", () => {
  test("cria a conta e já deixa o usuário logado", async () => {
    const res = await register();
    assert.equal(res.status, 201);
    assert.equal(res.body.user.name, "Ana");
    assert.equal(res.body.user.email, ana.email);
    assert.equal((await me(res.body.accessToken)).body.user.id, res.body.user.id);
    assert.equal((await refresh(cookieOf(res))).status, 200);
  });

  test("guarda a senha só como hash bcrypt e nunca a devolve", async () => {
    const res = await register();
    assert.ok(!("password" in res.body.user));

    const { password } = await app.prisma.user.findUnique({ where: { email: ana.email } });
    assert.notEqual(password, ana.password);
    assert.equal(await bcrypt.compare(ana.password, password), true);
  });

  test("normaliza o e-mail e remove HTML do nome", async () => {
    const res = await register({ ...ana, name: " <b>Tom</b> & Jerry ", email: "  Ana@Example.COM " });
    assert.equal(res.body.user.email, "ana@example.com");
    assert.equal(res.body.user.name, "Tom & Jerry");
  });

  test("recusa e-mail já cadastrado, mesmo com outra caixa", async () => {
    await register();
    assert.equal((await register()).status, 409);
    assert.equal((await register({ ...ana, email: "ANA@example.com" })).status, 409);
    assert.equal(await app.prisma.user.count(), 1);
  });

  test("cadastros simultâneos com o mesmo e-mail criam uma conta só", async () => {
    const results = await Promise.all([1, 2, 3, 4].map(() => register()));
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409, 409]);
    assert.equal(await app.prisma.user.count(), 1);
  });

  test("ignora campos que o cliente não pode definir", async () => {
    const res = await register({ ...ana, id: "escolhido", createdAt: "2000-01-01T00:00:00Z" });
    assert.equal(res.status, 201);
    assert.notEqual(res.body.user.id, "escolhido");
    assert.ok(!res.body.user.createdAt.startsWith("2000"));
  });

  for (const [name, field, value] of [
    ["nome ausente", "name", undefined],
    ["nome curto", "name", "A"],
    ["nome só com HTML", "name", "<b></b>"],
    ["nome longo demais", "name", "a".repeat(101)],
    ["nome que não é texto", "name", { a: 1 }],
    ["e-mail ausente", "email", undefined],
    ["e-mail inválido", "email", "ana@"],
    ["senha ausente", "password", undefined],
    ["senha com 7 caracteres", "password", "a".repeat(7)],
    ["senha com mais de 72 bytes", "password", "ã".repeat(37)],
    ["senha que não é texto", "password", 12345678],
  ]) {
    test(`recusa ${name}`, async () => {
      assertInvalidField(await register({ ...ana, [field]: value }), field);
      assert.equal(await app.prisma.user.count(), 0);
    });
  }

  test("aceita senha nos limites de 8 caracteres e 72 bytes", async () => {
    assert.equal((await register({ ...ana, password: "a".repeat(8) })).status, 201);
    assert.equal(
      (await register({ ...ana, email: "b@example.com", password: "ã".repeat(36) })).status,
      201
    );
  });
});

describe("login", () => {
  test("entra com a senha certa, com o e-mail em qualquer caixa", async () => {
    await register();
    const res = await login({ email: " ANA@example.com", password: ana.password });
    assert.equal(res.status, 200);
    assert.ok(!("password" in res.body.user));
    assert.equal((await me(res.body.accessToken)).status, 200);
  });

  test("senha errada e e-mail inexistente dão a mesma resposta", async () => {
    await register();
    const wrongPassword = await login({ ...ana, password: "senha-errada" });
    const unknownEmail = await login({ ...ana, email: "ninguem@example.com" });
    assert.equal(wrongPassword.status, 401);
    assert.equal(wrongPassword.headers.get("set-cookie"), null);
    assert.deepEqual([unknownEmail.status, unknownEmail.body], [401, wrongPassword.body]);
  });

  test("o tempo de resposta não revela se o e-mail existe", async () => {
    await register();
    const median = async (email) => {
      const times = [];
      for (let i = 0; i < 5; i++) {
        const start = performance.now();
        await login({ email, password: "senha-errada" }, { ip: `10.1.${i}.${email.length}` });
        times.push(performance.now() - start);
      }
      return times.sort((a, b) => a - b)[2];
    };
    const existing = await median(ana.email);
    const unknown = await median("ninguem@example.com");
    // Sem o bcrypt no caminho do e-mail inexistente, a diferença é de ~20x
    assert.ok(unknown > existing / 3, `existente ${existing}ms, inexistente ${unknown}ms`);
  });

  for (const [name, body, field] of [
    ["sem e-mail", { password: "x" }, "email"],
    ["sem senha", { email: ana.email }, "password"],
    ["com senha vazia", { email: ana.email, password: "" }, "password"],
    ["com objeto no lugar do e-mail", { email: { contains: "@" }, password: "x" }, "email"],
    ["sem corpo", undefined, "email"],
  ]) {
    test(`recusa requisição ${name}`, async () => {
      assertInvalidField(await app.post("/api/auth/login", { body }), field);
    });
  }

  test("JSON malformado é recusado sem ecoar o conteúdo", async () => {
    const res = await app.post("/api/auth/login", { rawBody: '{"password":"minha-senha' });
    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "JSON inválido." });
  });

  test("limpa as sessões vencidas do usuário", async () => {
    const old = sessionIdOf(cookieOf(await register()));
    await app.prisma.session.update({ where: { id: old }, data: { expiresAt: new Date(0) } });

    const current = sessionIdOf(cookieOf(await login()));
    const sessions = await app.prisma.session.findMany();
    assert.deepEqual(sessions.map((s) => s.id), [current]);
  });
});

describe("access token", () => {
  test("vale 15 minutos", async () => {
    const { iat, exp } = jwt.decode((await register()).body.accessToken);
    assert.equal(exp - iat, 15 * 60);
  });

  test("é exigido em todas as rotas protegidas", async () => {
    for (const [method, url] of [
      ["GET", "/api/auth/me"],
      ["GET", "/api/cities"],
      ["POST", "/api/cities"],
      ["GET", "/api/cities/weather-all"],
      ["DELETE", "/api/cities/qualquer"],
    ]) {
      assert.equal((await app.call(url, { method })).status, 401, `${method} ${url}`);
    }
  });

  test("tokens inválidos são recusados", async () => {
    const { body, ...res } = await register();
    const id = body.user.id;
    const [header, , signature] = body.accessToken.split(".");
    const otherPayload = Buffer.from(JSON.stringify({ id: "outro" })).toString("base64url");

    for (const [name, token] of Object.entries({
      lixo: "abc",
      "assinado com outro segredo": jwt.sign({ id }, "outro-segredo"),
      "conteúdo adulterado": [header, otherPayload, signature].join("."),
      "sem assinatura (alg none)": jwt.sign({ id }, null, { algorithm: "none" }),
      "outro algoritmo": jwt.sign({ id }, JWT_SECRET, { algorithm: "HS512" }),
      "refresh token": cookieOf(res).replace("refreshToken=", ""),
    })) {
      const attempt = await me(token);
      assert.deepEqual([attempt.status, attempt.body.error], [401, "Token inválido."], name);
    }
  });

  test("token vencido tem mensagem própria, para o frontend renovar", async () => {
    const { body } = await register();
    const res = await me(jwt.sign({ id: body.user.id }, JWT_SECRET, { expiresIn: -1 }));
    assert.deepEqual([res.status, res.body.error], [401, "Token expirado."]);
  });

  test("só é aceito no formato Bearer", async () => {
    const { accessToken } = (await register()).body;
    for (const authorization of [accessToken, `Basic ${accessToken}`, `Bearer ${accessToken} x`]) {
      const res = await app.call("/api/auth/me", { headers: { authorization } });
      assert.equal(res.status, 401, authorization.slice(0, 12));
    }
  });

  test("/me de conta apagada retorna 404", async () => {
    const { accessToken } = (await register()).body;
    await app.prisma.user.deleteMany();
    assert.equal((await me(accessToken)).status, 404);
  });
});

describe("refresh token", () => {
  test("vai só em cookie HttpOnly, nunca no corpo", async () => {
    const registered = await register();
    const renewed = await refresh(cookieOf(registered));

    for (const res of [registered, await login(), renewed]) {
      assert.ok(!JSON.stringify(res.body).includes("refreshToken"));
      const cookie = res.headers.get("set-cookie");
      for (const flag of [/; HttpOnly/, /; SameSite=Strict/, /; Path=\/api\/auth/, /Max-Age=604800/]) {
        assert.match(cookie, flag);
      }
      assert.equal(res.headers.get("cache-control"), "no-store");
    }
  });

  test("fica no banco só como hash bcrypt", async () => {
    const secret = cookieOf(await register()).split(".")[1];
    const [session] = await app.prisma.session.findMany();
    assert.ok(!JSON.stringify(session).includes(secret));
    assert.equal(await bcrypt.compare(secret, session.tokenHash), true);
  });

  test("renova o access token e troca o cookie a cada uso", async () => {
    let cookie = cookieOf(await register());
    for (let i = 0; i < 3; i++) {
      const res = await refresh(cookie);
      assert.equal(res.status, 200);
      assert.equal((await me(res.body.accessToken)).status, 200);
      assert.notEqual(cookieOf(res), cookie);
      cookie = cookieOf(res);
    }
    assert.equal(await app.prisma.session.count(), 1);
  });

  test("renovar estende a sessão por mais 7 dias", async () => {
    const cookie = cookieOf(await register());
    await app.prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() + DAY_MS) } });
    await refresh(cookie);

    const { expiresAt } = await app.prisma.session.findFirst();
    assert.ok(expiresAt - Date.now() > 6.9 * DAY_MS);
  });

  test("sessão vencida não renova", async () => {
    const cookie = cookieOf(await register());
    await app.prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    assert.equal((await refresh(cookie)).status, 401);
  });

  test("token antigo logo após a troca é recusado, mas mantém a sessão", async () => {
    const first = cookieOf(await register());
    const second = cookieOf(await refresh(first));

    const reused = await refresh(first);
    assert.equal(reused.status, 401);
    // Não pode apagar o cookie novo que a outra aba acabou de receber
    assert.equal(reused.headers.get("set-cookie"), null);
    assert.equal((await refresh(second)).status, 200);
  });

  test("token antigo reaparecendo depois encerra a sessão", async () => {
    const stolen = cookieOf(await register());
    const current = cookieOf(await refresh(stolen));
    await app.prisma.session.updateMany({ data: { rotatedAt: new Date(Date.now() - 60_000) } });

    assert.equal((await refresh(stolen)).status, 401);
    assert.equal((await refresh(current)).status, 401);
    assert.equal(await app.prisma.session.count(), 0);
  });

  test("de várias renovações simultâneas com o mesmo token só uma vence", async () => {
    const cookie = cookieOf(await register());
    const results = await Promise.all([1, 2, 3].map(() => refresh(cookie)));
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 401, 401]);

    const winner = results.find((r) => r.status === 200);
    assert.equal((await refresh(cookieOf(winner))).status, 200);
  });

  test("cookie ausente, adulterado ou de outra sessão é recusado", async () => {
    const mine = cookieOf(await register());
    const other = cookieOf(await register({ ...ana, email: "bia@example.com" }));
    const otherSecret = other.split(".")[1];

    for (const cookie of [
      undefined,
      "refreshToken=",
      "refreshToken=lixo",
      "refreshToken=j:{}",
      `refreshToken=${sessionIdOf(mine)}`,
      `refreshToken=${sessionIdOf(mine)}.${otherSecret}`,
      `refreshToken=00000000-0000-0000-0000-000000000000.${otherSecret}`,
    ]) {
      assert.equal((await refresh(cookie)).status, 401, String(cookie));
    }
  });

  test("apagar a conta encerra as sessões", async () => {
    const cookie = cookieOf(await register());
    await app.prisma.user.deleteMany();
    assert.equal(await app.prisma.session.count(), 0);
    assert.equal((await refresh(cookie)).status, 401);
  });
});

describe("logout", () => {
  test("encerra a sessão e apaga o cookie", async () => {
    const cookie = cookieOf(await register());
    const res = await logout(cookie);
    assert.equal(res.status, 204);

    const cleared = res.headers.get("set-cookie");
    assert.match(cleared, /^refreshToken=;/);
    assert.match(cleared, /Path=\/api\/auth/);
    assert.match(cleared, /Expires=Thu, 01 Jan 1970/);
    assert.equal((await refresh(cookie)).status, 401);
  });

  test("não desconecta os outros aparelhos", async () => {
    const phone = cookieOf(await register());
    const laptop = cookieOf(await login());
    await logout(phone);
    assert.equal((await refresh(phone)).status, 401);
    assert.equal((await refresh(laptop)).status, 200);
  });

  test("funciona sem sessão e pode ser repetido", async () => {
    const cookie = cookieOf(await register());
    assert.equal((await logout(undefined)).status, 204);
    assert.equal((await logout(cookie)).status, 204);
    assert.equal((await logout(cookie)).status, 204);
  });

  test("conhecer só o id da sessão não permite encerrá-la", async () => {
    const cookie = cookieOf(await register());
    await logout(`refreshToken=${sessionIdOf(cookie)}.segredo-errado`);
    assert.equal((await refresh(cookie)).status, 200);
  });
});

describe("limite de tentativas", () => {
  test("bloqueia a 11ª tentativa de login ou registro do mesmo IP", async () => {
    await register();
    for (let i = 0; i < 9; i++) {
      assert.equal((await login({ ...ana, password: "senha-errada" })).status, 401);
    }
    assert.equal((await login()).status, 429);
    assert.equal((await register({ ...ana, email: "bia@example.com" })).status, 429);
    assert.equal((await login(ana, { ip: "10.9.9.9" })).status, 200);
  });

  test("não atinge /me nem /refresh", async () => {
    const res = await register();
    let cookie = cookieOf(res);
    for (let i = 0; i < 12; i++) {
      assert.equal((await me(res.body.accessToken)).status, 200);
      const renewed = await refresh(cookie);
      assert.equal(renewed.status, 200);
      cookie = cookieOf(renewed);
    }
  });
});

test("falha interna no login vira 500 genérico, sem vazar detalhes", async (t) => {
  const userRepository = require("../src/repositories/user.repository");
  t.mock.method(userRepository, "findByEmail", async () => {
    throw new Error("conexão recusada em db.interno:5432");
  });
  const log = t.mock.method(console, "error", () => {});

  const res = await login();
  assert.equal(res.status, 500);
  assert.deepEqual(res.body, { error: "Erro interno no servidor." });
  assert.equal(log.mock.callCount(), 1);
});

describe("CORS", () => {
  test("só o frontend configurado pode usar a API com cookies", async () => {
    const preflight = (origin) =>
      app.call("/api/auth/login", {
        method: "OPTIONS",
        headers: { origin, "access-control-request-method": "POST" },
      });

    const allowed = (await preflight(FRONTEND_ORIGIN)).headers;
    assert.equal(allowed.get("access-control-allow-origin"), FRONTEND_ORIGIN);
    assert.equal(allowed.get("access-control-allow-credentials"), "true");

    const denied = (await preflight("https://evil.example")).headers;
    assert.notEqual(denied.get("access-control-allow-origin"), "https://evil.example");
    assert.notEqual(denied.get("access-control-allow-origin"), "*");
  });
});
