const http = require("node:http");
const { respondUnsplash } = require("./unsplash");

// Blocos de 3h a partir das 18h UTC, em uma cidade no fuso -3h
const START = Date.UTC(2026, 11, 22, 18) / 1000;
const CLEAR = { id: 800, description: "céu limpo", icon: "01d" };
const DRIZZLE = { id: 300, description: "garoa", icon: "09d" };

// Cidades com comportamento especial: "Inexistente" (404), "ChaveInvalida" (401),
// "Chuvosa" (garoa às 21h UTC) e as de clima próprio abaixo
const CURRENT = {
  Abafada: { temp: 28, humidity: 90 },
  FriaUmida: { temp: 10, humidity: 90 },
};

// Geocodificação reversa por latitude. As cidades simuladas ficam todas em 10, 20
const NEARBY = { 10: "Recife", 11: "Inexistente", 12: "ChaveInvalida", 50: "Homonima" };

function respond(url) {
  if (url.pathname === "/geo/1.0/reverse") {
    const name = NEARBY[Math.trunc(url.searchParams.get("lat"))];
    return [200, name ? [{ name, country: "BR" }] : []];
  }

  const [name, country = "GB"] = url.searchParams.get("q").split(",");

  if (name === "Inexistente") return [404, {}];
  if (name === "ChaveInvalida") return [401, {}];

  if (url.pathname === "/weather") {
    return [
      200,
      {
        name,
        coord: { lat: 10, lon: 20 },
        sys: { country, sunrise: START, sunset: START },
        main: { temp: 20, feels_like: 20, humidity: 50, pressure: 1010, ...CURRENT[name] },
        weather: [CLEAR],
        wind: { speed: 1, deg: 2 },
        clouds: { all: 0 },
        visibility: 10000,
        timezone: -3 * 3600,
      },
    ];
  }

  const list = Array.from({ length: 40 }, (_, i) => {
    const dt = START + i * 3 * 3600;
    const hour = new Date(dt * 1000).getUTCHours();
    return {
      dt,
      dt_txt: new Date(dt * 1000).toISOString().slice(0, 19).replace("T", " "),
      main: { temp: 10 + hour, temp_max: 10 + hour, temp_min: 10 + hour, humidity: 50 },
      weather: [name === "Chuvosa" && hour === 21 ? DRIZZLE : CLEAR],
    };
  });
  return [200, { city: { timezone: -3 * 3600 }, list }];
}

async function startOpenWeather() {
  const state = { calls: 0, unsplashCalls: 0 };
  const server = http.createServer((req, res) => {
    const isPhoto = req.url.startsWith("/unsplash");
    state[isPhoto ? "unsplashCalls" : "calls"]++;
    const url = new URL(req.url.replace("/unsplash", ""), "http://x");
    const [status, body] = isPhoto ? respondUnsplash(url) : respond(url);
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  state.url = `http://127.0.0.1:${server.address().port}`;
  state.close = () =>
    new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
  return state;
}

module.exports = { startOpenWeather };
