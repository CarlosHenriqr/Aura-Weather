const BASE_URL = `${import.meta.env.VITE_API_URL ?? ""}/api`;

export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// Só em memória: some ao recarregar a página, e o cookie HttpOnly gera outro
let accessToken = null;
let refreshing = null;

async function send(path, { method = "GET", body, signal, token } = {}) {
  let response;
  try {
    response = await fetch(BASE_URL + path, {
      method,
      signal,
      credentials: "include",
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body && JSON.stringify(body),
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError("Sem conexão com o servidor. Verifique sua internet e tente novamente.", 0);
  }

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Resposta que não é da API, como a página de erro de um proxy
  }

  if (!response.ok) {
    const message = data?.error ?? "O servidor não respondeu como esperado. Tente novamente.";
    throw new ApiError(message, response.status, data?.details);
  }
  return data;
}

// O refresh token é trocado a cada uso. O lock impede que duas abas usem o mesmo
function withLock(task) {
  return navigator.locks ? navigator.locks.request("aura-refresh", task) : task();
}

function refreshToken() {
  refreshing ??= withLock(() => send("/auth/refresh", { method: "POST" }))
    .then((data) => {
      accessToken = data.accessToken;
    })
    .catch((err) => {
      accessToken = null;
      throw err;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function sendAuthenticated(path, options) {
  if (!accessToken) await refreshToken();
  try {
    return await send(path, { ...options, token: accessToken });
  } catch (err) {
    if (err.status !== 401) throw err;
    await refreshToken();
    return send(path, { ...options, token: accessToken });
  }
}

async function startSession(path, body) {
  const data = await send(path, { method: "POST", body });
  accessToken = data.accessToken;
  return data.user;
}

export const auth = {
  login: (credentials) => startSession("/auth/login", credentials),
  register: (account) => startSession("/auth/register", account),
  loginWithGoogle: (credential) => startSession("/auth/google", { credential }),
  me: async () => (await sendAuthenticated("/auth/me")).user,
  async logout() {
    await send("/auth/logout", { method: "POST" });
    accessToken = null;
  },
};

export const cities = {
  listWithWeather: async () => (await sendAuthenticated("/cities/weather-all")).cities,
  save: (city) => sendAuthenticated("/cities", { method: "POST", body: city }),
  remove: (id) => sendAuthenticated(`/cities/${id}`, { method: "DELETE" }),
};

export async function getWeather(city, signal) {
  const query = `?city=${encodeURIComponent(city)}`;
  const [current, details, hourly, forecast, alerts] = await Promise.all(
    ["/weather/current", "/weather/details", "/weather/hourly", "/weather/forecast", "/alerts"].map(
      (path) => send(path + query, { signal })
    )
  );
  return { current, details, hourly, forecast, alerts: alerts.alerts };
}

export function getNearbyCity(latitude, longitude) {
  return send(`/weather/nearby-city?lat=${latitude}&lon=${longitude}`);
}

export async function getCityPhoto(city, signal) {
  const { photo } = await send(`/photos?city=${encodeURIComponent(city)}`, { signal });
  return photo;
}
