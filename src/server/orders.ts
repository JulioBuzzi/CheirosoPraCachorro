import { z } from "zod";
import type { OrderStatus, Prisma } from "@prisma/client";
import { prisma, type Tx } from "@/lib/db";
import { badRequest, conflict, HttpError, notFound } from "@/lib/errors";
import { cepSchema, optionalText, phoneSchema, requiredText } from "@/lib/validation";
import { logger } from "@/lib/logger";
import { buildQuote } from "./pricing";
import { consumeCoupon, releaseCoupon } from "./coupons";
import { cartItems, clearCart } from "./cart";
import { getSettings } from "./settings";
import { audit } from "./audit";
import type { PaymentGateway } from "./payments/gateway";

export const checkoutSchema = z
  .object({
    customerName: requiredText(100, "Nome"),
    customerPhone: phoneSchema,
    shippingMethod: z.enum(["PICKUP", "DELIVERY"]),
    cep: z.string().optional().nullable(),
    street: optionalText(160),
    number: optionalText(20),
    complement: optionalText(80),
    district: optionalText(80),
    city: optionalText(80),
    state: optionalText(2),
    couponCode: optionalText(30),
    notes: optionalText(500),
  })
  .superRefine((d, ctx) => {
    if (d.shippingMethod !== "DELIVERY") return;
    if (!cepSchema.safeParse(d.cep ?? "").success) ctx.addIssue({ code: "custom", path: ["cep"], message: "CEP inválido" });
    for (const f of ["street", "number", "district", "city", "state"] as const) {
      if (!d[f]) ctx.addIssue({ code: "custom", path: [f], message: "Campo obrigatório para entrega" });
    }
  });

export type CheckoutInput = z.infer<typeof checkoutSchema>;

/**
 * Cria o pedido a partir do carrinho:
 * 1. recalcula tudo no servidor (preços, cupom, frete, estoque);
 * 2. reserva estoque de forma atômica (UPDATE condicional — sem estoque negativo);
 * 3. consome o cupom de forma atômica;
 * 4. cria a preferência no Mercado Pago (idempotente pelo id do pedido).
 */
export async function createOrderFromCart(
  user: { id: string; email: string },
  cartId: string,
  rawInput: unknown,
  gateway: PaymentGateway,
) {
  const input = checkoutSchema.parse(rawInput);
  if (!gateway.isConfigured()) {
    throw new HttpError(503, "O pagamento online ainda não foi configurado pela loja. Fale com a gente pelo WhatsApp para concluir sua compra.", "PAYMENTS_DISABLED");
  }
  const settings = await getSettings();
  const items = await cartItems(cartId);
  const cep = input.shippingMethod === "DELIVERY" ? cepSchema.parse(input.cep) : null;

  const order = await prisma.$transaction(
    async (tx) => {
      const quote = await buildQuote(
        { items, couponCode: input.couponCode, shipping: { method: input.shippingMethod, cep }, userId: user.id },
        { strict: true, tx },
      );
      const created = await tx.order.create({
        data: {
          userId: user.id,
          subtotalCents: quote.subtotalCents,
          discountCents: quote.discountCents,
          shippingCents: quote.shippingCents,
          totalCents: quote.totalCents,
          couponId: quote.coupon?.id ?? null,
          couponCode: quote.coupon?.code ?? null,
          shippingMethod: input.shippingMethod,
          shippingZoneId: quote.shipping?.zoneId ?? null,
          customerName: input.customerName,
          customerEmail: user.email,
          customerPhone: input.customerPhone,
          cep,
          street: input.shippingMethod === "DELIVERY" ? input.street : null,
          addressNumber: input.shippingMethod === "DELIVERY" ? input.number : null,
          complement: input.shippingMethod === "DELIVERY" ? input.complement : null,
          district: input.shippingMethod === "DELIVERY" ? input.district : null,
          city: input.shippingMethod === "DELIVERY" ? input.city : null,
          state: input.shippingMethod === "DELIVERY" ? input.state?.toUpperCase() : null,
          notes: input.notes,
          expiresAt: new Date(Date.now() + settings.orderExpirationMinutes * 60_000),
          items: {
            create: quote.lines.map((l) => ({
              productId: l.productId,
              name: l.name,
              sku: l.sku,
              unitPriceCents: l.unitPriceCents,
              quantity: l.quantity,
              totalCents: l.totalCents,
            })),
          },
        },
      });
      for (const l of quote.lines) {
        const res = await tx.product.updateMany({
          where: { id: l.productId, active: true, stock: { gte: l.quantity } },
          data: { stock: { decrement: l.quantity } },
        });
        if (res.count !== 1) throw conflict(`${l.name} acabou de esgotar. Atualize seu carrinho.`, "OUT_OF_STOCK");
        await tx.stockMovement.create({
          data: { productId: l.productId, delta: -l.quantity, reason: `Reserva — pedido #${created.number}`, orderId: created.id },
        });
      }
      if (quote.coupon) await consumeCoupon(tx, quote.coupon.id, user.id, created.id);
      return created;
    },
    { timeout: 15_000 },
  );

  try {
    const lines = await prisma.orderItem.findMany({ where: { orderId: order.id } });
    const pref = await gateway.createPreference({
      orderId: order.id,
      orderNumber: order.number,
      totalCents: order.totalCents,
      description: lines.map((l) => `${l.quantity}x ${l.name}`).join(", "),
      payer: { name: order.customerName, email: order.customerEmail, phone: order.customerPhone },
      expiresAt: order.expiresAt,
    });
    await prisma.order.update({ where: { id: order.id }, data: { mpPreferenceId: pref.id, checkoutUrl: pref.checkoutUrl } });
    await clearCart(cartId);
    return { orderId: order.id, number: order.number, checkoutUrl: pref.checkoutUrl };
  } catch (e) {
    logger.error("mp_preference_failed", { orderId: order.id, error: e instanceof Error ? e.message : String(e) });
    await prisma.$transaction((tx) => releaseOrder(tx, order.id, "CANCELLED", "Falha ao iniciar pagamento"));
    throw new HttpError(502, "Não foi possível iniciar o pagamento agora. Seu carrinho foi mantido — tente novamente em instantes.", "GATEWAY_ERROR");
  }
}

/**
 * Devolve o estoque e o cupom de um pedido uma única vez (flag `stockReleased`
 * atualizada de forma condicional garante idempotência).
 */
export async function releaseOrder(tx: Tx, orderId: string, status: OrderStatus, reason: string) {
  const res = await tx.order.updateMany({
    where: { id: orderId, stockReleased: false, paymentStatus: { not: "APPROVED" } },
    data: { stockReleased: true, status },
  });
  if (res.count !== 1) return false;
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  for (const it of order.items) {
    await tx.product.update({ where: { id: it.productId }, data: { stock: { increment: it.quantity } } });
    await tx.stockMovement.create({
      data: { productId: it.productId, delta: it.quantity, reason: `Devolução — pedido #${order.number} (${reason})`, orderId },
    });
  }
  await releaseCoupon(tx, orderId);
  return true;
}

/** Expira pedidos aguardando pagamento cujo prazo passou (chamado pelo cron). */
export async function expirePendingOrders(now = new Date()) {
  const due = await prisma.order.findMany({
    where: { status: "PENDING_PAYMENT", expiresAt: { lt: now }, paymentStatus: { notIn: ["APPROVED", "IN_PROCESS"] } },
    select: { id: true },
    take: 200,
  });
  let expired = 0;
  for (const o of due) {
    const ok = await prisma.$transaction((tx) => releaseOrder(tx, o.id, "EXPIRED", "prazo de pagamento expirado"));
    if (ok) expired++;
  }
  return expired;
}

export async function cancelOwnOrder(userId: string, orderId: string) {
  const order = await prisma.order.findFirst({ where: { id: orderId, userId } });
  if (!order) throw notFound("Pedido não encontrado.");
  if (order.status !== "PENDING_PAYMENT" || order.paymentStatus === "APPROVED" || order.paymentStatus === "IN_PROCESS") {
    throw badRequest("Este pedido não pode mais ser cancelado pelo site. Fale com a gente pelo WhatsApp.");
  }
  await prisma.$transaction((tx) => releaseOrder(tx, orderId, "CANCELLED", "cancelado pelo cliente"));
}

/** Pedidos do cliente: sempre filtrados pelo dono (proteção contra IDOR). */
export function listOwnOrders(userId: string) {
  return prisma.order.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, include: { items: true } });
}

export function getOwnOrder(userId: string, orderId: string) {
  return prisma.order.findFirst({ where: { id: orderId, userId }, include: { items: true, payments: { orderBy: { createdAt: "desc" } } } });
}

// ---------- Administração ----------

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ["CANCELLED"],
  PAID: ["PREPARING", "READY_FOR_PICKUP", "SHIPPED", "DELIVERED"],
  PREPARING: ["READY_FOR_PICKUP", "SHIPPED", "DELIVERED"],
  READY_FOR_PICKUP: ["DELIVERED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
  EXPIRED: [],
  REFUNDED: [],
};

export const orderStatusUpdateSchema = z.object({
  status: z.enum(["PENDING_PAYMENT", "PAID", "PREPARING", "READY_FOR_PICKUP", "SHIPPED", "DELIVERED", "CANCELLED", "EXPIRED", "REFUNDED"]),
  adminNotes: optionalText(1000),
});

/** Status de pagamento nunca é alterado manualmente: só pelo webhook/consulta ao Mercado Pago. */
export async function adminUpdateOrder(orderId: string, input: unknown, userId: string) {
  const data = orderStatusUpdateSchema.parse(input);
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw notFound("Pedido não encontrado.");
  if (data.status !== order.status) {
    if (!TRANSITIONS[order.status].includes(data.status)) {
      throw badRequest(`Não é possível mudar de ${order.status} para ${data.status}.`);
    }
    if (data.status === "CANCELLED") {
      await prisma.$transaction((tx) => releaseOrder(tx, orderId, "CANCELLED", "cancelado pela loja"));
    } else {
      await prisma.order.update({ where: { id: orderId }, data: { status: data.status } });
    }
  }
  if (data.adminNotes !== undefined) await prisma.order.update({ where: { id: orderId }, data: { adminNotes: data.adminNotes } });
  await audit(userId, "order.update", "Order", orderId, { from: order.status, to: data.status });
  return prisma.order.findUniqueOrThrow({ where: { id: orderId } });
}

export const allowedTransitions = (s: OrderStatus) => TRANSITIONS[s];

export type OrderWithItems = Prisma.OrderGetPayload<{ include: { items: true } }>;
