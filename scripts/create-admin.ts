/**
 * Criação segura do PRIMEIRO administrador (ou de um admin adicional com --force).
 * Nenhuma credencial fica no código: e-mail e nome vêm por argumento/variável e a
 * senha é digitada no terminal (sem eco) ou lida de ADMIN_PASSWORD em ambientes de CI.
 *
 * Uso:
 *   npm run admin:create -- --email dono@exemplo.com --name "Nome do Dono"
 */
import "./load-env";
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import readline from "node:readline";
import { z } from "zod";

const prisma = new PrismaClient();

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return undefined;
  // Junta as palavras até o próximo "--" (alguns terminais do Windows separam "Nome Sobrenome").
  const parts: string[] = [];
  for (const v of process.argv.slice(i + 1)) {
    if (v.startsWith("--")) break;
    parts.push(v);
  }
  return parts.length ? parts.join(" ") : undefined;
}

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
    out._writeToOutput = (s: string) => {
      if (s.includes(question)) process.stdout.write(s);
      else process.stdout.write("*");
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

const schema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  name: z.string().trim().min(2).max(100),
  password: z
    .string()
    .min(12, "Use pelo menos 12 caracteres para a conta de administrador")
    .refine((p) => /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p), "Use letras maiúsculas, minúsculas e números"),
});

async function main() {
  const force = process.argv.includes("--force");
  const admins = await prisma.user.count({ where: { role: "ADMIN" } });
  if (admins > 0 && !force) {
    console.error("Já existe administrador. Crie novos usuários pelo painel (/admin/usuarios) ou use --force.");
    process.exit(1);
  }
  const email = arg("email") ?? process.env.ADMIN_EMAIL;
  const name = arg("name") ?? process.env.ADMIN_NAME;
  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    password = await askHidden("Senha do administrador: ");
    const confirm = await askHidden("Confirme a senha: ");
    if (password !== confirm) {
      console.error("As senhas não conferem.");
      process.exit(1);
    }
  }
  const data = schema.parse({ email, name, password });
  const passwordHash = await hash(data.password, { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) {
    await prisma.user.update({ where: { id: existing.id }, data: { role: "ADMIN", active: true, passwordHash, name: data.name } });
    await prisma.session.deleteMany({ where: { userId: existing.id } });
    console.log(`Usuário ${data.email} promovido a administrador.`);
  } else {
    await prisma.user.create({ data: { email: data.email, name: data.name, passwordHash, role: "ADMIN" } });
    console.log(`Administrador ${data.email} criado.`);
  }
  await prisma.auditLog.create({ data: { action: "admin.bootstrap", entity: "User", details: { email: data.email } } });
}

main()
  .catch((e) => {
    console.error(e instanceof z.ZodError ? e.issues.map((i) => i.message).join("\n") : e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
