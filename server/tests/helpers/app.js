// Sobe a API completa para os testes: Postgres embutido (PGlite) com as migrations
// reais e OpenWeather e Unsplash simulados. Nada aqui acessa o .env, o Supabase ou a internet
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { PGlite } = require("@electric-sql/pglite");
const { PGLiteSocketServer } = require("@electric-sql/pglite-socket");
const { startOpenWeather } = require("./openWeather");

const MIGRATIONS_DIR = path.join(__dirname, "../../prisma/migrations");
const JWT_SECRET = "segredo-usado-apenas-nos-testes-1234";
const GOOGLE_CLIENT_ID = "aura-teste.apps.googleusercontent.com";
const FRONTEND_ORIGIN = "http://frontend.test";

async function startDatabase() {
  const db = await PGlite.create();
  for (const name of fs.readdirSync(MIGRATIONS_DIR).sort()) {
    const file = path.join(MIGRATIONS_DIR, name, "migration.sql");
    if (fs.existsSync(file)) await db.exec(fs.readFileSync(file, "utf8"));
  }

  const server = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0, maxConnections: 20 });
  await server.start();
  return {
    url: `postgresql://postgres:postgres@${server.getServerConn()}/postgres?sslmode=disable`,
    close: async () => {
      await server.stop();
      await db.close();
    },
  };
}

async function startApp(envOverrides = {}) {
  const [database, openWeather] = await Promise.all([startDatabase(), startOpenWeather()]);

  // Definidas antes de importar o app: o dotenv não sobrescreve o que já existe
  Object.assign(process.env, {
    NODE_ENV: "test",
    DATABASE_URL: database.url,
    JWT_SECRET,
    OPENWEATHER_API_KEY: "chave-de-teste",
    OPENWEATHER_BASE_URL: openWeather.url,
    UNSPLASH_ACCESS_KEY: "chave-de-teste",
    UNSPLASH_BASE_URL: `${openWeather.url}/unsplash`,
    GOOGLE_CLIENT_ID,
    CORS_ORIGIN: FRONTEND_ORIGIN,
    TRUST_PROXY: "1",
    ...envOverrides,
  });

  const prisma = require("../../src/config/prisma");
  const server = http.createServer(require("../../src/app"));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  let clientIp = 0;

  async function call(url, { method = "GET", body, rawBody, token, cookie, ip, headers = {} } = {}) {
    const res = await fetch(baseUrl + url, {
      method,
      headers: {
        "x-forwarded-for": ip ?? `10.0.0.${clientIp}`,
        ...(body || rawBody ? { "content-type": "application/json" } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      body: rawBody ?? (body && JSON.stringify(body)),
    });
    const text = await res.text();
    return { status: res.status, headers: res.headers, body: text && JSON.parse(text) };
  }

  return {
    call,
    prisma,
    openWeather,
    post: (url, options) => call(url, { method: "POST", ...options }),

    // Banco vazio e IP novo, para um teste não gastar o limite de login do outro
    async reset() {
      clientIp++;
      await prisma.user.deleteMany(); // cidades e sessões saem em cascata
    },

    async close() {
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      });
      await prisma.$disconnect();
      await Promise.all([database.close(), openWeather.close()]);
    },
  };
}

// "refreshToken=<valor>" do Set-Cookie, pronto para reenviar
function cookieOf(response) {
  return response.headers.get("set-cookie").split(";")[0];
}

module.exports = { startApp, cookieOf, JWT_SECRET, GOOGLE_CLIENT_ID, FRONTEND_ORIGIN };
