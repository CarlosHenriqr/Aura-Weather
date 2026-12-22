const photoService = require("../services/photo.service");
const { cityQuerySchema } = require("../schemas/city.schema");

async function getCityPhoto(req, res) {
  const { city } = cityQuerySchema.parse(req.query);
  return res.json({ photo: await photoService.getCityPhoto(city) });
}

module.exports = { getCityPhoto };
