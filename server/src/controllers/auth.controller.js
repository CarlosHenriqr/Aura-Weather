const env = require("../config/env");
const authService = require("../services/auth.service");
const { SESSION_TTL_MS } = require("../services/session.service");
const { registerSchema, loginSchema, googleSchema } = require("../schemas/auth.schema");

const REFRESH_COOKIE = "refreshToken";

// httpOnly: o JavaScript da página não consegue ler, então um XSS não rouba o token.
// sameSite strict: outros sites não conseguem disparar /refresh nem /logout (CSRF).
const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/api/auth",
};

// O refresh token vai só no cookie, nunca no corpo da resposta
function sendSession(res, status, { refreshToken, ...body }) {
  res.cookie(REFRESH_COOKIE, refreshToken, { ...cookieOptions, maxAge: SESSION_TTL_MS });
  res.set("Cache-Control", "no-store");
  return res.status(status).json(body);
}

async function register(req, res) {
  return sendSession(res, 201, await authService.register(registerSchema.parse(req.body)));
}

async function login(req, res) {
  return sendSession(res, 200, await authService.login(loginSchema.parse(req.body)));
}

async function loginWithGoogle(req, res) {
  const { credential } = googleSchema.parse(req.body);
  return sendSession(res, 200, await authService.loginWithGoogle(credential));
}

async function getMe(req, res) {
  const user = await authService.getMe(req.user.id);
  return res.json({ user });
}

async function refresh(req, res) {
  return sendSession(res, 200, await authService.refresh(req.cookies[REFRESH_COOKIE]));
}

async function logout(req, res) {
  await authService.logout(req.cookies[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
  return res.status(204).send();
}

module.exports = { register, login, loginWithGoogle, getMe, refresh, logout };
