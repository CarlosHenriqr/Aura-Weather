const weatherService = require("../services/weather.service");
const { cityQuerySchema, coordinatesSchema } = require("../schemas/city.schema");

async function getCurrentWeather(req, res) {
  const { city } = cityQuerySchema.parse(req.query);
  return res.json(await weatherService.getCurrentWeather(city));
}

async function getForecast(req, res) {
  const { city } = cityQuerySchema.parse(req.query);
  return res.json(await weatherService.getForecast(city));
}

async function getHourlyData(req, res) {
  const { city } = cityQuerySchema.parse(req.query);
  return res.json(await weatherService.getHourlyData(city));
}

async function getDetails(req, res) {
  const { city } = cityQuerySchema.parse(req.query);
  return res.json(await weatherService.getDetails(city));
}

async function getNearbyCity(req, res) {
  return res.json(await weatherService.getNearbyCity(coordinatesSchema.parse(req.query)));
}

module.exports = { getNearbyCity, getCurrentWeather, getForecast, getHourlyData, getDetails };
