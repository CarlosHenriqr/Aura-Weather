const env = require("./config/env");
const app = require("./app");
const prisma = require("./config/prisma");
const googleService = require("./services/google.service");

// O Express 5 chama este callback também quando a porta não abre
app.listen(env.PORT, (err) => {
  if (err) {
    const reason = err.code === "EADDRINUSE" ? "já está em uso por outro processo" : err.message;
    console.error(`A API não subiu. Porta ${env.PORT}: ${reason}`);
    process.exit(1);
  }
  console.log(`Servidor rodando em http://localhost:${env.PORT}`);

  // Adianta a conexão com o banco e as chaves do Google. Se falhar, a primeira requisição tenta de novo
  Promise.all([prisma.$queryRaw`SELECT 1`, googleService.warmUp()]).catch((err) =>
    console.warn("Aquecimento falhou:", err.message)
  );
});
