const { z } = require("zod");

const cityName = z
  .string("Nome da cidade é obrigatório.")
  .trim()
  .min(1, "Nome da cidade é obrigatório.")
  .max(100, "Nome da cidade muito longo.");

// ?city= das rotas de clima e alertas
const cityQuerySchema = z.object({ city: cityName });

const savedCitySchema = z.object({
  cityName,
  country: z
    .string("País é obrigatório.")
    .regex(/^[A-Za-z]{2}$/, "Use a sigla do país com 2 letras (ex: BR).")
    .toUpperCase(),
});

module.exports = { cityQuerySchema, savedCitySchema };
