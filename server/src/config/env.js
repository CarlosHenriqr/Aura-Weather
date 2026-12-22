require("dotenv").config({ quiet: true });
const { z } = require("zod");

const secret = z
  .string("é obrigatório")
  .min(32, "precisa de pelo menos 32 caracteres (gere com: openssl rand -hex 32)")
  // Valores que já foram públicos no .env.example
  .refine((value) => !value.startsWith("coloque-"), "ainda está com o valor de exemplo");

const envSchema = z.object({
  // Em "production" o cookie de sessão só trafega por HTTPS
  NODE_ENV: z.string().default("development"),
  DATABASE_URL: z.string("é obrigatório").min(1, "é obrigatório"),
  JWT_SECRET: secret,
  OPENWEATHER_API_KEY: z.string("é obrigatório").min(1, "é obrigatório"),
  OPENWEATHER_BASE_URL: z.url("precisa ser uma URL").default("https://api.openweathermap.org/data/2.5"),
  // Opcional: sem a chave, o app usa a paisagem desenhada no lugar das fotos
  UNSPLASH_ACCESS_KEY: z.string().optional(),
  UNSPLASH_BASE_URL: z.url("precisa ser uma URL").default("https://api.unsplash.com"),
  // Opcional: sem ele, a rota de login com o Google responde 503
  GOOGLE_CLIENT_ID: z.string().optional(),
  PORT: z.coerce.number().int().default(3333),
  // Origens do frontend autorizadas, separadas por vírgula
  CORS_ORIGIN: z
    .string()
    .default("http://localhost:5173")
    .transform((value) => value.split(",").map((origin) => origin.trim())),
  // Número de proxies na frente da API. Sem isso, o rate limit vê todos com o mesmo IP
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const problems = result.error.issues.map((i) => `  - ${i.path.join(".")} ${i.message}`);
  throw new Error(`Variáveis de ambiente inválidas:\n${problems.join("\n")}`);
}

module.exports = result.data;
