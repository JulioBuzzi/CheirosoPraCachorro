import type { Metadata } from "next";
import { pageRequireUser } from "@/server/auth/current";
import { prisma } from "@/lib/db";
import { getSettings } from "@/server/settings";
import { CheckoutForm } from "@/components/shop/CheckoutForm";
import { mercadoPagoGateway } from "@/server/payments/mercadopago";

export const metadata: Metadata = { title: "Finalizar compra", robots: { index: false } };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const qs = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
  const session = await pageRequireUser(`/checkout${qs ? `?${qs}` : ""}`);
  const [user, settings] = await Promise.all([prisma.user.findUniqueOrThrow({ where: { id: session.id } }), getSettings()]);
  return (
    <div className="container-page py-10">
      <h1 className="section-title mb-8">Finalizar compra</h1>
      <CheckoutForm
        profile={{
          name: user.name,
          phone: user.phone ?? "",
          cep: user.cep ?? "",
          street: user.street ?? "",
          number: user.number ?? "",
          complement: user.complement ?? "",
          district: user.district ?? "",
          city: user.city ?? "",
          state: user.state ?? "",
        }}
        initial={{ coupon: (sp.cupom ?? "").slice(0, 30), method: sp.entrega === "DELIVERY" ? "DELIVERY" : "PICKUP", cep: (sp.cep ?? "").slice(0, 9) }}
        pickupEnabled={settings.pickupEnabled}
        deliveryEnabled={settings.deliveryEnabled}
        pickupInstructions={settings.pickupInstructions}
        paymentsEnabled={mercadoPagoGateway.isConfigured()}
      />
    </div>
  );
}
