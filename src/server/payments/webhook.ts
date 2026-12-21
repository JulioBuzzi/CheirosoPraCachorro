import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import type { PaymentGateway } from "./gateway";
import { verifyMercadoPagoSignature } from "./signature";
import { syncPayment } from "./sync";

export type WebhookRequest = {
  url: URL;
  headers: { get(name: string): string | null };
  body: unknown;
};

/**
 * Processa uma notificação do Mercado Pago.
 * Retorna o status HTTP: 200 (ok/ignorado/duplicado), 401 (assinatura inválida),
 * 500 (erro transitório — o Mercado Pago reenvia), 503 (segredo não configurado).
 */
export async function handleMercadoPagoWebhook(req: WebhookRequest, gateway: PaymentGateway, secret = env().MERCADOPAGO_WEBHOOK_SECRET) {
  if (!secret) {
    logger.error("mp_webhook_secret_missing");
    return { status: 503, body: { error: "webhook not configured" } };
  }
  const body = (req.body ?? {}) as { type?: string; action?: string; data?: { id?: string | number } };
  const type = req.url.searchParams.get("type") ?? req.url.searchParams.get("topic") ?? body.type ?? "";
  const dataId = req.url.searchParams.get("data.id") ?? (body.data?.id != null ? String(body.data.id) : null);
  const requestId = req.headers.get("x-request-id");

  const valid = verifyMercadoPagoSignature({ secret, xSignature: req.headers.get("x-signature"), xRequestId: requestId, dataId });
  if (!valid) {
    logger.warn("mp_webhook_invalid_signature", { type });
    return { status: 401, body: { error: "invalid signature" } };
  }
  if (type !== "payment" || !dataId) return { status: 200, body: { ignored: true } };

  const eventKey = `mp:payment:${dataId}:${requestId ?? body.action ?? "none"}`;
  try {
    await prisma.webhookEvent.create({ data: { provider: "MERCADO_PAGO", eventKey, topic: type, resourceId: dataId } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const existing = await prisma.webhookEvent.findUnique({ where: { eventKey } });
      if (existing?.status === "PROCESSED") return { status: 200, body: { duplicate: true } };
      // Evento anterior falhou: reprocessa (syncPayment é idempotente).
    } else throw e;
  }

  try {
    const result = await syncPayment(dataId, gateway);
    await prisma.webhookEvent.update({
      where: { eventKey },
      data: { status: result.ok ? "PROCESSED" : "IGNORED", error: result.ok ? null : result.reason, processedAt: new Date() },
    });
    return { status: 200, body: { ok: true } };
  } catch (e) {
    await prisma.webhookEvent.update({ where: { eventKey }, data: { status: "FAILED", error: e instanceof Error ? e.message.slice(0, 500) : "error" } });
    return { status: 500, body: { error: "processing failed" } };
  }
}
