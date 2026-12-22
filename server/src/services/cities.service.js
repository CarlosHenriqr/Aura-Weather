const cityRepository = require("../repositories/city.repository");
const weatherService = require("./weather.service");
const { createError } = require("../utils/errors");

// Cada cidade salva vira uma chamada à OpenWeather no weather-all
const MAX_CITIES_PER_USER = 20;

// Inclui o país na busca — sem ele, "London" do Canadá traz o clima da Inglaterra
function toQuery({ cityName, country }) {
  return `${cityName},${country}`;
}

async function getCities(userId) {
  return cityRepository.findAllByUser(userId);
}

async function addCity(userId, { cityName, country }) {
  if ((await cityRepository.countByUser(userId)) >= MAX_CITIES_PER_USER) {
    throw createError(`Limite de ${MAX_CITIES_PER_USER} cidades salvas atingido.`, 422);
  }

  // Valida se a cidade existe na OpenWeatherMap antes de salvar
  await weatherService.getCurrentWeather(toQuery({ cityName, country }));

  try {
    return await cityRepository.create({ cityName, country, userId });
  } catch (err) {
    // Erro de unique constraint — cidade já salva pelo usuário
    if (err.code === "P2002") {
      throw createError("Cidade já está na sua lista.", 409);
    }
    throw err;
  }
}

async function removeCity(userId, cityId) {
  const removed = await cityRepository.removeFromUser(cityId, userId);
  if (!removed) throw createError("Cidade não encontrada.", 404);
}

async function getAllCitiesWeather(userId) {
  const cities = await cityRepository.findAllByUser(userId);

  // Busca o clima de todas as cidades em paralelo
  const weatherPromises = cities.map((city) =>
    weatherService
      .getCurrentWeather(toQuery(city))
      .then((weather) => ({ id: city.id, ...weather }))
      // Uma cidade com falha não derruba as outras
      .catch((err) => ({
        id: city.id,
        city: city.cityName,
        country: city.country,
        error: err.message,
      }))
  );

  return Promise.all(weatherPromises);
}

module.exports = { getCities, addCity, removeCity, getAllCitiesWeather };
