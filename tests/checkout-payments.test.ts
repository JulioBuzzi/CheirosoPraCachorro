import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { addItem, createCart } from "@/server/cart";
import { cancelOwnOrder, createOrderFromCart, expirePendingOrders, getOwnOrder, adminUpdateOrder } from "@/server/orders";
import { saveCoupon } from "@/server/coupons";
import { syncPayment } from "@/server/payments/sync";
import { handleMercadoPagoWebhook } from "@/server/payments/webhook";
import { buildManifest, verifyMercadoPagoSignature } from "@/server/payments/signature";
import { hmacSha256Hex } from "@/lib/crypto";
import { FakeGateway, makeProduct, makeUser } from "./factories";

const SECRET = "whsec_test_secret";
const checkoutInput = { customerName: "Ana Silva", customerPhone: "11999998888", shippingMethod: "PICKUP" };

async function setup(stock = 5, priceCents = 5000, qty = 2) {
  const user = await makeUser();
  const product = await makeProduct({ stock, priceCents });
  const { cart } = await createCart(user.id);
  await addItem(cart.id, { productId: product.id, quantity: qty });
  return { user, product, cart, gw: new FakeGateway() };
}

function signedRequest(dataId: string, requestId = "req-1", secret = SECRET, body?: unknown) {
  const ts = String(Math.floor(Date.now() / 1000));
  const v1 = hmacSha256Hex(secret, buildManifest(dataId, requestId, ts));
  return {
    url: new URL(`https://loja.test/api/webhooks/mercadopago?type=payment&data.id=${dataId}`),
    headers: new Headers({ "x-signature": `ts=${ts},v1=${v1}`, "x-request-id": requestId }),
    body: body ?? { type: "payment", action: "payment.updated", data: { id: dataId } },
  };
}

describe("checkout", () => {
  it("cria pedido com valores do servidor, reserva estoque e gera preferência", async () => {
    const { user, product, cart, gw } = await setup();
    const res = await createOrderFromCart(user, cart.id, { ...checkoutInput, totalCents: 1 }, gw);
    const order = await prisma.order.findUniqueOrThrow({ where: { id: res.orderId }, include: { items: true } });
    expect(order.totalCents).toBe(10000);
    expect(order.status).toBe("PENDING_PAYMENT");
    expect(order.paymentStatus).toBe("PENDING");
    expect(order.items[0].unitPriceCents).toBe(5000);
    expect(gw.preferences[0].totalCents).toBe(10000);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(3);
    expect(await prisma.cartItem.count({ where: { cartId: cart.id } })).toBe(0);
    expect(res.checkoutUrl).toContain("mercadopago");
  });

  it("bloqueia checkout quando o estoque mudou", async () => {
    const { user, product, cart, gw } = await setup(5, 5000, 2);
    await prisma.product.update({ where: { id: product.id }, data: { stock: 1 } });
    await expect(createOrderFromCart(user, cart.id, checkoutInput, gw)).rejects.toMatchObject({ status: 409 });
    expect(await prisma.order.count()).toBe(0);
  });

  it("checkout concorrente não vende além do estoque", async () => {
    const product = await makeProduct({ stock: 1, priceCents: 1000 });
    const buyers = await Promise.all(
      [1, 2, 3].map(async () => {
        const user = await makeUser();
        const { cart } = await createCart(user.id);
        await addItem(cart.id, { productId: product.id, quantity: 1 });
        return { user, cart };
      }),
    );
    const gw = new FakeGateway();
    const results = await Promise.allSettled(buyers.map((b) => createOrderFromCart(b.user, b.cart.id, checkoutInput, gw)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(0);
  });

  it("falha no Mercado Pago devolve estoque e cancela o pedido", async () => {
    const { user, product, cart, gw } = await setup();
    gw.failPreference = true;
    await expect(createOrderFromCart(user, cart.id, checkoutInput, gw)).rejects.toMatchObject({ status: 502 });
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(5);
    expect((await prisma.order.findFirstOrThrow()).status).toBe("CANCELLED");
    expect(await prisma.cartItem.count({ where: { cartId: cart.id } })).toBe(1);
  });

  it("sem credenciais do Mercado Pago não cria pedido", async () => {
    const { user, cart, gw } = await setup();
    gw.configured = false;
    await expect(createOrderFromCart(user, cart.id, checkoutInput, gw)).rejects.toMatchObject({ status: 503 });
    expect(await prisma.order.count()).toBe(0);
  });

  it("exige endereço completo na entrega", async () => {
    const { user, cart, gw } = await setup();
    await expect(createOrderFromCart(user, cart.id, { ...checkoutInput, shippingMethod: "DELIVERY", cep: "01310100" }, gw)).rejects.toThrow();
  });

  it("cupom com limite de uso é consumido atomicamente e devolvido na expiração", async () => {
    await saveCoupon({ code: "UNICO", type: "PERCENT", value: 10, maxUses: 1, active: true });
    const a = await setup();
    const b = await setup();
    const r = await createOrderFromCart(a.user, a.cart.id, { ...checkoutInput, couponCode: "UNICO" }, a.gw);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: r.orderId } })).discountCents).toBe(1000);
    await expect(createOrderFromCart(b.user, b.cart.id, { ...checkoutInput, couponCode: "UNICO" }, b.gw)).rejects.toBeTruthy();
    await prisma.order.update({ where: { id: r.orderId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await expirePendingOrders()).toBe(1);
    expect((await prisma.coupon.findUniqueOrThrow({ where: { code: "UNICO" } })).usedCount).toBe(0);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: a.product.id } })).stock).toBe(5);
    expect(await expirePendingOrders()).toBe(0); // idempotente
  });
});

describe("pedidos", () => {
  it("cliente só acessa os próprios pedidos (IDOR)", async () => {
    const { user, cart, gw } = await setup();
    const other = await makeUser();
    const r = await createOrderFromCart(user, cart.id, checkoutInput, gw);
    expect(await getOwnOrder(user.id, r.orderId)).not.toBeNull();
    expect(await getOwnOrder(other.id, r.orderId)).toBeNull();
    await expect(cancelOwnOrder(other.id, r.orderId)).rejects.toMatchObject({ status: 404 });
  });

  it("cliente cancela pedido pendente e o estoque volta uma única vez", async () => {
    const { user, product, cart, gw } = await setup();
    const r = await createOrderFromCart(user, cart.id, checkoutInput, gw);
    await cancelOwnOrder(user.id, r.orderId);
    await expect(cancelOwnOrder(user.id, r.orderId)).rejects.toMatchObject({ status: 400 });
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(5);
  });

  it("admin respeita transições de status e não marca como pago manualmente", async () => {
    const { user, cart, gw } = await setup();
    const admin = await makeUser("ADMIN");
    const r = await createOrderFromCart(user, cart.id, checkoutInput, gw);
    await expect(adminUpdateOrder(r.orderId, { status: "PAID" }, admin.id)).rejects.toMatchObject({ status: 400 });
    await expect(adminUpdateOrder(r.orderId, { status: "SHIPPED" }, admin.id)).rejects.toMatchObject({ status: 400 });
  });
});

describe("pagamentos e webhooks", () => {
  it("assinatura: aceita válida, rejeita inválida, ausente ou com outro segredo", () => {
    const ts = "1700000000";
    const v1 = hmacSha256Hex(SECRET, buildManifest("123", "abc", ts));
    expect(verifyMercadoPagoSignature({ secret: SECRET, xSignature: `ts=${ts},v1=${v1}`, xRequestId: "abc", dataId: "123" })).toBe(true);
    expect(verifyMercadoPagoSignature({ secret: SECRET, xSignature: `ts=${ts},v1=${v1}`, xRequestId: "abc", dataId: "124" })).toBe(false);
    expect(verifyMercadoPagoSignature({ secret: "outro", xSignature: `ts=${ts},v1=${v1}`, xRequestId: "abc", dataId: "123" })).toBe(false);
    expect(verifyMercadoPagoSignature({ secret: SECRET, xSignature: null, xRequestId: "abc", dataId: "123" })).toBe(false);
  });

  it("webhook com assinatura inválida é recusado e nada muda", async () => {
    const { user, cart, gw } = await setup();
    const r = await createOrderFromCart(user, cart.id, checkoutInput, gw);
    gw.setPayment("555", r.orderId, "approved", 10000);
    const res = await handleMercadoPagoWebhook(signedRequest("555", "req", "segredo-errado"), gw, SECRET);
    expect(res.status).toBe(401);
    expect(gw.getPaymentCalls).toBe(0);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: r.orderId } })).status).toBe("PENDING_PAYMENT");
  });

  it("webhook válido consulta a API, aprova o pedido e é idempotente", async () => {
    const { user, cart, gw } = await setup();
    const r = await createOrderFromCart(user, cart.id, checkoutInput, gw);
    gw.setPayment("777", r.orderId, "approved", 10000);
    const res1 = await handleMercadoPagoWebhook(signedRequest("777", "req-a"), gw, SECRET);
    expect(res1.status).toBe(200);
    const order = await prisma.order.findUniqueOrThrow({ where: { id: r.orderId } });
    expect(order.status).toBe("PAID");
    expect(order.paymentStatus).toBe("APPROVED");
    expect(order.paidAt).not.toBeNull();
    const res2 = await handleMercadoPagoWebhook(signedRequest("777", "req-a"), gw, SECRET);
    expect(res2.body).toMatchObject({ duplicate: true });
    expect(gw.getPaymentCalls).toBe(1);
    await handleMercadoPagoWebhook(signedRequest("777", "req-b"), gw, SECRET);
    expect(await prisma.payment.count()).toBe(1);
    expect(await prisma.webhookEvent.count()).toBe(2);
  });

  it("notificações simultâneas do mesmo pagamento não duplicam efeitos", async () => {
    const { user, cart, gw } = await setup();
    const r = await createOrderFromCart(user, cart.id, checkoutInput, gw);
    gw.setPayment("888", r.orderId, "approved", 10000);
    await Promise.all([syncPayment("888", gw), syncPayment("888", gw), syncPayment("888", gw)]);
    expect(await prisma.payment.count()).toBe(1);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: r.orderId } })).status).toBe("PAID");
  });

  it("valor divergente não aprova o pedido", async () => {
    const { user, cart, gw } = await setup();
    const r = await createOrderFromCart(user, cart.id, checkoutInput, gw);
    gw.setPayment("999", r.orderId, "approved", 100);
    const res = await syncPayment("999", gw);
    expect(res).toMatchObject({ ok: false, reason: "amount_mismatch" });
    const order = await prisma.order.findUniqueOrThrow({ where: { id: r.orderId } });
    expect(order.status).toBe("PENDING_PAYMENT");
    expect(order.adminNotes).toMatch(/divergente/);
  });

  it("pendente e recusado não marcam como pago; recusado depois de aprovado não rebaixa", async () => {
    const { user, cart, gw } = await setup();
    const r = await createOrderFromCart(user, cart.id, checkoutInput, gw);
    gw.setPayment("1001", r.orderId, "pending", 10000);
    await syncPayment("1001", gw);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: r.orderId } })).paymentStatus).toBe("PENDING");
    gw.setPayment("1002", r.orderId, "rejected", 10000);
    await syncPayment("1002", gw);
    let o = await prisma.order.findUniqueOrThrow({ where: { id: r.orderId } });
    expect(o.paymentStatus).toBe("REJECTED");
    expect(o.status).toBe("PENDING_PAYMENT");
    gw.setPayment("1003", r.orderId, "approved", 10000);
    await syncPayment("1003", gw);
    gw.setPayment("1004", r.orderId, "rejected", 10000);
    await syncPayment("1004", gw);
    o = await prisma.order.findUniqueOrThrow({ where: { id: r.orderId } });
    expect(o.status).toBe("PAID");
    expect(o.paymentStatus).toBe("APPROVED");
  });

  it("pagamento aprovado após expiração reserva o estoque novamente", async () => {
    const { user, product, cart, gw } = await setup(5, 5000, 2);
    const r = await createOrderFromCart(user, cart.id, checkoutInput, gw);
    await prisma.order.update({ where: { id: r.orderId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expirePendingOrders();
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(5);
    gw.setPayment("2001", r.orderId, "approved", 10000);
    await syncPayment("2001", gw);
    const o = await prisma.order.findUniqueOrThrow({ where: { id: r.orderId } });
    expect(o.status).toBe("PAID");
    expect(o.stockReleased).toBe(false);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(3);
  });

  it("estorno marca pedido como reembolsado", async () => {
    const { user, cart, gw } = await setup();
    const r = await createOrderFromCart(user, cart.id, checkoutInput, gw);
    gw.setPayment("3001", r.orderId, "approved", 10000);
    await syncPayment("3001", gw);
    gw.setPayment("3001", r.orderId, "refunded", 10000);
    await syncPayment("3001", gw);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: r.orderId } })).status).toBe("REFUNDED");
  });

  it("webhook sem segredo configurado é recusado", async () => {
    const res = await handleMercadoPagoWebhook(signedRequest("1"), new FakeGateway(), "");
    expect(res.status).toBe(503);
  });

  it("id de pagamento malicioso é ignorado", async () => {
    const res = await syncPayment("1 OR 1=1", new FakeGateway());
    expect(res).toMatchObject({ ok: false });
  });
});
