const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const env = require("./env");

const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
  connectionTimeoutMillis: 5000, // o padrão do driver é esperar para sempre
  // Abrir uma conexão com o banco na nuvem leva cerca de 1s, e o padrão do driver é
  // fechá-la após 10s parada. Uma fica sempre aberta, e as extras, por 5 minutos
  min: 1,
  idleTimeoutMillis: 5 * 60 * 1000,
  keepAlive: true,
});

// Garante que só existe uma instância do Prisma rodando
const prisma = new PrismaClient({ adapter });

module.exports = prisma;
