const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { startApp } = require("./helpers/app");

let app;
before(async () => {
  app = await startApp();
  console.error = () => {}; // o serviço registra as falhas simuladas
});
after(() => app.close());
beforeEach(() => app.reset());

const photoOf = async (city) => (await app.call(`/api/photos?city=${city}`)).body.photo;

test("escolhe a foto tirada na cidade, com o crédito exigido pelo Unsplash", async () => {
  assert.deepEqual(await photoOf("Perto"), {
    id: "certa",
    url: "https://images.unsplash.com/certa?ixid=1",
    link: "https://unsplash.com/photos/certa?utm_source=aura_weather&utm_medium=referral",
    author: {
      name: "Bia",
      link: "https://unsplash.com/@bia?utm_source=aura_weather&utm_medium=referral",
    },
  });
});

test("cidade pequena não recebe foto de outro lugar", async () => {
  assert.equal(await photoOf("Pequena"), null);
});

test("sem coordenadas, o texto precisa citar a cidade e o país", async () => {
  assert.equal((await photoOf("PorTexto")).id, "texto");
  assert.equal(await photoOf("SemPais"), null);
  assert.equal(await photoOf("OutroPais"), null);
});

test("buscas repetidas não gastam o limite do Unsplash", async () => {
  await photoOf("Perto");
  const calls = app.openWeather.unsplashCalls;
  await Promise.all([photoOf("Perto"), photoOf("perto"), photoOf("Perto,GB")]);
  assert.equal(app.openWeather.unsplashCalls, calls);
});

test("limite do Unsplash esgotado não vira erro", async () => {
  const { status, body } = await app.call("/api/photos?city=Limite");
  assert.deepEqual([status, body], [200, { photo: null }]);
});

test("cidade inexistente ou ausente", async () => {
  assert.equal((await app.call("/api/photos?city=Inexistente")).status, 404);
  assert.equal((await app.call("/api/photos")).status, 400);
});
