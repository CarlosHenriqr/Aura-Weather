import { vi } from "vitest";

const now = Date.now();
const day = (offset) => new Date(now + offset * 86_400_000).toISOString().slice(0, 10);

export const user = { id: "u1", name: "Ana", email: "ana@example.com" };

export function weatherOf(city, country = "BR") {
  const base = { temperature: 28, humidity: 70, description: "nublado", icon: "04d" };
  return {
    "/weather/current": { ...base, city, country, feelsLike: 31, windSpeed: 5, windDirection: 45 },
    "/weather/details": {
      sunrise: new Date(now - 6 * 3_600_000).toISOString(),
      sunset: new Date(now + 6 * 3_600_000).toISOString(),
      pressure: 1015,
      visibility: 10000,
      cloudiness: 75,
      timezone: 0,
    },
    "/weather/hourly": [{ ...base, time: "a", localTime: "15:00", precipitation: 45 }],
    "/weather/forecast": [0, 1].map((i) => ({ ...base, date: day(i), tempMin: 22, tempMax: 30 })),
    "/alerts": {
      alerts: [{ type: "rain", title: "Chuva Prevista", message: `Chuva esperada para ${day(0)}.` }],
    },
  };
}

const json = (status, body) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status });

// Localização do navegador. permission: "granted", "prompt" ou "denied"
export function mockLocation(permission) {
  const getCurrentPosition = vi.fn((resolve, reject) =>
    permission === "denied"
      ? reject({ code: 1 })
      : resolve({ coords: { latitude: -8.012345, longitude: -34.854321 } })
  );
  vi.stubGlobal("navigator", Object.assign(Object.create(window.navigator), {}));
  Object.defineProperty(navigator, "geolocation", { value: { getCurrentPosition } });
  Object.defineProperty(navigator, "permissions", { value: { query: async () => ({ state: permission }) } });
  return getCurrentPosition;
}

// API simulada com as mesmas regras de sessão: cookie, access token e troca a cada uso
export function mockApi({ loggedIn = false } = {}) {
  const state = { cookie: loggedIn, token: 0, saved: [], calls: [] };

  const handler = async (url, { method = "GET", headers = {}, body } = {}) => {
    const { pathname, searchParams } = new URL(url, "http://app.test");
    const path = pathname.replace("/api", "");
    const data = body && JSON.parse(body);
    state.calls.push(`${method} ${path}`);

    if (path === "/auth/refresh") {
      if (!state.cookie) return json(401, { error: "Sessão inválida ou expirada." });
      return json(200, { accessToken: `t${++state.token}` });
    }
    if (path === "/auth/register" || path === "/auth/login") {
      if (data.password.length < 8) {
        const message = "Senha deve ter pelo menos 8 caracteres.";
        return json(400, { error: "Dados inválidos.", details: [{ field: "password", message }] });
      }
      if (data.password === "senha-errada") return json(401, { error: "E-mail ou senha incorretos." });
      state.cookie = true;
      return json(200, { user, accessToken: `t${++state.token}` });
    }
    if (path === "/auth/google") {
      if (data.credential !== "credencial-valida") {
        return json(401, { error: "Não foi possível confirmar sua conta do Google." });
      }
      state.cookie = true;
      return json(200, { user, accessToken: `t${++state.token}` });
    }
    if (path === "/auth/logout") {
      state.cookie = false;
      return json(204);
    }

    if (path === "/auth/me" || path.startsWith("/cities")) {
      if (headers.Authorization !== `Bearer t${state.token}` || !state.token) {
        return json(401, { error: "Token expirado." });
      }
      if (path === "/auth/me") return json(200, { user });
      if (path === "/cities/weather-all") return json(200, { cities: state.saved });
      if (method === "POST") {
        const weather = weatherOf(data.cityName, data.country)["/weather/current"];
        state.saved.push({ id: `c${state.saved.length}`, ...weather });
        return json(201, {});
      }
      state.saved = state.saved.filter((c) => !path.endsWith(c.id));
      return json(204);
    }

    if (path === "/photos") {
      const author = { name: "Bia", link: "https://unsplash.com/@bia" };
      const photo = { id: "p1", url: "https://images.unsplash.com/p1?x=1", link: "https://unsplash.com/photos/p1", author };
      return json(200, { photo: searchParams.get("city").startsWith("Recife") ? photo : null });
    }

    if (path === "/weather/nearby-city") {
      state.coordinates = [searchParams.get("lat"), searchParams.get("lon")];
      return json(200, { city: "Olinda", country: "BR" });
    }

    const [name, country] = searchParams.get("city").split(",");
    if (name === "Xyz") return json(404, { error: "Cidade não encontrada." });
    return json(200, weatherOf(name, country?.trim())[path]);
  };

  vi.stubGlobal("fetch", vi.fn(handler));
  return state;
}
