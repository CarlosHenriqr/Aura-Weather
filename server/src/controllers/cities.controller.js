const citiesService = require("../services/cities.service");
const { savedCitySchema } = require("../schemas/city.schema");

async function getCities(req, res) {
  const cities = await citiesService.getCities(req.user.id);
  return res.json({ cities });
}

async function addCity(req, res) {
  const city = await citiesService.addCity(req.user.id, savedCitySchema.parse(req.body));
  return res.status(201).json({ city });
}

async function removeCity(req, res) {
  await citiesService.removeCity(req.user.id, req.params.id);
  return res.status(204).send();
}

async function getAllCitiesWeather(req, res) {
  const data = await citiesService.getAllCitiesWeather(req.user.id);
  return res.json({ cities: data });
}

module.exports = { getCities, addCity, removeCity, getAllCitiesWeather };
