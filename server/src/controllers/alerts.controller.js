const alertsService = require("../services/alerts.service");
const { cityQuerySchema } = require("../schemas/city.schema");

async function getAlerts(req, res) {
  const { city } = cityQuerySchema.parse(req.query);
  return res.json(await alertsService.getAlerts(city));
}

module.exports = { getAlerts };
