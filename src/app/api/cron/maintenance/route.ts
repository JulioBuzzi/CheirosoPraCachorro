import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { expirePendingOrders } from "@/server/orders";
import { purgeOldLimits } from "@/server/ratelimit";

/** Tarefas periódicas (Vercel Cron envia Authorization: Bearer CRON_SECRET). */
export async function GET(req: NextRequest) {
  const secret = env().CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const expired = await expirePendingOrders();
  await purgeOldLimits();
  const sessions = await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  const tokens = await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 86400_000) } } });
  return NextResponse.json({ expiredOrders: expired, sessions: sessions.count, resetTokens: tokens.count });
}
