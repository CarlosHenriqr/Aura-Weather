const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { startApp } = require("./helpers/app");

let app;
let token;
let userId;

async function createUser(email) {
  const { body } = await app.post("/api/auth/register", {
    body: { name: "Ana", email, password: "senha-segura" },
  });
  return { token: body.accessToken, userId: body.user.id };
}

before(async () => {
  app = await startApp();
  console.error = () => {}; // o serviço de clima loga as falhas simuladas
});
after(() => app.close());
beforeEach(async () => {
  await app.reset();
  ({ token, userId } = await createUser("ana@example.com"));
});

const saveCity = (body, as = token) => app.post("/api/cities", { token: as, body });
const london = { cityName: "London", country: "GB" };

test("previsão usa máxima e mínima do dia inteiro no fuso da cidade", async () => {
  const { body } = await app.call("/api/weather/forecast?city=London");
  assert.equal(body.length, 5);
  // Começa às 15h locais, então hoje ainda aparece
  assert.equal(body[0].date, "2026-12-22");
  // Dia local 23/12 = 03h UTC de 23 até 00h UTC de 24
  assert.deepEqual([body[1].date, body[1].tempMax, body[1].tempMin], ["2026-12-23", 31, 10]);
});

test("dados por hora cobrem as próximas 24h", async () => {
  const { body } = await app.call("/api/weather/hourly?city=London");
  assert.equal(body.length, 8);
  assert.equal(body[0].time, "2026-12-22 18:00:00");
  assert.equal(body[0].localTime, "15:00");
});

test("detalhes informam o fuso da cidade", async () => {
  const { body } = await app.call("/api/weather/details?city=London");
  assert.equal(body.timezone, -3 * 3600);
});

test("alerta de chuva considera qualquer horário do dia", async () => {
  assert.equal((await app.call("/api/alerts?city=London")).body.hasAlerts, false);
  const { body } = await app.call("/api/alerts?city=Chuvosa");
  assert.deepEqual(body.alerts.map((a) => a.type), ["rain"]);
});

test("alerta de abafamento só aparece com umidade alta e calor", async () => {
  const types = async (city) =>
    (await app.call(`/api/alerts?city=${city}`)).body.alerts.map((a) => a.type);
  assert.deepEqual(await types("Abafada"), ["humidity"]);
  assert.deepEqual(await types("FriaUmida"), []);
});

test("chave inválida da OpenWeather não parece sessão expirada", async () => {
  assert.equal((await app.call("/api/weather/current?city=ChaveInvalida")).status, 502);
  assert.equal((await app.call("/api/weather/current?city=Inexistente")).status, 404);
});

test("parâmetro city ausente, repetido ou longo demais é recusado", async () => {
  for (const query of ["", "?city=", "?city=a&city=b", `?city=${"z".repeat(101)}`]) {
    assert.equal((await app.call(`/api/weather/current${query}`)).status, 400, query);
  }
});

test("buscas iguais usam o cache, e falhas não ficam guardadas", async () => {
  let start = app.openWeather.calls;
  await Promise.all([1, 2, 3].map(() => app.call("/api/weather/current?city=Natal")));
  await app.call("/api/weather/details?city=natal");
  assert.equal(app.openWeather.calls - start, 1);

  start = app.openWeather.calls;
  await app.call("/api/weather/current?city=Inexistente");
  await app.call("/api/weather/current?city=Inexistente");
  assert.equal(app.openWeather.calls - start, 2);
});

test("cidade salva respeita o país", async () => {
  assert.equal((await saveCity({ cityName: "London", country: "ca" })).status, 201);
  const { body } = await app.call("/api/cities/weather-all", { token });
  assert.equal(body.cities[0].country, "CA");
});

test("cidades de mesmo nome em países diferentes podem ser salvas juntas", async () => {
  assert.equal((await saveCity(london)).status, 201);
  assert.equal((await saveCity({ cityName: "London", country: "CA" })).status, 201);
  const { body } = await app.call("/api/cities/weather-all", { token });
  assert.deepEqual(body.cities.map((c) => c.country).sort(), ["CA", "GB"]);
});

test("cidade repetida, inexistente ou com país inválido não é salva", async () => {
  assert.equal((await saveCity(london)).status, 201);
  assert.equal((await saveCity(london)).status, 409);
  assert.equal((await saveCity({ cityName: "Inexistente", country: "BR" })).status, 404);
  assert.equal((await saveCity({ cityName: "London", country: "Canada" })).status, 400);
  assert.equal((await app.call("/api/cities", { token })).body.cities.length, 1);
});

test("uma cidade com falha não derruba o weather-all", async () => {
  await app.prisma.savedCity.create({ data: { ...london, userId } });
  await app.prisma.savedCity.create({ data: { cityName: "Inexistente", country: "BR", userId } });

  const { status, body } = await app.call("/api/cities/weather-all", { token });
  assert.equal(status, 200);
  assert.equal(body.cities[0].temperature, 20);
  assert.equal(body.cities[1].error, "Cidade não encontrada.");
});

test("cada usuário só vê e apaga as próprias cidades", async () => {
  const other = await createUser("bia@example.com");
  const { id } = (await saveCity(london)).body.city;
  const remove = (as) => app.call(`/api/cities/${id}`, { method: "DELETE", token: as });

  assert.deepEqual((await app.call("/api/cities", { token: other.token })).body.cities, []);
  assert.equal((await remove(other.token)).status, 404);
  assert.equal(await app.prisma.savedCity.count(), 1);
  assert.equal((await remove(token)).status, 204);
  assert.equal(await app.prisma.savedCity.count(), 0);
});

test("limite de 20 cidades por usuário", async () => {
  const other = await createUser("bia@example.com");
  await app.prisma.savedCity.createMany({
    data: Array.from({ length: 20 }, (_, i) => ({ cityName: `C${i}`, country: "BR", userId })),
  });
  assert.equal((await saveCity(london)).status, 422);
  assert.equal((await saveCity(london, other.token)).status, 201);
});

test("rota inexistente responde em JSON", async () => {
  const { status, body } = await app.call("/api/nada");
  assert.deepEqual([status, body.error], [404, "Rota não encontrada."]);
});
