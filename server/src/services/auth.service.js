const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const env = require("../config/env");
const userRepository = require("../repositories/user.repository");
const sessionService = require("./session.service");
const googleService = require("./google.service");
const { stripHtml } = require("../schemas/auth.schema");
const { createError } = require("../utils/errors");

const BCRYPT_ROUNDS = 10;

// Comparado quando o e-mail não existe, para o tempo de resposta não revelar
// quais e-mails têm conta
const DUMMY_HASH = bcrypt.hashSync("senha-inexistente", BCRYPT_ROUNDS);

function generateAccessToken(userId) {
  return jwt.sign({ id: userId }, env.JWT_SECRET, { expiresIn: "15m" });
}

async function startSession(user) {
  return {
    user,
    accessToken: generateAccessToken(user.id),
    refreshToken: await sessionService.createSession(user.id),
  };
}

async function register({ name, email, password }) {
  const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

  let user;
  try {
    user = await userRepository.create({ name, email, password: hashedPassword });
  } catch (err) {
    // Unique constraint: quem decide é o banco, então vale também para
    // cadastros simultâneos
    if (err.code === "P2002") throw createError("E-mail já cadastrado.", 409);
    throw err;
  }

  return startSession(user);
}

async function login({ email, password }) {
  const user = await userRepository.findByEmail(email);
  const passwordMatch = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);

  // Conta só do Google não tem senha: sem esta checagem, a senha do DUMMY_HASH entraria nela
  if (!user?.password || !passwordMatch) {
    throw createError("E-mail ou senha incorretos.", 401);
  }

  return startSession(await getMe(user.id));
}

async function findOrCreateGoogleUser({ googleId, email, name }) {
  const known = await userRepository.findByGoogleId(googleId);
  if (known) return known;

  const sameEmail = await userRepository.findByEmail(email);
  const linked = sameEmail && (await userRepository.linkGoogle(sameEmail.id, googleId));
  if (linked) return linked;

  const cleanName = stripHtml(name ?? "").trim().slice(0, 100) || email.split("@")[0];
  try {
    return await userRepository.create({ name: cleanName, email, googleId });
  } catch (err) {
    if (err.code !== "P2002") throw err;
    // Outra requisição do mesmo login criou a conta primeiro
    const created = await userRepository.findByGoogleId(googleId);
    if (!created) throw createError("Este e-mail já está em uso por outra conta.", 409);
    return created;
  }
}

async function loginWithGoogle(credential) {
  return startSession(await findOrCreateGoogleUser(await googleService.verifyCredential(credential)));
}

async function getMe(userId) {
  const user = await userRepository.findById(userId);
  if (!user) throw createError("Usuário não encontrado.", 404);
  return user;
}

async function refresh(token) {
  const { userId, refreshToken } = await sessionService.rotateSession(token);
  return { accessToken: generateAccessToken(userId), refreshToken };
}

async function logout(token) {
  await sessionService.endSession(token);
}

module.exports = { register, login, loginWithGoogle, getMe, refresh, logout };
