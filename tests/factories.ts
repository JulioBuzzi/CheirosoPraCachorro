import { prisma } from "@/lib/db";
import { hashPassword } from "@/server/auth/password";
import type { GatewayPayment, PaymentGateway, PreferenceInput } from "@/server/payments/gateway";

let n = 0;
const uid = () => `${Date.now().toString(36)}${(n++).toString(36)}`;

export async function makeUser(role: "CUSTOMER" | "STAFF" | "ADMIN" = "CUSTOMER", password = "senha1234") {
  return prisma.user.create({
    data: { name: `Usuário ${uid()}`, email: `u${uid()}@teste.com`, phone: "11999998888", role, passwordHash: await hashPassword(password) },
  });
}

export async function makeCategory() {
  const id = uid();
  return prisma.category.create({ data: { name: `Cat ${id}`, slug: `cat-${id}` } });
}

export async function makeProduct(over: Partial<{ priceCents: number; promoPriceCents: number | null; stock: number; active: boolean }> = {}) {
  const cat = await makeCategory();
  const id = uid();
  return prisma.product.create({
    data: {
      name: `Produto ${id}`,
      slug: `produto-${id}`,
      description: "desc",
      priceCents: over.priceCents ?? 5000,
      promoPriceCents: over.promoPriceCents ?? null,
      stock: over.stock ?? 10,
      sku: `SKU-${id}`.toUpperCase(),
      active: over.active ?? true,
      categoryId: cat.id,
    },
  });
}

export async function makeService(durationMinutes = 60) {
  const id = uid();
  return prisma.service.create({
    data: { name: `Banho ${id}`, slug: `banho-${id}`, description: "d", priceCents: 6000, durationMinutes, sizes: ["PEQUENO", "MEDIO"] },
  });
}

export async function openAllWeek(open = "09:00", close = "18:00") {
  for (let weekday = 0; weekday < 7; weekday++) {
    await prisma.businessHour.create({ data: { weekday, openTime: open, closeTime: close, active: true } });
  }
}

/** Dublê do Mercado Pago: guarda preferências e devolve pagamentos configurados no teste. */
export class FakeGateway implements PaymentGateway {
  configured = true;
  preferences: PreferenceInput[] = [];
  payments = new Map<string, GatewayPayment>();
  failPreference = false;
  getPaymentCalls = 0;
  isConfigured() {
    return this.configured;
  }
  async createPreference(input: PreferenceInput) {
    if (this.failPreference) throw new Error("MP fora do ar");
    this.preferences.push(input);
    return { id: `pref-${input.orderId}`, checkoutUrl: `https://sandbox.mercadopago.com.br/checkout?pref=${input.orderId}` };
  }
  async getPayment(id: string) {
    this.getPaymentCalls++;
    const p = this.payments.get(id);
    if (!p) throw new Error("not found");
    return p;
  }
  async findPaymentIds(orderId: string) {
    return [...this.payments.values()].filter((p) => p.externalReference === orderId).map((p) => p.id);
  }
  setPayment(id: string, orderId: string, status: string, amountCents: number) {
    this.payments.set(id, {
      id,
      status,
      statusDetail: status === "approved" ? "accredited" : null,
      externalReference: orderId,
      transactionAmount: amountCents / 100,
      currencyId: "BRL",
      paymentTypeId: "pix",
      liveMode: false,
    });
  }
}
