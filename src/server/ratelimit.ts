import { prisma } from "@/lib/db";
import { tooMany } from "@/lib/errors";

/**
 * Rate limiting persistido no PostgreSQL (funciona com várias instâncias
 * serverless, ao contrário de um contador em memória).
 * Janela fixa: `limit` requisições a cada `windowSeconds`.
 */
export async function hit(key: string, limit: number, windowSeconds: number): Promise<{ allowed: boolean; count: number }> {
  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "windowStart")
    VALUES (${key}, 1, now())
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."windowStart" < now() - make_interval(secs => ${windowSeconds}) THEN 1 ELSE "RateLimit"."count" + 1 END,
      "windowStart" = CASE WHEN "RateLimit"."windowStart" < now() - make_interval(secs => ${windowSeconds}) THEN now() ELSE "RateLimit"."windowStart" END
    RETURNING "count"`;
  const count = Number(rows[0]?.count ?? 1);
  return { allowed: count <= limit, count };
}

export async function enforce(key: string, limit: number, windowSeconds: number, message?: string) {
  const r = await hit(key, limit, windowSeconds);
  if (!r.allowed) throw tooMany(message);
}

export async function resetLimit(key: string) {
  await prisma.rateLimit.deleteMany({ where: { key } });
}

/** Limpeza periódica (chamada pelo cron). */
export async function purgeOldLimits() {
  await prisma.$executeRaw`DELETE FROM "RateLimit" WHERE "windowStart" < now() - interval '1 day'`;
}
