const prisma = require("../config/prisma");

const publicFields = { id: true, name: true, email: true, createdAt: true }; // nunca retorna a senha

async function findByEmail(email) {
  return prisma.user.findUnique({ where: { email } });
}

async function findById(id) {
  return prisma.user.findUnique({
    where: { id },
    select: publicFields,
  });
}

async function findByGoogleId(googleId) {
  return prisma.user.findUnique({ where: { googleId }, select: publicFields });
}

// O cadastro não confirma o e-mail, então quem criou a conta pode não ser o dono dele.
// Ao vincular, a senha e as sessões antigas deixam de valer.
// Devolve null se a conta já tiver sido vinculada
async function linkGoogle(id, googleId) {
  try {
    return await prisma.user.update({
      where: { id, AND: { googleId: null } }, // campo único não aceita null direto
      data: { googleId, password: null, sessions: { deleteMany: {} } },
      select: publicFields,
    });
  } catch (err) {
    if (err.code === "P2025") return null;
    throw err;
  }
}

async function create({ name, email, password, googleId }) {
  return prisma.user.create({
    data: { name, email, password, googleId },
    select: publicFields,
  });
}

module.exports = { findByEmail, findById, findByGoogleId, linkGoogle, create };
