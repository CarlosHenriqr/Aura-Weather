const { z } = require("zod");
const sanitizeHtml = require("sanitize-html");

function stripHtml(value) {
  return sanitizeHtml(value, {
    allowedTags: [],
    allowedAttributes: {},
    // A resposta é JSON, não HTML: "Tom & Jerry" não deve virar "Tom &amp; Jerry"
    textFilter: (text) => text.replace(/&amp;/g, "&"),
  });
}

// Minúsculas para que Ana@x.com e ana@x.com sejam a mesma conta
const email = z
  .string("E-mail é obrigatório.")
  .trim()
  .toLowerCase()
  .pipe(z.email("E-mail inválido.").max(254, "E-mail muito longo."));

const registerSchema = z.object({
  name: z
    .string("Nome é obrigatório.")
    .max(100, "Nome deve ter no máximo 100 caracteres.")
    .transform(stripHtml)
    .pipe(z.string().trim().min(2, "Nome deve ter pelo menos 2 caracteres.")),
  email,
  password: z
    .string("Senha é obrigatória.")
    .min(8, "Senha deve ter pelo menos 8 caracteres.")
    // O bcrypt ignora tudo depois de 72 bytes
    .refine((value) => Buffer.byteLength(value) <= 72, "Senha muito longa (máximo de 72 bytes)."),
});

const loginSchema = z.object({
  email,
  password: z.string("Senha é obrigatória.").min(1, "Senha é obrigatória."),
});

const googleSchema = z.object({
  credential: z
    .string("Credencial do Google é obrigatória.")
    .min(1, "Credencial do Google é obrigatória."),
});

module.exports = { registerSchema, loginSchema, googleSchema, stripHtml };
