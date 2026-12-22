// Erro com statusCode: o errorHandler devolve a mensagem ao cliente
function createError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

module.exports = { createError };
