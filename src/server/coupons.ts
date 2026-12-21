import { z } from "zod";
import { Prisma, type Coupon } from "@prisma/client";
import { prisma, type Tx } from "@/lib/db";
import { badRequest, conflict } from "@/lib/errors";
import { centsSchema, optionalText } from "@/lib/validation";

export function normalizeCode(code: string) {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}

/** Valida o cupom e calcula o desconto. Lança erro com mensagem amigável se inválido. */
export async function evaluateCoupon(
  code: string,
  subtotalCents: number,
  userId: string | null,
  tx: Tx = prisma,
): Promise<{ coupon: Coupon; discountCents: number; freeShipping: boolean }> {
  const coupon = await tx.coupon.findUnique({ where: { code: normalizeCode(code) } });
  const now = new Date();
  if (!coupon || !coupon.active) throw badRequest("Cupom inválido.", "COUPON_INVALID");
  if (coupon.startsAt && coupon.startsAt > now) throw badRequest("Este cupom ainda não está válido.", "COUPON_INVALID");
  if (coupon.expiresAt && coupon.expiresAt < now) throw badRequest("Este cupom expirou.", "COUPON_INVALID");
  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) throw badRequest("Este cupom esgotou.", "COUPON_INVALID");
  if (subtotalCents < coupon.minSubtotalCents) {
    throw badRequest(
      `Este cupom vale para compras a partir de R$ ${(coupon.minSubtotalCents / 100).toFixed(2).replace(".", ",")}.`,
      "COUPON_MIN",
    );
  }
  if (coupon.perUserLimit != null && userId) {
    const used = await tx.couponUsage.count({ where: { couponId: coupon.id, userId } });
    if (used >= coupon.perUserLimit) throw badRequest("Você já utilizou este cupom o máximo de vezes permitido.", "COUPON_LIMIT");
  }
  let discountCents = 0;
  if (coupon.type === "PERCENT") discountCents = Math.floor((subtotalCents * coupon.value) / 100);
  if (coupon.type === "FIXED") discountCents = Math.min(coupon.value, subtotalCents);
  return { coupon, discountCents, freeShipping: coupon.type === "FREE_SHIPPING" };
}

/** Reserva um uso do cupom de forma atômica (respeita maxUses mesmo sob concorrência). */
export async function consumeCoupon(tx: Tx, couponId: string, userId: string, orderId: string) {
  const res = await tx.$executeRaw`
    UPDATE "Coupon" SET "usedCount" = "usedCount" + 1
    WHERE id = ${couponId} AND ("maxUses" IS NULL OR "usedCount" < "maxUses")`;
  if (res !== 1) throw conflict("Este cupom acabou de esgotar.", "COUPON_INVALID");
  await tx.couponUsage.create({ data: { couponId, userId, orderId } });
}

export async function releaseCoupon(tx: Tx, orderId: string) {
  const usage = await tx.couponUsage.findUnique({ where: { orderId } });
  if (!usage) return;
  await tx.couponUsage.delete({ where: { id: usage.id } });
  await tx.$executeRaw`UPDATE "Coupon" SET "usedCount" = GREATEST("usedCount" - 1, 0) WHERE id = ${usage.couponId}`;
}

const optionalDate = z
  .union([z.string().datetime({ offset: true }), z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v ? new Date(v.length === 10 ? `${v}T00:00:00-03:00` : v) : null));

export const couponSchema = z
  .object({
    code: z.string().transform(normalizeCode).pipe(z.string().min(3).max(30).regex(/^[A-Z0-9_-]+$/, "Use letras, números, - e _")),
    description: optionalText(200),
    type: z.enum(["PERCENT", "FIXED", "FREE_SHIPPING"]),
    value: z.number().int().min(0).max(100_000_000),
    minSubtotalCents: centsSchema.default(0),
    maxUses: z.union([z.number().int().min(1), z.null()]).optional().transform((v) => v ?? null),
    perUserLimit: z.union([z.number().int().min(1), z.null()]).optional().transform((v) => v ?? null),
    startsAt: optionalDate,
    expiresAt: optionalDate,
    active: z.boolean(),
  })
  .refine((c) => c.type !== "PERCENT" || (c.value >= 1 && c.value <= 100), { message: "Percentual entre 1 e 100", path: ["value"] })
  .refine((c) => c.type !== "FIXED" || c.value >= 1, { message: "Informe o valor do desconto", path: ["value"] });

export async function saveCoupon(input: unknown, id?: string) {
  const data = couponSchema.parse(input);
  try {
    return id ? await prisma.coupon.update({ where: { id }, data }) : await prisma.coupon.create({ data });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw conflict("Já existe um cupom com este código.");
    throw e;
  }
}
