import type { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import type { GatewayPayment, PaymentGateway } from "./gateway";

const STATUS_MAP: Record<string, PaymentStatus> = {
  approved: "APPROVED",
  authorized: "IN_PROCESS",
  in_process: "IN_PROCESS",
  in_mediation: "IN_PROCESS",
  pending: "PENDING",
  rejected: "REJECTED",
  cancelled: "CANCELLED",
  refunded: "REFUNDED",
  charged_back: "CHARGED_BACK",
};

export type SyncResult =
  | { ok: true; orderId: string; paymentStatus: PaymentStatus; changed: boolean }
  | { ok: false; reason: string };

/**
 * Consulta o pagamento DIRETAMENTE na API do Mercado Pago e aplica o resultado
 * ao pedido. É a única forma de um pedido virar "pago". Idempotente: aplicar o
 * mesmo estado duas vezes não gera efeitos duplicados.
 */
export async function syncPayment(paymentId: string, gateway: PaymentGateway): Promise<SyncResult> {
  if (!/^\d{1,20}$/.test(paymentId)) return { ok: false, reason: "invalid_payment_id" };
  let p: GatewayPayment;
  try {
    p = await gateway.getPayment(paymentId);
  } catch (e) {
    logger.error("mp_get_payment_failed", { paymentId, error: e instanceof Error ? e.message : String(e) });
    throw e; // erro transitório: o webhook responde 5xx para o Mercado Pago reenviar
  }
  const status = STATUS_MAP[p.status];
  if (!status) return { ok: false, reason: `unknown_status:${p.status}` };
  if (!p.externalReference) return { ok: false, reason: "no_external_reference" };

  return prisma.$transaction(async (tx) => {
    // Trava a linha do pedido: processamentos concorrentes do mesmo pedido são serializados.
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Order" WHERE id = ${p.externalReference} FOR UPDATE`;
    if (locked.length === 0) return { ok: false as const, reason: "order_not_found" };
    const order = await tx.order.findUniqueOrThrow({ where: { id: p.externalReference! }, include: { items: true } });

    const amountCents = Math.round(p.transactionAmount * 100);
    const amountOk = amountCents === order.totalCents && (p.currencyId ?? "BRL") === "BRL";

    const previous = await tx.payment.findUnique({ where: { providerPaymentId: p.id } });
    if (previous && previous.orderId !== order.id) return { ok: false as const, reason: "payment_order_mismatch" };
    await tx.payment.upsert({
      where: { providerPaymentId: p.id },
      create: {
        orderId: order.id,
        providerPaymentId: p.id,
        status,
        statusDetail: p.statusDetail,
        method: p.paymentTypeId,
        amountCents,
        liveMode: p.liveMode,
      },
      update: { status, statusDetail: p.statusDetail, method: p.paymentTypeId, amountCents },
    });
    if (previous?.status === status) {
      return { ok: true as const, orderId: order.id, paymentStatus: order.paymentStatus, changed: false };
    }

    if (status === "APPROVED") {
      if (!amountOk) {
        logger.error("payment_amount_mismatch", { orderId: order.id, paymentId: p.id, amountCents, expected: order.totalCents });
        await tx.order.update({
          where: { id: order.id },
          data: { adminNotes: appendNote(order.adminNotes, `ALERTA: pagamento ${p.id} aprovado com valor divergente (${amountCents} centavos). Verificar manualmente.`) },
        });
        return { ok: false as const, reason: "amount_mismatch" };
      }
      if (order.paymentStatus === "APPROVED") {
        return { ok: true as const, orderId: order.id, paymentStatus: "APPROVED" as const, changed: false };
      }
      let note: string | null = null;
      if (order.stockReleased) {
        // Pagamento aprovado após expiração/cancelamento: tenta reservar o estoque novamente.
        let allReserved = true;
        for (const it of order.items) {
          const r = await tx.product.updateMany({ where: { id: it.productId, stock: { gte: it.quantity } }, data: { stock: { decrement: it.quantity } } });
          if (r.count === 1) {
            await tx.stockMovement.create({ data: { productId: it.productId, delta: -it.quantity, reason: `Reserva após pagamento tardio — pedido #${order.number}`, orderId: order.id } });
          } else allReserved = false;
        }
        note = allReserved
          ? "Pagamento aprovado após o prazo; estoque reservado novamente."
          : "ATENÇÃO: pagamento aprovado após o prazo e há itens sem estoque. Contate o cliente.";
      }
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: "PAID",
          paymentStatus: "APPROVED",
          paidAt: new Date(),
          stockReleased: false,
          ...(note ? { adminNotes: appendNote(order.adminNotes, note) } : {}),
        },
      });
      return { ok: true as const, orderId: order.id, paymentStatus: "APPROVED" as const, changed: true };
    }

    if (status === "REFUNDED" || status === "CHARGED_BACK") {
      if (order.paymentStatus === "APPROVED" || order.status === "PAID" || order.paymentStatus === status) {
        await tx.order.update({
          where: { id: order.id },
          data: { status: "REFUNDED", paymentStatus: status, adminNotes: appendNote(order.adminNotes, `Pagamento ${p.id}: ${status}. Avalie devolução ao estoque.`) },
        });
        return { ok: true as const, orderId: order.id, paymentStatus: status, changed: true };
      }
      return { ok: true as const, orderId: order.id, paymentStatus: order.paymentStatus, changed: false };
    }

    // pending / in_process / rejected / cancelled: nunca rebaixa um pedido já aprovado.
    if (order.paymentStatus === "APPROVED") {
      return { ok: true as const, orderId: order.id, paymentStatus: "APPROVED" as const, changed: false };
    }
    await tx.order.update({ where: { id: order.id }, data: { paymentStatus: status } });
    return { ok: true as const, orderId: order.id, paymentStatus: status, changed: true };
  });
}

function appendNote(existing: string | null, note: string) {
  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  return [existing, `[${stamp}] ${note}`].filter(Boolean).join("\n").slice(-4000);
}
