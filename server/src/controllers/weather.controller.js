const weatherService = require("../services/weather.service");
const { cityQuerySchema } = require("../schemas/city.schema");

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

module.exports = { getCurrentWeather, getForecast, getHourlyData, getDetails };
