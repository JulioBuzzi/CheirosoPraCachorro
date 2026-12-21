import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { login, registerCustomer, requestPasswordReset, resetPassword, MAX_FAILED_LOGINS } from "@/server/users";
import { getUserBySessionToken, destroySession } from "@/server/auth/session";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { randomToken, sha256 } from "@/lib/crypto";

describe("cadastro", () => {
  it("cria cliente com senha em Argon2id e sessão válida", async () => {
    const { user, session } = await registerCustomer({ name: "Ana", email: "ANA@Teste.com ", phone: "(11) 99999-8888", password: "senha1234" });
    expect(user.role).toBe("CUSTOMER");
    const db = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(db.email).toBe("ana@teste.com");
    expect(db.phone).toBe("11999998888");
    expect(db.passwordHash.startsWith("$argon2id$")).toBe(true);
    expect(db.passwordHash).not.toContain("senha1234");
    const s = await getUserBySessionToken(session.token);
    expect(s?.id).toBe(user.id);
    // O token nunca é salvo em texto puro.
    expect(await prisma.session.count({ where: { tokenHash: session.token } })).toBe(0);
  });

  it("não permite e-mail duplicado", async () => {
    await registerCustomer({ name: "Ana", email: "a@t.com", phone: "11999998888", password: "senha1234" });
    await expect(registerCustomer({ name: "B", email: "a@t.com", phone: "11999998888", password: "senha1234" })).rejects.toMatchObject({ status: 409 });
  });

  it("rejeita senha fraca e dados inválidos", async () => {
    await expect(registerCustomer({ name: "A", email: "x@t.com", phone: "11999998888", password: "123" })).rejects.toThrow();
    await expect(registerCustomer({ name: "A", email: "nao-email", phone: "11999998888", password: "senha1234" })).rejects.toThrow();
    await expect(registerCustomer({ name: "", email: "y@t.com", phone: "11999998888", password: "senha1234" })).rejects.toThrow();
  });

  it("ignora tentativa de definir role pelo cadastro", async () => {
    const { user } = await registerCustomer({ name: "Ana", email: "r@t.com", phone: "11999998888", password: "senha1234", role: "ADMIN" });
    expect(user.role).toBe("CUSTOMER");
  });
});

describe("login", () => {
  it("autentica com credenciais corretas e falha com erradas", async () => {
    await registerCustomer({ name: "Ana", email: "l@t.com", phone: "11999998888", password: "senha1234" });
    const ok = await login({ email: "l@t.com", password: "senha1234" }, "1.1.1.1");
    expect(ok.session.token).toBeTruthy();
    await expect(login({ email: "l@t.com", password: "errada123" }, "1.1.1.1")).rejects.toMatchObject({ status: 401 });
    await expect(login({ email: "naoexiste@t.com", password: "errada123" }, "1.1.1.1")).rejects.toMatchObject({ status: 401 });
  });

  it("bloqueia a conta após várias senhas erradas (força bruta)", async () => {
    await registerCustomer({ name: "Ana", email: "b@t.com", phone: "11999998888", password: "senha1234" });
    for (let i = 0; i < MAX_FAILED_LOGINS; i++) {
      await expect(login({ email: "b@t.com", password: "errada123" }, `ip${i}`)).rejects.toMatchObject({ status: 401 });
    }
    await expect(login({ email: "b@t.com", password: "senha1234" }, "9.9.9.9")).rejects.toMatchObject({ status: 423 });
  });

  it("aplica rate limit por IP", async () => {
    let last: unknown;
    for (let i = 0; i < 31; i++) {
      try {
        await login({ email: `x${i}@t.com`, password: "errada123" }, "6.6.6.6");
      } catch (e) {
        last = e;
      }
    }
    expect(last).toMatchObject({ status: 429 });
  });

  it("logout invalida a sessão", async () => {
    const { session } = await registerCustomer({ name: "Ana", email: "o@t.com", phone: "11999998888", password: "senha1234" });
    await destroySession(session.token);
    expect(await getUserBySessionToken(session.token)).toBeNull();
  });

  it("sessão expirada não autentica", async () => {
    const { user, session } = await registerCustomer({ name: "Ana", email: "e@t.com", phone: "11999998888", password: "senha1234" });
    await prisma.session.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await getUserBySessionToken(session.token)).toBeNull();
  });
});

describe("recuperação de senha", () => {
  it("redefine a senha com token válido, uma única vez, e derruba sessões", async () => {
    const { user, session } = await registerCustomer({ name: "Ana", email: "p@t.com", phone: "11999998888", password: "senha1234" });
    await requestPasswordReset({ email: "p@t.com" }, "2.2.2.2");
    expect(await prisma.passwordResetToken.count({ where: { userId: user.id } })).toBe(1);
    // Simula o link recebido por e-mail.
    const token = randomToken(32);
    await prisma.passwordResetToken.create({ data: { tokenHash: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + 60000) } });
    await resetPassword({ token, password: "novaSenha99" });
    await expect(resetPassword({ token, password: "outraSenha99" })).rejects.toMatchObject({ status: 400 });
    expect(await getUserBySessionToken(session.token)).toBeNull();
    const ok = await login({ email: "p@t.com", password: "novaSenha99" }, "3.3.3.3");
    expect(ok.user.id).toBe(user.id);
  });

  it("não revela se o e-mail existe", async () => {
    await expect(requestPasswordReset({ email: "ninguem@t.com" }, "4.4.4.4")).resolves.toBeUndefined();
  });

  it("hash/verify Argon2", async () => {
    const h = await hashPassword("abc12345");
    expect(await verifyPassword(h, "abc12345")).toBe(true);
    expect(await verifyPassword(h, "abc12346")).toBe(false);
  });
});
