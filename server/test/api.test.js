const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "access-test";
process.env.JWT_REFRESH_SECRET = "refresh-test";
process.env.OPENWEATHER_API_KEY = "key-test";
process.env.DATABASE_URL = "postgresql://unused:unused@127.0.0.1:1/unused";

// Banco em memória no lugar dos repositórios
const users = [];
const cities = [];
const userRepository = require("../src/repositories/user.repository");
const cityRepository = require("../src/repositories/city.repository");
userRepository.findByEmail = async (email) => users.find((u) => u.email === email) ?? null;
userRepository.findById = async (id) => users.find((u) => u.id === id) ?? null;
userRepository.create = async (data) => {
  const user = { id: `u${users.length + 1}`, ...data };
  users.push(user);
  return user;
};
cityRepository.findAllByUser = async (userId) => cities.filter((c) => c.userId === userId);
cityRepository.create = async (data) => {
  const city = { id: `c${cities.length + 1}`, ...data };
  cities.push(city);
  return city;
};

// OpenWeather simulado: blocos de 3h a partir das 18h UTC, fuso -3h
const START = Date.UTC(2026, 11, 22, 18) / 1000;
let rainAtUtcHour = null;
const openWeather = http.createServer((req, res) => {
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
      hour === rainAtUtcHour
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
let api;

function listen(srv) {
  return new Promise((resolve) => {
    srv.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${srv.address().port}`));
  });
}

async function call(path, { method = "GET", body, userId } = {}) {
  const headers = {};
  if (body) headers["content-type"] = "application/json";
  if (userId) headers.authorization = `Bearer ${jwt.sign({ id: userId }, process.env.JWT_SECRET)}`;
  const res = await fetch(api + path, { method, headers, body: body && JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}

before(async () => {
  console.error = () => {}; // o errorHandler loga os erros esperados
  process.env.OPENWEATHER_BASE_URL = await listen(openWeather);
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
  rainAtUtcHour = null;
});

test("registro, login, /me e refresh", async () => {
  const credentials = { email: "tom@example.com", password: "secret1" };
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

  const refreshed = await call("/api/auth/refresh", {
    method: "POST",
    body: { refreshToken: login.body.refreshToken },
  });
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

  rainAtUtcHour = 21;
  const { body } = await call("/api/alerts?city=London");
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

// Por último: esgota o limite de login do IP
test("limite de 10 tentativas vale para login, não para /me", async () => {
  users.push({ id: "u1", name: "Tom", email: "tom@example.com" });
  for (let i = 0; i < 12; i++) {
    assert.equal((await call("/api/auth/me", { userId: "u1" })).status, 200);
  }

  let last;
  for (let i = 0; i < 11; i++) last = await call("/api/auth/login", { method: "POST" });
  assert.equal(last.status, 429);
});
