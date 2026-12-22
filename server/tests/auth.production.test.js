const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startApp } = require("./helpers/app");

let app;
before(async () => (app = await startApp({ NODE_ENV: "production" })));
after(() => app.close());

test("em produção o cookie de sessão só trafega por HTTPS", async () => {
  const res = await app.post("/api/auth/register", {
    body: { name: "Ana", email: "ana@example.com", password: "senha-segura" },
  });
  assert.equal(res.status, 201);
  assert.match(res.headers.get("set-cookie"), /; Secure/);
});
