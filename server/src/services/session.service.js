const { randomBytes, randomUUID } = require("node:crypto");
const bcrypt = require("bcryptjs");
const sessionRepository = require("../repositories/session.repository");
const { createError } = require("../utils/errors");

const BCRYPT_ROUNDS = 10;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
// Token antigo logo após uma troca costuma ser outra aba renovando ao mesmo tempo
const REUSE_GRACE_MS = 10 * 1000;

// O refresh token é "<id da sessão>.<segredo>". Só o hash do segredo vai para o banco.
// Não é um JWT de propósito: o bcrypt lê apenas 72 bytes, e o começo de dois JWTs
// do mesmo usuário é idêntico — um token seria aceito no lugar do outro
async function generateSecret() {
  const secret = randomBytes(32).toString("base64url");
  return { secret, tokenHash: await bcrypt.hash(secret, BCRYPT_ROUNDS) };
}

function newExpiration() {
  return new Date(Date.now() + SESSION_TTL_MS);
}

async function createSession(userId) {
  const id = randomUUID();
  const [{ secret, tokenHash }] = await Promise.all([
    generateSecret(),
    sessionRepository.removeExpiredByUser(userId),
  ]);
  await sessionRepository.create({ id, userId, tokenHash, expiresAt: newExpiration() });
  return `${id}.${secret}`;
}

async function findSession(token) {
  const [id, secret] = String(token ?? "").split(".");
  if (!id || !secret) return null;

  const session = await sessionRepository.findById(id);
  if (!session || session.expiresAt <= new Date()) return null;

  return { session, valid: await bcrypt.compare(secret, session.tokenHash) };
}

// Troca o refresh token a cada uso
async function rotateSession(token) {
  const invalid = createError("Sessão inválida ou expirada.", 401);

  const found = await findSession(token);
  if (!found) throw invalid;
  const { session, valid } = found;

  if (!valid) {
    // Token já trocado sendo usado de novo: pode ter sido roubado, encerra a sessão
    if (Date.now() - session.rotatedAt.getTime() > REUSE_GRACE_MS) {
      await sessionRepository.remove(session.id);
    }
    throw invalid;
  }

  const { secret, tokenHash } = await generateSecret();
  const rotated = await sessionRepository.rotate(session.id, session.tokenHash, {
    tokenHash,
    expiresAt: newExpiration(),
  });
  if (!rotated) throw invalid;

  return { userId: session.userId, refreshToken: `${session.id}.${secret}` };
}

async function endSession(token) {
  const found = await findSession(token);
  if (found?.valid) await sessionRepository.remove(found.session.id);
}

module.exports = { SESSION_TTL_MS, createSession, rotateSession, endSession };
