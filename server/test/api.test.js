const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "a".repeat(32);
process.env.CORS_ORIGIN = "http://frontend.test";
process.env.TRUST_PROXY = "1";
process.env.OPENWEATHER_API_KEY = "key-test";
process.env.DATABASE_URL = "postgresql://unused:unused@127.0.0.1:1/unused";

// Banco em memória no lugar dos repositórios
const users = [];
const cities = [];
const sessions = [];
function duplicate() {
  return Object.assign(new Error("Unique constraint"), { code: "P2002" });
}

function stubRepositories() {
  const userRepository = require("../src/repositories/user.repository");
  const cityRepository = require("../src/repositories/city.repository");
  userRepository.findByEmail = async (email) => users.find((u) => u.email === email) ?? null;
  userRepository.findById = async (id) => users.find((u) => u.id === id) ?? null;
  userRepository.create = async (data) => {
    if (users.some((u) => u.email === data.email)) throw duplicate();
    const user = { id: `u${users.length + 1}`, ...data };
    users.push(user);
    const { password: _, ...safe } = user;
    return safe;
  };
  const sessionRepository = require("../src/repositories/session.repository");
  sessionRepository.findById = async (id) => {
    const session = sessions.find((s) => s.id === id);
    return session ? { ...session } : null;
  };
  sessionRepository.create = async (data) => sessions.push({ rotatedAt: new Date(), ...data });
  sessionRepository.rotate = async (id, currentHash, data) => {
    const session = sessions.find((s) => s.id === id && s.tokenHash === currentHash);
    if (session) Object.assign(session, data, { rotatedAt: new Date() });
    return Boolean(session);
  };
  sessionRepository.remove = async (id) => {
    const index = sessions.findIndex((s) => s.id === id);
    if (index >= 0) sessions.splice(index, 1);
  };
  sessionRepository.removeExpiredByUser = async () => {};
  cityRepository.findAllByUser = async (userId) => cities.filter((c) => c.userId === userId);
  cityRepository.countByUser = async (userId) => cities.filter((c) => c.userId === userId).length;
  cityRepository.create = async (data) => {
    const city = { id: `c${cities.length + 1}`, ...data };
    cities.push(city);
    return city;
  };
  cityRepository.removeFromUser = async (id, userId) => {
    const index = cities.findIndex((c) => c.id === id && c.userId === userId);
    if (index >= 0) cities.splice(index, 1);
    return index >= 0;
  };
}

// OpenWeather simulado: blocos de 3h a partir das 18h UTC, fuso -3h
const START = Date.UTC(2026, 11, 22, 18) / 1000;
let openWeatherCalls = 0;
const openWeather = http.createServer((req, res) => {
  openWeatherCalls++;
  const url = new URL(req.url, "http://x");
  const [name, country = "GB"] = url.searchParams.get("q").split(",");
  const send = (status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };

  if (name === "Inexistente") return send(404, {});
  if (name === "ChaveInvalida") return send(401, {});

  if (url.pathname === "/weather") {
    return send(200, {
      name,
      sys: { country },
      main: { temp: 20, feels_like: 20, humidity: 50 },
      weather: [{ id: 800, description: "céu limpo", icon: "01d" }],
      wind: { speed: 1, deg: 2 },
    });
  }

  const list = Array.from({ length: 40 }, (_, i) => {
    const dt = START + i * 3 * 3600;
    const hour = new Date(dt * 1000).getUTCHours();
    const weather =
      name === "Chuvosa" && hour === 21
        ? { id: 300, description: "garoa", icon: "09d" }
        : { id: 800, description: "céu limpo", icon: "01d" };
    return {
      dt,
      main: { temp_max: 10 + hour, temp_min: 10 + hour, humidity: 50 },
      weather: [weather],
    };
  });
  return send(200, { city: { timezone: -3 * 3600 }, list });
});

let server;
let clientIp = 0; // um IP por teste, para um não gastar o limite de login do outro
let api;

function listen(srv) {
  return new Promise((resolve) => {
    srv.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${srv.address().port}`));
  });
}

async function call(path, { method = "GET", body, userId, cookie } = {}) {
  const headers = { "x-forwarded-for": `10.0.0.${clientIp}` };
  if (body) headers["content-type"] = "application/json";
  if (userId) headers.authorization = `Bearer ${jwt.sign({ id: userId }, process.env.JWT_SECRET)}`;
  if (cookie) headers.cookie = cookie;
  const res = await fetch(api + path, { method, headers, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text && JSON.parse(text) };
}

// "refreshToken=<valor>" do Set-Cookie, pronto para reenviar
function cookieOf(response) {
  return response.headers.get("set-cookie").split(";")[0];
}

const newUser = { name: "Ana", email: "ana@example.com", password: "senha-segura" };
const signUp = () => call("/api/auth/register", { method: "POST", body: newUser });
const refresh = (cookie) => call("/api/auth/refresh", { method: "POST", cookie });

before(async () => {
  console.error = () => {}; // o errorHandler loga os erros esperados
  process.env.OPENWEATHER_BASE_URL = await listen(openWeather);
  stubRepositories();
  server = http.createServer(require("../src/app"));
  api = await listen(server);
});

after(() => {
  server.close();
  openWeather.close();
});

beforeEach(() => {
  users.length = 0;
  cities.length = 0;
  sessions.length = 0;
  clientIp++;
});

test("registro, login, /me e refresh", async () => {
  const credentials = { email: "tom@example.com", password: "senha-segura" };
  const registered = await call("/api/auth/register", {
    method: "POST",
    body: { name: "<b>Tom</b> & Jerry", ...credentials },
  });
  assert.equal(registered.status, 201);
  assert.equal(registered.body.user.name, "Tom & Jerry");
  assert.equal(registered.body.user.password, undefined);

  const login = await call("/api/auth/login", { method: "POST", body: credentials });
  assert.equal(login.status, 200);

  const wrong = await call("/api/auth/login", {
    method: "POST",
    body: { ...credentials, password: "errada" },
  });
  assert.equal(wrong.status, 401);

  const me = await call("/api/auth/me", { userId: registered.body.user.id });
  assert.equal(me.body.user.email, credentials.email);

  const refreshed = await call("/api/auth/refresh", { method: "POST", cookie: cookieOf(login) });
  assert.ok(refreshed.body.accessToken);
});

test("requisição sem corpo é erro do cliente, não 500", async () => {
  assert.equal((await call("/api/auth/login", { method: "POST" })).status, 400);
  assert.equal((await call("/api/auth/refresh", { method: "POST" })).status, 401);
});

test("previsão usa máxima e mínima do dia inteiro no fuso da cidade", async () => {
  const { body } = await call("/api/weather/forecast?city=London");
  assert.equal(body.length, 5);
  // Começa às 15h locais, então hoje ainda aparece
  assert.equal(body[0].date, "2026-12-22");
  // Dia local 23/12 = 03h UTC de 23 até 00h UTC de 24
  assert.deepEqual(
    [body[1].date, body[1].tempMax, body[1].tempMin],
    ["2026-12-23", 31, 10]
  );
});

test("alerta de chuva considera qualquer horário do dia", async () => {
  assert.equal((await call("/api/alerts?city=London")).body.hasAlerts, false);

  const { body } = await call("/api/alerts?city=Chuvosa");
  assert.deepEqual(body.alerts.map((a) => a.type), ["rain"]);
});

test("chave inválida da OpenWeather não parece sessão expirada", async () => {
  assert.equal((await call("/api/weather/current?city=ChaveInvalida")).status, 502);
  assert.equal((await call("/api/weather/current?city=Inexistente")).status, 404);
});

test("cidade salva respeita o país", async () => {
  const added = await call("/api/cities", {
    method: "POST",
    userId: "u1",
    body: { cityName: "London", country: "ca" },
  });
  assert.equal(added.status, 201);

  const { body } = await call("/api/cities/weather-all", { userId: "u1" });
  assert.equal(body.cities[0].country, "CA");

  const invalid = await call("/api/cities", {
    method: "POST",
    userId: "u1",
    body: { cityName: "London", country: "Canada" },
  });
  assert.equal(invalid.status, 400);
});

test("uma cidade com falha não derruba o weather-all", async () => {
  cities.push(
    { id: "c1", cityName: "London", country: "GB", userId: "u1" },
    { id: "c2", cityName: "Inexistente", country: "BR", userId: "u1" }
  );
  const { status, body } = await call("/api/cities/weather-all", { userId: "u1" });
  assert.equal(status, 200);
  assert.equal(body.cities[0].temperature, 20);
  assert.equal(body.cities[1].error, "Cidade não encontrada.");
});

test("cadastro normaliza e valida os dados", async () => {
  const register = (body) =>
    call("/api/auth/register", {
      method: "POST",
      body: { name: "Ana", email: "ana@example.com", password: "senha-segura", ...body },
    });

  assert.equal((await register({})).status, 201);
  assert.equal((await register({ email: " Ana@Example.com" })).status, 409);
  assert.equal((await register({ name: { a: 1 } })).status, 400);
  assert.equal((await register({ password: "x".repeat(73) })).status, 400);
});

test("refresh token vai só em cookie HttpOnly e é guardado como hash bcrypt", async () => {
  const res = await signUp();
  assert.deepEqual(Object.keys(res.body).sort(), ["accessToken", "user"]);

  const setCookie = res.headers.get("set-cookie");
  for (const flag of [/HttpOnly/, /SameSite=Strict/, /Path=\/api\/auth/]) assert.match(setCookie, flag);

  const secret = cookieOf(res).split(".")[1];
  assert.match(sessions[0].tokenHash, /^\$2[aby]\$10\$/);
  assert.ok(!JSON.stringify(sessions).includes(secret));
});

test("refresh troca o token, e reusar o antigo encerra a sessão", async () => {
  const first = cookieOf(await signUp());
  const renewed = await refresh(first);
  assert.equal(renewed.status, 200);
  assert.equal(renewed.body.refreshToken, undefined);
  const second = cookieOf(renewed);
  assert.notEqual(second, first);

  // Logo após a troca pode ser outra aba: recusa, mas mantém a sessão
  assert.equal((await refresh(first)).status, 401);
  assert.equal(sessions.length, 1);

  // Depois disso é tratado como roubo: nem o token novo vale mais
  sessions[0].rotatedAt = new Date(Date.now() - 60_000);
  assert.equal((await refresh(first)).status, 401);
  assert.equal((await refresh(second)).status, 401);
});

test("de duas renovações simultâneas só uma vence", async () => {
  const cookie = cookieOf(await signUp());
  const results = await Promise.all([refresh(cookie), refresh(cookie)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 401]);
  assert.equal(sessions.length, 1);
});

test("sessão expirada não renova", async () => {
  const cookie = cookieOf(await signUp());
  sessions[0].expiresAt = new Date(Date.now() - 1);
  assert.equal((await refresh(cookie)).status, 401);
});

test("logout encerra a sessão e limpa o cookie", async () => {
  const cookie = cookieOf(await signUp());
  const res = await call("/api/auth/logout", { method: "POST", cookie });
  assert.equal(res.status, 204);
  assert.match(res.headers.get("set-cookie"), /refreshToken=;.*Expires=Thu, 01 Jan 1970/);
  assert.equal((await refresh(cookie)).status, 401);
  assert.equal((await call("/api/auth/logout", { method: "POST" })).status, 204);
});

test("parâmetro city repetido ou longo demais é recusado", async () => {
  assert.equal((await call("/api/weather/current?city=a&city=b")).status, 400);
  assert.equal((await call(`/api/weather/current?city=${"z".repeat(101)}`)).status, 400);
});

test("buscas iguais usam o cache, e falhas não ficam guardadas", async () => {
  let before = openWeatherCalls;
  await Promise.all([1, 2, 3].map(() => call("/api/weather/current?city=Natal")));
  await call("/api/weather/details?city=natal");
  assert.equal(openWeatherCalls - before, 1);

  before = openWeatherCalls;
  await call("/api/weather/current?city=Inexistente");
  await call("/api/weather/current?city=Inexistente");
  assert.equal(openWeatherCalls - before, 2);
});

test("cidade de outro usuário não pode ser apagada", async () => {
  cities.push({ id: "c1", cityName: "London", country: "GB", userId: "dono" });
  assert.equal((await call("/api/cities/c1", { method: "DELETE", userId: "u1" })).status, 404);
  assert.equal(cities.length, 1);
  assert.equal((await call("/api/cities/c1", { method: "DELETE", userId: "dono" })).status, 204);
});

test("limite de 20 cidades por usuário", async () => {
  for (let i = 0; i < 20; i++) cities.push({ id: `c${i}`, userId: "u1" });
  const body = { cityName: "London", country: "GB" };
  assert.equal((await call("/api/cities", { method: "POST", userId: "u1", body })).status, 422);
  assert.equal((await call("/api/cities", { method: "POST", userId: "u2", body })).status, 201);
});

test("rota inexistente responde JSON e CORS só libera o frontend", async () => {
  const { status, body, headers } = await call("/api/nada");
  assert.equal(status, 404);
  assert.equal(body.error, "Rota não encontrada.");
  assert.notEqual(headers.get("access-control-allow-origin"), "*");
});

test("a API não sobe com segredo ausente ou de exemplo", () => {
  const boot = (vars) =>
    spawnSync(process.execPath, ["-e", 'require("./src/config/env")'], {
      cwd: path.join(__dirname, ".."),
      env: { ...process.env, ...vars },
    }).status;

  assert.equal(boot({}), 0);
  assert.notEqual(boot({ JWT_SECRET: "" }), 0);
  assert.notEqual(boot({ JWT_SECRET: "coloque-uma-chave-secreta-longa-aqui-123456" }), 0);
});

test("limite de 10 tentativas vale para login, não para /me", async () => {
  users.push({ id: "u1", name: "Tom", email: "tom@example.com" });
  for (let i = 0; i < 12; i++) {
    assert.equal((await call("/api/auth/me", { userId: "u1" })).status, 200);
  }

  let last;
  for (let i = 0; i < 11; i++) last = await call("/api/auth/login", { method: "POST" });
  assert.equal(last.status, 429);
});
