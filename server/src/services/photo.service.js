const axios = require("axios");
const env = require("../config/env");
const weatherService = require("./weather.service");

// A chave gratuita do Unsplash começa com 50 chamadas por hora, e cada cidade nova gasta
// de 1 a 4. Por isso o resultado, mesmo "sem foto", fica guardado por bastante tempo
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RETRY_AFTER_ERROR_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
const MAX_PLACES_CHECKED = 3;
const MAX_DISTANCE_KM = 50;

const cache = new Map();
const englishCountries = new Intl.DisplayNames("en", { type: "region" });

async function getCityPhoto(city) {
  if (!env.UNSPLASH_ACCESS_KEY) return null;

  const place = await weatherService.getPlace(city);
  const key = `${place.city},${place.country}`;
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.promise;

  const entry = { expiresAt: Date.now() + CACHE_TTL_MS };
  // A foto é opcional: qualquer falha vira "sem foto", e a tela usa a paisagem desenhada
  entry.promise = findPhoto(place).catch((err) => {
    console.error("Unsplash:", err.response?.status ?? err.message);
    entry.expiresAt = Date.now() + RETRY_AFTER_ERROR_MS;
    return null;
  });
  cache.delete(key);
  cache.set(key, entry);
  if (cache.size > CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value);
  return entry.promise;
}

// Para cidades pequenas, o Unsplash devolve fotos de outros lugares do país sem avisar.
// Só serve a foto que comprovadamente é da cidade
async function findPhoto({ city, country, coordinates }) {
  const target = {
    city: normalize(city),
    country: normalize(englishCountries.of(country)),
    coordinates,
  };
  const { results } = await request("/search/photos", {
    query: `${city} ${englishCountries.of(country)}`,
    orientation: "landscape",
    content_filter: "high",
    per_page: 30,
  });

  const candidates = results
    .map((photo, index) => ({ photo, score: score(photo, target) - index / 100 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_PLACES_CHECKED);

  for (const { photo } of candidates) {
    const details = await request(`/photos/${encodeURIComponent(photo.id)}`);
    if (isFromCity(details, target)) return present(details);
  }
  return null;
}

async function request(path, params) {
  const { data } = await axios.get(env.UNSPLASH_BASE_URL + path, {
    timeout: 5000,
    params,
    headers: { Authorization: `Client-ID ${env.UNSPLASH_ACCESS_KEY}`, "Accept-Version": "v1" },
  });
  return data;
}

// "São-Paulo" → " sao paulo ". Os espaços nas pontas permitem comparar palavras inteiras
function normalize(text) {
  const plain = String(text ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  return plain ? ` ${plain} ` : "";
}

function textOf(photo) {
  const tags = (photo.tags ?? []).map((tag) => tag.title);
  return normalize([photo.slug, photo.description, photo.alt_description, ...tags].join(" "));
}

const WIDE_VIEW = /skyline|aerial|cityscape|downtown|view|coast|beach|bay|mountain|city/;
const CLOSE_UP = /\b(man|woman|person|people|crowd|food|room|car|flag|sign)\b/;

// Ordena quem vale a pena conferir: cita a cidade, mostra a paisagem e não é escura demais,
// porque a tela escurece a foto à noite, mas não consegue clarear
function score(photo, target) {
  const text = textOf(photo);
  return (
    (text.includes(target.city) ? 2 : 0) +
    (WIDE_VIEW.test(text) ? 1 : 0) -
    (CLOSE_UP.test(text) ? 1 : 0) -
    (isDark(photo.color) ? 1 : 0)
  );
}

function isDark(color) {
  const channels = /^#(..)(..)(..)$/.exec(color ?? "")?.slice(1).map((hex) => parseInt(hex, 16));
  return channels ? Math.max(...channels) < 50 : false;
}

function isFromCity(photo, target) {
  const { position, country, city } = photo.location ?? {};
  // O Unsplash usa 0,0 quando não há coordenadas
  if (position?.latitude && position?.longitude) {
    return distanceKm(position, target.coordinates) <= MAX_DISTANCE_KM;
  }
  if (country && normalize(country) !== target.country) return false;
  if (city) return Boolean(country) && normalize(city) === target.city;

  // Sem localização: o texto precisa citar a cidade e o país
  const text = textOf(photo);
  return text.includes(target.city) && (Boolean(country) || text.includes(target.country));
}

function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// As regras do Unsplash pedem a imagem no endereço original e crédito com link
function present({ id, urls, user, links }) {
  const credited = (url) => `${url}?utm_source=aura_weather&utm_medium=referral`;
  return {
    id,
    url: urls.raw,
    link: credited(links.html),
    author: { name: user.name, link: credited(user.links.html) },
  };
}

module.exports = { getCityPhoto };
