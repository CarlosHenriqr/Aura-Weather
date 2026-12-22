const { z } = require("zod");

const cityName = z
  .string("Nome da cidade é obrigatório.")
  .trim()
  .min(1, "Nome da cidade é obrigatório.")
  .max(100, "Nome da cidade muito longo.");

// ?city= das rotas de clima e alertas
const cityQuerySchema = z.object({ city: cityName });

// Texto antes de número: vazio viraria 0, que é uma coordenada válida
const coordinate = (max) =>
  z
    .string("Coordenada é obrigatória.")
    .trim()
    .min(1, "Coordenada é obrigatória.")
    .pipe(z.coerce.number("Coordenada inválida.").min(-max, "Coordenada inválida.").max(max, "Coordenada inválida."))
    .transform((value) => Number(value.toFixed(2))); // cerca de 1 km: aproveita o cache

const coordinatesSchema = z.object({ lat: coordinate(90), lon: coordinate(180) });

const savedCitySchema = z.object({
  cityName,
  country: z
    .string("País é obrigatório.")
    .regex(/^[A-Za-z]{2}$/, "Use a sigla do país com 2 letras (ex: BR).")
    .toUpperCase(),
});

module.exports = { cityQuerySchema, coordinatesSchema, savedCitySchema };
