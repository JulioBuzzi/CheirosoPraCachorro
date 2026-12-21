import { beforeEach } from "vitest";

const url = process.env.TEST_DATABASE_URL ?? "postgresql://cheiroso:cheiroso@localhost:5432/cheiroso_test?schema=public";
process.env.DATABASE_URL = url;
process.env.DIRECT_URL = url;
process.env.APP_URL = "http://localhost:3000";
process.env.APP_ENV = "test";
process.env.SESSION_SECRET = "test-secret-0123456789abcdef0123456789abcdef";
process.env.MERCADOPAGO_MODE = "test";
process.env.MERCADOPAGO_WEBHOOK_SECRET = "whsec_test_secret";

beforeEach(async () => {
  const { prisma } = await import("@/lib/db");
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
});
