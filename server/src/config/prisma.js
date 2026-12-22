const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const env = require("./env");

const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
  connectionTimeoutMillis: 5000, // o padrão do driver é esperar para sempre
});

// Garante que só existe uma instância do Prisma rodando
const prisma = new PrismaClient({ adapter });

module.exports = prisma;
