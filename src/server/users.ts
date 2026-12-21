import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { badRequest, conflict, HttpError, notFound } from "@/lib/errors";
import { randomToken, sha256 } from "@/lib/crypto";
import { cepSchema, emailSchema, optionalText, passwordSchema, phoneSchema, requiredText } from "@/lib/validation";
import { dummyVerify, hashPassword, verifyPassword } from "./auth/password";
import { createSession, destroyAllSessions } from "./auth/session";
import { enforce, resetLimit } from "./ratelimit";
import { sendMail } from "./mail";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

export const registerSchema = z.object({
  name: requiredText(100, "Nome"),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
});

export async function registerCustomer(input: unknown, ip = "unknown") {
  await enforce(`register:${ip}`, 10, 3600);
  const data = registerSchema.parse(input);
  const passwordHash = await hashPassword(data.password);
  try {
    const user = await prisma.user.create({
      data: { name: data.name, email: data.email, phone: data.phone, passwordHash, role: "CUSTOMER" },
      select: { id: true, name: true, email: true, role: true },
    });
    const session = await createSession(user.id);
    return { user, session };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw conflict("Já existe uma conta com este e-mail.", "EMAIL_TAKEN");
    }
    throw e;
  }
}

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });

const INVALID = "E-mail ou senha incorretos.";

export async function login(input: unknown, ip = "unknown") {
  const data = loginSchema.parse(input);
  // Limites por IP e por conta (força bruta e credential stuffing).
  await enforce(`login-ip:${ip}`, 30, 900);
  await enforce(`login-email:${data.email}`, 10, 900);

  const user = await prisma.user.findUnique({ where: { email: data.email } });
  if (!user || !user.active) {
    await dummyVerify(data.password);
    throw new HttpError(401, INVALID, "INVALID_CREDENTIALS");
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new HttpError(423, `Conta temporariamente bloqueada por excesso de tentativas. Tente novamente em ${LOCK_MINUTES} minutos ou redefina sua senha.`, "LOCKED");
  }
  const ok = await verifyPassword(user.passwordHash, data.password);
  if (!ok) {
    const failed = user.failedLogins + 1;
    await prisma.user.update({
      where: { id: user.id },
      data:
        failed >= MAX_FAILED_LOGINS
          ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) }
          : { failedLogins: failed },
    });
    throw new HttpError(401, INVALID, "INVALID_CREDENTIALS");
  }
  await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  await resetLimit(`login-email:${data.email}`);
  const session = await createSession(user.id);
  return { user: { id: user.id, name: user.name, email: user.email, role: user.role }, session };
}

const RESET_TTL_MIN = 60;

/** Sempre responde da mesma forma para não revelar se o e-mail existe. */
export async function requestPasswordReset(input: unknown, ip = "unknown") {
  const { email } = z.object({ email: emailSchema }).parse(input);
  await enforce(`reset-ip:${ip}`, 10, 3600);
  await enforce(`reset-email:${email}`, 3, 3600);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.active) return;
  const token = randomToken(32);
  await prisma.passwordResetToken.create({
    data: { tokenHash: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + RESET_TTL_MIN * 60_000) },
  });
  const link = `${env().APP_URL}/redefinir-senha?token=${token}`;
  await sendMail({
    to: user.email,
    subject: "Redefinição de senha — Cheiroso pra Cachorro",
    text: `Olá, ${user.name}!\n\nRecebemos um pedido para redefinir sua senha. Use o link abaixo (válido por ${RESET_TTL_MIN} minutos):\n\n${link}\n\nSe não foi você, ignore este e-mail.`,
    devLink: link,
  });
}

export async function resetPassword(input: unknown) {
  const data = z.object({ token: z.string().min(20).max(100), password: passwordSchema }).parse(input);
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(data.token) } });
  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw badRequest("Link inválido ou expirado. Solicite uma nova redefinição.", "INVALID_TOKEN");
  }
  const passwordHash = await hashPassword(data.password);
  // Marca como usado de forma atômica para impedir reutilização concorrente.
  const used = await prisma.passwordResetToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (used.count !== 1) throw badRequest("Link já utilizado.", "INVALID_TOKEN");
  await prisma.user.update({
    where: { id: record.userId },
    data: { passwordHash, failedLogins: 0, lockedUntil: null },
  });
  await destroyAllSessions(record.userId);
  logger.info("password_reset", { userId: record.userId });
}

export const profileSchema = z.object({
  name: requiredText(100, "Nome"),
  phone: phoneSchema,
  cep: z.union([cepSchema, z.literal("")]).optional().transform((v) => v || null),
  street: optionalText(160),
  number: optionalText(20),
  complement: optionalText(80),
  district: optionalText(80),
  city: optionalText(80),
  state: z
    .union([z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "UF inválida"), z.literal(""), z.null()])
    .optional()
    .transform((v) => v || null),
});

export async function updateProfile(userId: string, input: unknown) {
  const data = profileSchema.parse(input);
  return prisma.user.update({
    where: { id: userId },
    data,
    select: { id: true, name: true, phone: true, cep: true, street: true, number: true, complement: true, district: true, city: true, state: true },
  });
}

export async function changePassword(userId: string, input: unknown) {
  const data = z.object({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema }).parse(input);
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw notFound();
  if (!(await verifyPassword(user.passwordHash, data.currentPassword))) throw badRequest("Senha atual incorreta.");
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(data.newPassword) } });
  await destroyAllSessions(userId);
  return createSession(userId);
}

/** Criação de usuário interno (somente ADMIN chama via rota protegida, ou o script de bootstrap). */
export const staffSchema = z.object({
  name: requiredText(100, "Nome"),
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(["ADMIN", "STAFF"]),
  phone: z.union([phoneSchema, z.literal("")]).optional().transform((v) => v || null),
});

export async function createStaffUser(input: unknown) {
  const data = staffSchema.parse(input);
  try {
    return await prisma.user.create({
      data: { name: data.name, email: data.email, phone: data.phone, role: data.role, passwordHash: await hashPassword(data.password) },
      select: { id: true, name: true, email: true, role: true },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw conflict("E-mail já cadastrado.");
    throw e;
  }
}
