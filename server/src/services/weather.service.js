const axios = require("axios");
const env = require("../config/env");
const { createError } = require("../utils/errors");
const { distanceKm } = require("../utils/geo");

const WEATHER_URL = `${env.OPENWEATHER_BASE_URL}/weather`;
const FORECAST_URL = `${env.OPENWEATHER_BASE_URL}/forecast`;
// A geocodificação fica no mesmo servidor, fora do caminho /data/2.5
const REVERSE_GEOCODING_URL = new URL("/geo/1.0/reverse", env.OPENWEATHER_BASE_URL).href;
const MAX_NEARBY_KM = 100;

// Parâmetros padrão
const defaultParams = {
  appid: env.OPENWEATHER_API_KEY,
  units: "metric",
  lang: "pt_br",
};

// =========================
// CACHE
// =========================
// A OpenWeather atualiza os dados a cada 10 minutos. O cache evita gastar a cota
// da chave com buscas repetidas. Fica na memória: some ao reiniciar o servidor
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
const cache = new Map();

function cachedFetch(url, params) {
  const key = `${url}:${JSON.stringify(params).toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.promise;

  // Guarda a promise, para que buscas simultâneas virem uma chamada só
  const promise = fetchFromOpenWeather(url, params);
  const entry = { promise, expiresAt: Date.now() + CACHE_TTL_MS };
  cache.delete(key);
  cache.set(key, entry);
  promise.catch(() => {
    if (cache.get(key) === entry) cache.delete(key);
  });

  // O Map mantém a ordem de inserção: o primeiro é o mais antigo
  if (cache.size > CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value);

  return promise;
}

// =========================
// CORE REQUEST
// =========================
async function fetchFromOpenWeather(url, params) {
  try {
    const response = await axios.get(url, {
      timeout: 5000,
      params: { ...defaultParams, ...params },
    });

    return response.data;
  } catch (err) {
    console.error("===== ERRO OPENWEATHER =====");

    if (err.response) {
      console.error("Status:", err.response.status);
      console.error("Data:", err.response.data);
    } else {
      console.error("Mensagem:", err.message);
    }

    if (err.response?.status === 404) {
      throw createError("Cidade não encontrada.", 404);
    }

    if (err.response?.status === 401) {
      // 502 e não 401: a falha é do servidor, o login do usuário continua válido
      throw createError("Serviço de clima indisponível.", 502);
    }

    throw createError("Erro ao buscar dados do clima.", 502);
  }
}

// =========================
// CURRENT WEATHER
// =========================
async function getCurrentWeather(city) {
  const data = await cachedFetch(WEATHER_URL, { q: city });

  return {
    city: data.name,
    country: data.sys.country,
    temperature: Math.round(data.main.temp),
    feelsLike: Math.round(data.main.feels_like),
    humidity: data.main.humidity,
    description: data.weather[0].description,
    icon: data.weather[0].icon,
    windSpeed: data.wind.speed,
    windDirection: data.wind.deg,
    uvIndex: null,
  };
}

// =========================
// FORECAST (5 DIAS)
// =========================
async function getForecast(city) {
  const data = await cachedFetch(FORECAST_URL, { q: city });

  // Agrupa os blocos de 3h pelo dia local da cidade (dt vem em UTC)
  const days = new Map();

  data.list.forEach((item) => {
    const local = new Date((item.dt + data.city.timezone) * 1000);
    const date = local.toISOString().slice(0, 10);

    if (!days.has(date)) days.set(date, []);
    days.get(date).push({ ...item, localHour: local.getUTCHours() });
  });

  return [...days].slice(0, 5).map(([date, items]) => {
    // O bloco mais próximo do meio-dia representa o dia
    const midday = items.reduce((best, item) =>
      Math.abs(item.localHour - 12) < Math.abs(best.localHour - 12) ? item : best
    );

    return {
      date,
      tempMax: Math.round(Math.max(...items.map((i) => i.main.temp_max))),
      tempMin: Math.round(Math.min(...items.map((i) => i.main.temp_min))),
      description: midday.weather[0].description,
      icon: midday.weather[0].icon,
      humidity: midday.main.humidity,
      // Códigos 2xx, 3xx e 5xx: tempestade, garoa e chuva
      rain: items.some((i) => i.weather[0].id < 600),
    };
  });
}

// =========================
// HOURLY (24H)
// =========================
async function getHourlyData(city) {
  const data = await cachedFetch(FORECAST_URL, { q: city });

  // 8 blocos de 3h = 24h
  return data.list.slice(0, 8).map((item) => ({
    time: item.dt_txt, // UTC
    localTime: new Date((item.dt + data.city.timezone) * 1000).toISOString().slice(11, 16),
    temperature: Math.round(item.main.temp),
    humidity: item.main.humidity,
    precipitation: item.pop ? Math.round(item.pop * 100) : 0,
    description: item.weather[0].description,
    icon: item.weather[0].icon,
  }));
}

// =========================
// DETAILS
// =========================
async function getDetails(city) {
  const data = await cachedFetch(WEATHER_URL, { q: city });

  return {
    city: data.name,
    country: data.sys.country,
    sunrise: new Date(data.sys.sunrise * 1000).toISOString(),
    sunset: new Date(data.sys.sunset * 1000).toISOString(),
    pressure: data.main.pressure,
    visibility: data.visibility,
    windSpeed: data.wind.speed,
    windDeg: data.wind.deg,
    cloudiness: data.clouds.all,
    timezone: data.timezone, // diferença para o UTC em segundos
  };
}

// =========================
// PLACE
// =========================
async function getPlace(city) {
  const data = await cachedFetch(WEATHER_URL, { q: city });

  return {
    city: data.name,
    country: data.sys.country,
    coordinates: { latitude: data.coord.lat, longitude: data.coord.lon },
  };
}

// =========================
// NEARBY CITY
// =========================
// O clima por coordenadas devolve o nome do bairro ("Consolação" em São Paulo), por isso
// a cidade vem da geocodificação reversa
async function getNearbyCity({ lat, lon }) {
  const notFound = createError("Não encontramos uma cidade perto de você. Pesquise pelo nome.", 404);

  const [match] = await cachedFetch(REVERSE_GEOCODING_URL, { lat, lon, limit: 1 });
  if (!match) throw notFound;

  // O app busca o clima pelo nome, que pode ser o de outra cidade do mesmo país
  const place = await getPlace(`${match.name},${match.country}`).catch((err) => {
    throw err.statusCode === 404 ? notFound : err;
  });
  const user = { latitude: lat, longitude: lon };
  if (distanceKm(user, place.coordinates) > MAX_NEARBY_KM) throw notFound;

  return { city: match.name, country: match.country };
}

module.exports = {
  getNearbyCity,
  getPlace,
  getCurrentWeather,
  getForecast,
  getHourlyData,
  getDetails,
};
