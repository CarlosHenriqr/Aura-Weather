require("dotenv").config({ quiet: true });
const { defineConfig } = require("prisma/config");

module.exports = defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // process.env em vez de env(): permite rodar "prisma generate" sem banco
  datasource: { url: process.env.DATABASE_URL },
});
