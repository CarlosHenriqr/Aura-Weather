const prisma = require("../config/prisma");

async function findById(id) {
  return prisma.session.findUnique({ where: { id } });
}

async function create({ id, userId, tokenHash, expiresAt }) {
  return prisma.session.create({ data: { id, userId, tokenHash, expiresAt } });
}

// Só troca se o hash ainda for o que foi lido: de duas renovações simultâneas
// com o mesmo token, apenas uma vence
async function rotate(id, currentHash, { tokenHash, expiresAt }) {
  const { count } = await prisma.session.updateMany({
    where: { id, tokenHash: currentHash },
    data: { tokenHash, expiresAt, rotatedAt: new Date() },
  });
  return count > 0;
}

// deleteMany não falha se a sessão já tiver sido apagada
async function remove(id) {
  await prisma.session.deleteMany({ where: { id } });
}

async function removeExpiredByUser(userId) {
  await prisma.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
}

module.exports = { findById, create, rotate, remove, removeExpiredByUser };
