import "server-only";
import { MercadoPagoConfig, Payment, Preference } from "mercadopago";
import { env } from "@/lib/env";
import type { GatewayPayment, PaymentGateway, PreferenceInput } from "./gateway";

/**
 * Integração com o Checkout Pro do Mercado Pago (SDK oficial `mercadopago`).
 * - O Access Token fica somente no servidor.
 * - Credenciais de teste e produção são variáveis separadas, escolhidas por MERCADOPAGO_MODE.
 */
function accessToken(): string | undefined {
  const e = env();
  return e.MERCADOPAGO_MODE === "production" ? e.MERCADOPAGO_PROD_ACCESS_TOKEN : e.MERCADOPAGO_TEST_ACCESS_TOKEN;
}

function client() {
  const token = accessToken();
  if (!token) throw new Error("Mercado Pago não configurado");
  return new MercadoPagoConfig({ accessToken: token, options: { timeout: 10_000 } });
}

const toIso = (d: Date) => d.toISOString().replace("Z", "+00:00");

export const mercadoPagoGateway: PaymentGateway = {
  isConfigured() {
    return Boolean(accessToken());
  },

  async createPreference(input: PreferenceInput) {
    const e = env();
    const base = e.APP_URL.replace(/\/$/, "");
    const [firstName, ...rest] = input.payer.name.split(" ");
    const phone = input.payer.phone.replace(/\D/g, "");
    // Um único item com o total já calculado no servidor (inclui desconto e frete):
    // garante que o valor cobrado é exatamente o total do pedido.
    const pref = await new Preference(client()).create({
      body: {
        items: [
          {
            id: input.orderId,
            title: `Pedido #${input.orderNumber} — Cheiroso pra Cachorro`,
            description: input.description.slice(0, 250),
            quantity: 1,
            currency_id: "BRL",
            unit_price: input.totalCents / 100,
          },
        ],
        payer: {
          name: firstName,
          surname: rest.join(" ") || undefined,
          email: input.payer.email,
          phone: phone.length >= 10 ? { area_code: phone.slice(-11, -9) || phone.slice(0, 2), number: phone.slice(-9) } : undefined,
        },
        external_reference: input.orderId,
        back_urls: {
          success: `${base}/pagamento/aprovado`,
          pending: `${base}/pagamento/pendente`,
          failure: `${base}/pagamento/recusado`,
        },
        // auto_return exige URL pública HTTPS; em localhost o cliente volta pelo botão.
        auto_return: base.startsWith("https://") ? "approved" : undefined,
        notification_url: base.startsWith("https://") ? `${base}/api/webhooks/mercadopago?source_news=webhooks` : undefined,
        statement_descriptor: e.MERCADOPAGO_STATEMENT_DESCRIPTOR || "CHEIROSOPET",
        expires: true,
        expiration_date_from: toIso(new Date(Date.now() - 60_000)),
        expiration_date_to: toIso(input.expiresAt),
        date_of_expiration: toIso(input.expiresAt),
        metadata: { order_id: input.orderId },
      },
      requestOptions: { idempotencyKey: `pref-${input.orderId}` },
    });
    const url = e.MERCADOPAGO_MODE === "production" ? pref.init_point : (pref.sandbox_init_point ?? pref.init_point);
    if (!pref.id || !url) throw new Error("Resposta inválida do Mercado Pago ao criar preferência");
    return { id: pref.id, checkoutUrl: url };
  },

  async getPayment(id: string): Promise<GatewayPayment> {
    const p = await new Payment(client()).get({ id });
    return {
      id: String(p.id),
      status: String(p.status ?? ""),
      statusDetail: p.status_detail ?? null,
      externalReference: p.external_reference ?? null,
      transactionAmount: Number(p.transaction_amount ?? 0),
      currencyId: p.currency_id ?? null,
      paymentTypeId: p.payment_type_id ?? null,
      liveMode: Boolean(p.live_mode),
    };
  },

  async findPaymentIds(orderId: string) {
    const res = await new Payment(client()).search({ options: { external_reference: orderId } });
    return (res.results ?? []).map((r) => String(r.id)).filter(Boolean);
  },
};
