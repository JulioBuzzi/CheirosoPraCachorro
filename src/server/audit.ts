import type { Prisma } from "@prisma/client";
import { prisma, type Tx } from "@/lib/db";
import { logger } from "@/lib/logger";

export async function audit(
  userId: string | null,
  action: string,
  entity: string,
  entityId?: string | null,
  details?: Record<string, unknown>,
  tx: Tx = prisma,
) {
  try {
    await tx.auditLog.create({
      data: {
        userId,
        action,
        entity,
        entityId: entityId ?? null,
        details: details ? (logger.redact(details) as Prisma.InputJsonValue) : undefined,
      },
    });
  } catch (e) {
    logger.error("audit_failed", { action, entity, error: String(e) });
  }
}
