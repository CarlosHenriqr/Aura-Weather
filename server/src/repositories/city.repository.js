const prisma = require("../config/prisma");

async function findAllByUser(userId) {
  return prisma.savedCity.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
}

async function countByUser(userId) {
  return prisma.savedCity.count({ where: { userId } });
}

async function create({ cityName, country, userId }) {
  return prisma.savedCity.create({
    data: { cityName, country, userId },
  });
}

// Filtra pelo dono na própria consulta: ninguém apaga a cidade de outro usuário
async function removeFromUser(id, userId) {
  const { count } = await prisma.savedCity.deleteMany({ where: { id, userId } });
  return count > 0;
}

module.exports = { findAllByUser, countByUser, create, removeFromUser };
