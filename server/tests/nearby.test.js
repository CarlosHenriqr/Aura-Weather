const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { startApp } = require("./helpers/app");

let app;
before(async () => (app = await startApp()));
after(() => app.close());
beforeEach(() => app.reset());

const nearby = (query) => app.call(`/api/weather/nearby-city?${query}`);

test("devolve a cidade das coordenadas", async () => {
  const res = await nearby("lat=10.05&lon=20.05");
  assert.deepEqual([res.status, res.body], [200, { city: "Recife", country: "BR" }]);
});

test("posições a poucos metros usam o mesmo cache", async () => {
  await nearby("lat=10.101&lon=20.101");
  const { calls } = app.openWeather;
  assert.equal((await nearby("lat=10.102&lon=20.102")).status, 200);
  assert.equal(app.openWeather.calls, calls);
});

for (const [name, query] of [
  ["não há cidade perto, como no mar", "lat=-15&lon=-25"],
  ["a cidade não tem dados de clima", "lat=11&lon=20"],
  ["o nome leva a uma cidade homônima distante", "lat=50&lon=20"],
]) {
  test(`404 quando ${name}`, async () => {
    const res = await nearby(query);
    assert.equal(res.status, 404);
    assert.match(res.body.error, /Pesquise pelo nome/);
  });
}

test("falha da OpenWeather vira 502, e não cidade inexistente", async (t) => {
  t.mock.method(console, "error", () => {});
  assert.equal((await nearby("lat=12&lon=20")).status, 502);
});

for (const query of ["", "lat=10", "lat=&lon=", "lat=abc&lon=20", "lat=91&lon=20", "lat=10&lon=181", "lat=1&lat=2&lon=3"]) {
  test(`recusa coordenadas inválidas: "${query}"`, async () => {
    assert.equal((await nearby(query)).status, 400);
  });
}
