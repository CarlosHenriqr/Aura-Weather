function errorHandler(err, req, res, next) {
  // Erros de validação do Zod
  if (err.name === "ZodError") {
    return res.status(400).json({
      error: "Dados inválidos.",
      details: err.issues.map((e) => ({
        field: e.path.join("."),
        message: e.message,
      })),
    });
  }

  // Corpo da requisição não é JSON — a mensagem original ecoa parte do conteúdo
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "JSON inválido." });
  }

  // Erros conhecidos que o próprio código lança
  if (err.statusCode) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  // Erro genérico — vai para o log, sem expor detalhes ao cliente
  console.error(err);
  return res.status(500).json({ error: "Erro interno no servidor." });
}

module.exports = { errorHandler };
