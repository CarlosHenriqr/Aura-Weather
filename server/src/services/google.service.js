const { OAuth2Client } = require("google-auth-library");
const env = require("../config/env");
const { createError } = require("../utils/errors");

const client = new OAuth2Client();

// Confere assinatura, validade, emissor e se o token foi emitido para este app
async function verifyCredential(credential) {
  if (!env.GOOGLE_CLIENT_ID) throw createError("Login com o Google não está configurado.", 503);

  // Busca as chaves antes (a biblioteca guarda em cache), para uma falha de rede
  // não parecer token inválido
  try {
    await client.getFederatedSignonCertsAsync();
  } catch {
    throw createError("Não foi possível falar com o Google. Tente novamente.", 502);
  }

  let payload;
  try {
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    throw createError("Não foi possível confirmar sua conta do Google.", 401);
  }

  if (!payload.email || !payload.email_verified) {
    throw createError("O e-mail da sua conta do Google não está confirmado.", 401);
  }
  return { googleId: payload.sub, email: payload.email.toLowerCase(), name: payload.name };
}

// Deixa as chaves em cache, para o primeiro login não esperar por elas
async function warmUp() {
  if (env.GOOGLE_CLIENT_ID) await client.getFederatedSignonCertsAsync();
}

module.exports = { verifyCredential, warmUp };
